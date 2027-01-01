import { drizzle } from "drizzle-orm/node-sqlite";
import { migrate } from "drizzle-orm/node-sqlite/migrator";
import { describe, expect, test } from "vitest";

import type { HeadscaleClient } from "~/server/headscale/api";
import type { LiveStore } from "~/server/headscale/live-store";
import {
  buildNotificationRequest,
  collectNodeReminders,
  createNotificationService,
  type NotificationConfig,
} from "~/server/notifications";
import type { Machine, PendingRegistration, PendingRoute } from "~/types";

const NOW = Date.UTC(2027, 0, 1, 12, 0, 0);
const DAY = 86_400_000;

function makeNode(overrides: Partial<Machine> = {}): Machine {
  return {
    id: "1",
    machineKey: "machine:test",
    nodeKey: "nodekey:test",
    discoKey: "disco:test",
    ipAddresses: [],
    name: "node",
    givenName: "node",
    lastSeen: "",
    expiry: null,
    createdAt: "",
    registerMethod: "REGISTER_METHOD_AUTH_KEY",
    tags: [],
    online: true,
    approvedRoutes: [],
    availableRoutes: [],
    subnetRoutes: [],
    ...overrides,
  };
}

function createDb() {
  const db = drizzle(":memory:");
  migrate(db, { migrationsFolder: "./drizzle" });
  return db;
}

function createLiveStore(nodes: Machine[] = []): LiveStore {
  return {
    get: async () => ({ data: nodes, version: "1", fetchedAt: NOW }),
    refresh: async () => {},
    getVersions: () => ({}),
    subscribe: () => () => {},
    dispose: () => {},
  } as unknown as LiveStore;
}

function createFetchRecorder() {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  return { calls, fetchImpl };
}

function makeConfig(overrides: Partial<NotificationConfig> = {}): NotificationConfig {
  return {
    enabled: true,
    provider: "generic",
    url: "https://hooks.example/test",
    reminders: false,
    expiry_days: 7,
    reminder_interval_hours: 6,
    ...overrides,
  };
}

describe("collectNodeReminders", () => {
  test("groups nodes expiring within the window and nodes needing an update", () => {
    const groups = collectNodeReminders(
      [
        makeNode({ id: "soon", expiry: new Date(NOW + 2 * DAY).toISOString() }),
        makeNode({ id: "expired", expiry: new Date(NOW - DAY).toISOString() }),
        makeNode({ id: "never", expiry: null }),
        makeNode({ id: "later", expiry: new Date(NOW + 30 * DAY).toISOString() }),
        makeNode({ id: "old", updateAvailable: true }),
      ],
      NOW,
      7,
    );

    expect(groups.expiring.map((node) => node.id)).toEqual(["soon"]);
    expect(groups.outdated.map((node) => node.id)).toEqual(["old"]);
  });
});

describe("buildNotificationRequest", () => {
  test("builds a generic JSON webhook payload", () => {
    const request = buildNotificationRequest(
      "generic",
      "https://hooks.example/test",
      "pending_route",
      "Title",
      "Body",
      { count: 1 },
      "2027-01-01T12:00:00.000Z",
    );

    expect(request.init.method).toBe("POST");
    expect(JSON.parse(String(request.init.body))).toEqual({
      event: "pending_route",
      title: "Title",
      message: "Body",
      details: { count: 1 },
      timestamp: "2027-01-01T12:00:00.000Z",
    });
  });

  test("builds Discord and ntfy payloads", () => {
    const discord = buildNotificationRequest(
      "discord",
      "https://discord.example/hook",
      "pending_route",
      "Title",
      "Body",
      {},
      "2027-01-01T12:00:00.000Z",
    );
    expect(JSON.parse(String(discord.init.body))).toEqual({ content: "Title\nBody" });

    const ntfy = buildNotificationRequest(
      "ntfy",
      "https://ntfy.example/topic",
      "pending_route",
      "Title",
      "Body",
      {},
      "2027-01-01T12:00:00.000Z",
    );
    expect(ntfy.init.body).toBe("Body");
    expect(ntfy.init.headers).toMatchObject({ Title: "Title" });
  });
});

describe("notification service", () => {
  test("sends each pending registration once", async () => {
    const { calls, fetchImpl } = createFetchRecorder();
    const service = createNotificationService({
      config: makeConfig(),
      db: createDb(),
      liveStore: createLiveStore(),
      fetchImpl,
      now: () => NOW,
    });

    const item: PendingRegistration = {
      authId: "hskey-authreq-secret",
      hostname: "laptop",
      os: "linux",
      requestedTags: ["tag:ci"],
      machineKey: "machine:test",
      nodeKey: "nodekey:test",
      expiresAt: new Date(NOW + DAY).toISOString(),
    };

    await service.notifyPendingRegistrations([item]);
    await service.notifyPendingRegistrations([item]);

    expect(calls).toHaveLength(1);
    const body = JSON.parse(String(calls[0].init?.body));
    expect(body).toMatchObject({
      event: "pending_registration",
      title: "1 pending node registration",
    });
    expect(body.message).toContain("laptop (linux) [tag:ci]");
  });

  test("sends each pending route once", async () => {
    const { calls, fetchImpl } = createFetchRecorder();
    const service = createNotificationService({
      config: makeConfig(),
      db: createDb(),
      liveStore: createLiveStore(),
      fetchImpl,
      now: () => NOW,
    });

    const item: PendingRoute = {
      nodeId: "1",
      nodeName: "node",
      givenName: "web",
      userId: "2",
      userName: "alice",
      route: "10.0.0.0/8",
      isExit: false,
    };

    await service.notifyPendingRoutes([item]);
    await service.notifyPendingRoutes([item]);

    expect(calls).toHaveLength(1);
    const body = JSON.parse(String(calls[0].init?.body));
    expect(body.title).toBe("1 pending route approval");
    expect(body.message).toContain("web: 10.0.0.0/8");
  });

  test("sends expiry and update reminders once per node state", async () => {
    const { calls, fetchImpl } = createFetchRecorder();
    const nodes = [
      makeNode({
        id: "1",
        givenName: "soon",
        expiry: new Date(NOW + 2 * DAY).toISOString(),
      }),
      makeNode({
        id: "2",
        givenName: "old",
        updateAvailable: true,
        clientVersion: "1.80.0",
      }),
    ];
    const service = createNotificationService({
      config: makeConfig({ reminders: true }),
      db: createDb(),
      liveStore: createLiveStore(nodes),
      api: {} as HeadscaleClient,
      fetchImpl,
      now: () => NOW,
    });

    await service.runReminders();
    await service.runReminders();

    expect(calls).toHaveLength(2);
    const titles = calls.map((call) => JSON.parse(String(call.init?.body)).title);
    expect(titles).toEqual(["1 node expires soon", "1 node needs a Tailscale update"]);
  });

  test("does nothing when notifications are disabled", async () => {
    const { calls, fetchImpl } = createFetchRecorder();
    const service = createNotificationService({
      config: makeConfig({ enabled: false }),
      db: createDb(),
      liveStore: createLiveStore(),
      fetchImpl,
      now: () => NOW,
    });

    await service.notifyPendingRegistrations([]);
    await service.notifyPendingRoutes([]);
    await service.runReminders();

    expect(calls).toHaveLength(0);
  });
});
