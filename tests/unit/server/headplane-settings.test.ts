import { drizzle } from "drizzle-orm/node-sqlite";
import { migrate } from "drizzle-orm/node-sqlite/migrator";
import { beforeEach, describe, expect, test } from "vitest";

import type { HeadplaneConfig } from "~/server/config/config-schema";
import {
  applyHeadplaneSettingsToConfig,
  createHeadplaneSettingsService,
  type HeadplaneSettingsService,
} from "~/server/headplane-settings";

function createTestSettings() {
  const db = drizzle(":memory:");
  migrate(db, { migrationsFolder: "./drizzle" });
  return createHeadplaneSettingsService(db);
}

describe("headplane settings service", () => {
  let settings: HeadplaneSettingsService;

  beforeEach(() => {
    settings = createTestSettings();
  });

  test("returns undefined before any settings are saved", async () => {
    expect(await settings.get()).toBeUndefined();
  });

  test("saves and updates settings in the database", async () => {
    await settings.save({
      username: "admin",
      name: "Admin",
      avatar: "https://example.com/avatar.png",
      theme: "dark",
    });

    expect(await settings.get()).toEqual({
      id: 1,
      username: "admin",
      name: "Admin",
      avatar: "https://example.com/avatar.png",
      theme: "dark",
    });

    await settings.save({ name: "Renamed" });

    expect(await settings.get()).toEqual({
      id: 1,
      username: "admin",
      name: "Renamed",
      avatar: "https://example.com/avatar.png",
      theme: "dark",
    });
  });

  test("applies database settings over config file values", () => {
    const config = {
      user: {
        username: "file-user",
        password: "hash",
        name: "File Name",
        avatar: "https://example.com/file.png",
      },
    } as unknown as HeadplaneConfig;

    applyHeadplaneSettingsToConfig(config, {
      id: 1,
      username: "db-user",
      name: null,
      avatar: "https://example.com/db.png",
      theme: "dark",
    });

    expect(config.user?.username).toBe("db-user");
    expect(config.user?.name).toBe("File Name");
    expect(config.user?.avatar).toBe("https://example.com/db.png");
  });
});
