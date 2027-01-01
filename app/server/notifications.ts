import { createHash } from "node:crypto";

import { eq } from "drizzle-orm";
import { NodeSQLiteDatabase } from "drizzle-orm/node-sqlite";

import type { Machine, PendingRegistration, PendingRoute } from "~/types";
import log from "~/utils/log";
import { isNoExpiry } from "~/utils/node-info";

import { notificationState } from "./db/schema";
import type { HeadscaleClient } from "./headscale/api";
import {
  nodesResource,
  pendingRegistrationsResource,
  pendingRoutesResource,
  type LiveStore,
} from "./headscale/live-store";

export const NOTIFICATION_EVENTS = [
  "pending_registration",
  "pending_route",
  "expiring_node",
  "outdated_node",
] as const;

export type NotificationEvent = (typeof NOTIFICATION_EVENTS)[number];
export type NotificationProvider = "generic" | "ntfy" | "discord";

export interface NotificationConfig {
  enabled: boolean;
  provider: NotificationProvider;
  url?: string;
  events?: string[];
  reminders: boolean;
  expiry_days: number;
  reminder_interval_hours: number;
}

export interface NotificationServiceOptions {
  config: NotificationConfig | undefined;
  db: NodeSQLiteDatabase;
  liveStore: LiveStore;
  api?: HeadscaleClient;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export interface NotificationService {
  start(): void;
  dispose(): void;
  notifyPendingRegistrations(items: PendingRegistration[]): Promise<void>;
  notifyPendingRoutes(items: PendingRoute[]): Promise<void>;
  runReminders(): Promise<void>;
}

export interface NodeReminderGroups {
  expiring: Machine[];
  outdated: Machine[];
}

export function collectNodeReminders(
  nodes: Machine[],
  now: number,
  expiryDays: number,
): NodeReminderGroups {
  const limit = now + Math.max(expiryDays, 0) * 86_400_000;
  return {
    expiring: nodes.filter((node) => {
      if (isNoExpiry(node.expiry)) return false;
      const expiry = new Date(node.expiry!).getTime();
      return expiry > now && expiry <= limit;
    }),
    outdated: nodes.filter((node) => node.updateAvailable === true),
  };
}

export interface NotificationRequest {
  url: string;
  init: RequestInit;
}

export function buildNotificationRequest(
  provider: NotificationProvider,
  url: string,
  event: NotificationEvent,
  title: string,
  message: string,
  details: Record<string, unknown>,
  timestamp: string,
): NotificationRequest {
  const signal = AbortSignal.timeout(10_000);
  if (provider === "discord") {
    return {
      url,
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: `${title}\n${message}` }),
        signal,
      },
    };
  }

  if (provider === "ntfy") {
    return {
      url,
      init: {
        method: "POST",
        headers: { "Content-Type": "text/plain", Title: title },
        body: message,
        signal,
      },
    };
  }

  return {
    url,
    init: {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, title, message, details, timestamp }),
      signal,
    },
  };
}

function nodeName(node: Machine): string {
  return node.givenName || node.name || node.id;
}

function pendingRegistrationKey(item: PendingRegistration): string {
  // The auth ID is a secret; only a hash is stored to recognise an item again.
  const hash = createHash("sha256").update(item.authId).digest("hex");
  return `pending_registration:${hash}`;
}

function pendingRouteKey(item: PendingRoute): string {
  return `pending_route:${item.nodeId}:${item.route}`;
}

export function createNotificationService(
  options: NotificationServiceOptions,
): NotificationService {
  const { config, db, liveStore, api } = options;
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;

  const enabled = Boolean(config?.enabled && config.url);
  const provider = config?.provider ?? "generic";
  const allowedEvents = new Set<NotificationEvent>(
    config?.events && config.events.length > 0
      ? NOTIFICATION_EVENTS.filter((event) => config.events!.includes(event))
      : NOTIFICATION_EVENTS,
  );

  let unsubscribe: (() => void) | undefined;
  let reminderTimer: ReturnType<typeof setInterval> | undefined;
  let reminderRunning = false;

  async function claim(key: string): Promise<boolean> {
    const existing = await db
      .select({ key: notificationState.key })
      .from(notificationState)
      .where(eq(notificationState.key, key))
      .limit(1);
    if (existing.length > 0) {
      return false;
    }

    await db
      .insert(notificationState)
      .values({ key, notified_at: new Date(now()) })
      .onConflictDoNothing();
    return true;
  }

  async function send(
    event: NotificationEvent,
    title: string,
    message: string,
    details: Record<string, unknown> = {},
  ): Promise<void> {
    if (!config?.url) {
      return;
    }

    const request = buildNotificationRequest(
      provider,
      config.url,
      event,
      title,
      message,
      details,
      new Date(now()).toISOString(),
    );

    try {
      const response = await fetchImpl(request.url, request.init);
      if (!response.ok) {
        log.warn("notifications", "Notification %s returned HTTP %d", event, response.status);
      }
    } catch (error) {
      log.warn("notifications", "Failed to send %s notification: %s", event, error);
    }
  }

  async function notifyPendingRegistrations(items: PendingRegistration[]): Promise<void> {
    if (!enabled || !allowedEvents.has("pending_registration")) {
      return;
    }

    const fresh: PendingRegistration[] = [];
    for (const item of items) {
      if (await claim(pendingRegistrationKey(item))) {
        fresh.push(item);
      }
    }
    if (fresh.length === 0) {
      return;
    }

    const lines = fresh.map((item) => {
      const tags = item.requestedTags.length > 0 ? ` [${item.requestedTags.join(", ")}]` : "";
      return `- ${item.hostname || "unknown"}${item.os ? ` (${item.os})` : ""}${tags}`;
    });
    await send(
      "pending_registration",
      `${fresh.length} pending node ${fresh.length === 1 ? "registration" : "registrations"}`,
      lines.join("\n"),
      { count: fresh.length, hostnames: fresh.map((item) => item.hostname) },
    );
  }

  async function notifyPendingRoutes(items: PendingRoute[]): Promise<void> {
    if (!enabled || !allowedEvents.has("pending_route")) {
      return;
    }

    const fresh: PendingRoute[] = [];
    for (const item of items) {
      if (await claim(pendingRouteKey(item))) {
        fresh.push(item);
      }
    }
    if (fresh.length === 0) {
      return;
    }

    const lines = fresh.map(
      (item) => `- ${item.givenName || item.nodeName || item.nodeId}: ${item.route}`,
    );
    await send(
      "pending_route",
      `${fresh.length} pending route ${fresh.length === 1 ? "approval" : "approvals"}`,
      lines.join("\n"),
      { count: fresh.length, routes: fresh.map((item) => item.route) },
    );
  }

  async function runReminders(): Promise<void> {
    if (!enabled || !config?.reminders || !api || reminderRunning) {
      return;
    }

    reminderRunning = true;
    try {
      const snapshot = await liveStore.get(nodesResource, api);
      const groups = collectNodeReminders(snapshot.data, now(), config.expiry_days ?? 7);

      if (allowedEvents.has("expiring_node")) {
        const fresh: Machine[] = [];
        for (const node of groups.expiring) {
          if (await claim(`expiring_node:${node.id}:${node.expiry}`)) {
            fresh.push(node);
          }
        }
        if (fresh.length > 0) {
          await send(
            "expiring_node",
            `${fresh.length} ${fresh.length === 1 ? "node expires" : "nodes expire"} soon`,
            fresh.map((node) => `- ${nodeName(node)}: expires ${node.expiry}`).join("\n"),
            { count: fresh.length, nodes: fresh.map((node) => node.id) },
          );
        }
      }

      if (allowedEvents.has("outdated_node")) {
        const fresh: Machine[] = [];
        for (const node of groups.outdated) {
          if (await claim(`outdated_node:${node.id}:${node.clientVersion ?? ""}`)) {
            fresh.push(node);
          }
        }
        if (fresh.length > 0) {
          await send(
            "outdated_node",
            `${fresh.length} ${fresh.length === 1 ? "node needs" : "nodes need"} a Tailscale update`,
            fresh
              .map((node) => `- ${nodeName(node)}: ${node.clientVersion || "unknown version"}`)
              .join("\n"),
            { count: fresh.length, nodes: fresh.map((node) => node.id) },
          );
        }
      }
    } catch (error) {
      log.warn("notifications", "Failed to run node reminders: %s", error);
    } finally {
      reminderRunning = false;
    }
  }

  function start(): void {
    if (!enabled) {
      return;
    }
    if (!api) {
      log.warn("notifications", "Notifications require headscale.api_key to be configured");
      return;
    }

    const client = api;
    unsubscribe = liveStore.subscribe((resource) => {
      if (resource === pendingRegistrationsResource.key) {
        void liveStore
          .get(pendingRegistrationsResource, client)
          .then((snapshot) => notifyPendingRegistrations(snapshot.data))
          .catch((error: unknown) => {
            log.warn("notifications", "Failed to notify pending registrations: %s", error);
          });
      } else if (resource === pendingRoutesResource.key) {
        void liveStore
          .get(pendingRoutesResource, client)
          .then((snapshot) => notifyPendingRoutes(snapshot.data))
          .catch((error: unknown) => {
            log.warn("notifications", "Failed to notify pending routes: %s", error);
          });
      }
    });

    // Collect current pending items and start their polling before any page
    // has requested them, so notifications also arrive while nobody is looking.
    void liveStore
      .get(pendingRegistrationsResource, client)
      .then((snapshot) => notifyPendingRegistrations(snapshot.data))
      .catch(() => {});
    void liveStore
      .get(pendingRoutesResource, client)
      .then((snapshot) => notifyPendingRoutes(snapshot.data))
      .catch(() => {});

    if (config?.reminders) {
      void runReminders();
      const hours = Math.max(config.reminder_interval_hours ?? 6, 1);
      reminderTimer = setInterval(() => void runReminders(), hours * 3_600_000);
      reminderTimer.unref?.();
    }
  }

  function dispose(): void {
    unsubscribe?.();
    unsubscribe = undefined;
    if (reminderTimer) {
      clearInterval(reminderTimer);
      reminderTimer = undefined;
    }
  }

  return {
    start,
    dispose,
    notifyPendingRegistrations,
    notifyPendingRoutes,
    runReminders,
  };
}
