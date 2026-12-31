import { eq } from "drizzle-orm";
import { NodeSQLiteDatabase } from "drizzle-orm/node-sqlite";

import type { HeadplaneConfig } from "./config/config-schema";
import { headplaneSettings } from "./db/schema";

export interface HeadplaneSettings {
  id: number;
  username: string | null;
  name: string | null;
  avatar: string | null;
  theme: string;
}

export interface HeadplaneSettingsUpdate {
  username?: string;
  name?: string;
  avatar?: string;
  theme?: "light" | "dark";
}

export interface HeadplaneSettingsService {
  get(): Promise<HeadplaneSettings | undefined>;
  save(updates: HeadplaneSettingsUpdate): Promise<HeadplaneSettings>;
}

export function createHeadplaneSettingsService(db: NodeSQLiteDatabase): HeadplaneSettingsService {
  async function get() {
    const [row] = await db
      .select()
      .from(headplaneSettings)
      .where(eq(headplaneSettings.id, 1))
      .limit(1);

    return row;
  }

  async function save(updates: HeadplaneSettingsUpdate) {
    const existing = await get();
    const values = {
      id: 1,
      username: updates.username !== undefined ? updates.username : (existing?.username ?? null),
      name: updates.name !== undefined ? updates.name : (existing?.name ?? null),
      avatar: updates.avatar !== undefined ? updates.avatar : (existing?.avatar ?? null),
      theme: updates.theme !== undefined ? updates.theme : (existing?.theme ?? "light"),
    };

    await db
      .insert(headplaneSettings)
      .values(values)
      .onConflictDoUpdate({
        target: headplaneSettings.id,
        set: {
          username: values.username,
          name: values.name,
          avatar: values.avatar,
          theme: values.theme,
        },
      });

    return values;
  }

  return { get, save };
}

export function applyHeadplaneSettingsToConfig(
  config: HeadplaneConfig,
  settings: HeadplaneSettings | undefined,
): void {
  if (!settings || !config.user) {
    return;
  }

  if (settings.username != null) {
    config.user.username = settings.username;
  }
  if (settings.name != null) {
    config.user.name = settings.name;
  }
  if (settings.avatar != null) {
    config.user.avatar = settings.avatar;
  }
}

export interface ResolvedHeadplaneSettings {
  username: string;
  name: string;
  avatar: string;
  theme: string;
}

export function resolveHeadplaneSettings(
  settings: HeadplaneSettings | undefined,
  user: { username?: string; name?: string; avatar?: string } | undefined,
): ResolvedHeadplaneSettings {
  return {
    username: settings?.username ?? user?.username ?? "",
    name: settings?.name ?? user?.name ?? "",
    avatar: settings?.avatar ?? user?.avatar ?? "",
    theme: settings?.theme ?? "light",
  };
}

export type HeadplaneSettingsParseResult =
  | { ok: true; updates: HeadplaneSettingsUpdate }
  | { ok: false; error: string };

export function parseHeadplaneSettingsUpdate(
  body: Record<string, unknown>,
): HeadplaneSettingsParseResult {
  const updates: HeadplaneSettingsUpdate = {};

  if (body.username !== undefined) {
    if (typeof body.username !== "string" || body.username.trim().length === 0) {
      return { ok: false, error: "Username must be a non-empty string" };
    }
    updates.username = body.username.trim();
  }

  if (body.avatar !== undefined) {
    if (typeof body.avatar !== "string") {
      return { ok: false, error: "Avatar must be a string" };
    }

    const avatar = body.avatar.trim();
    if (avatar !== "") {
      try {
        const url = new URL(avatar);
        if (url.protocol !== "https:") {
          return { ok: false, error: "Avatar must be an HTTPS URL" };
        }
      } catch {
        return { ok: false, error: "Avatar must be a valid HTTPS URL" };
      }
    }
    updates.avatar = avatar;
  }

  if (body.name !== undefined) {
    if (typeof body.name !== "string") {
      return { ok: false, error: "Name must be a string" };
    }
    updates.name = body.name.trim();
  }

  if (body.theme !== undefined) {
    if (body.theme !== "light" && body.theme !== "dark") {
      return { ok: false, error: "Theme must be light or dark" };
    }
    updates.theme = body.theme;
  }

  return { ok: true, updates };
}
