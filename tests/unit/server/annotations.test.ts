import { drizzle } from "drizzle-orm/node-sqlite";
import { migrate } from "drizzle-orm/node-sqlite/migrator";
import { beforeEach, describe, expect, test } from "vitest";

import { type AnnotationService, createAnnotationService } from "~/server/annotations";

function createTestAnnotations() {
  const db = drizzle(":memory:");
  migrate(db, { migrationsFolder: "./drizzle" });
  return createAnnotationService(db);
}

describe("annotation service", () => {
  let annotations: AnnotationService;

  beforeEach(() => {
    annotations = createTestAnnotations();
  });

  test("stores and updates groups and a note per resource", async () => {
    await annotations.update("machine", "node-1", { groups: ["Office"], note: "First" });
    await annotations.update("machine", "node-1", {
      groups: ["Office", "Personal Server"],
      note: "Updated",
    });

    expect(await annotations.get("machine", "node-1")).toEqual({
      groups: ["Office", "Personal Server"],
      note: "Updated",
      displayName: null,
      email: null,
    });
    expect(await annotations.get("headscale_user", "node-1")).toBeUndefined();
  });

  test("stores display name and email overrides for Headscale users", async () => {
    await annotations.update("headscale_user", "user-1", {
      groups: [],
      note: null,
      displayName: "Profile Person",
      email: "profile@example.com",
    });

    expect(await annotations.get("headscale_user", "user-1")).toEqual({
      groups: [],
      note: null,
      displayName: "Profile Person",
      email: "profile@example.com",
    });
  });

  test("clearing profile overrides removes the stored record", async () => {
    await annotations.update("headscale_user", "user-1", {
      groups: [],
      note: null,
      displayName: "Profile Person",
      email: "profile@example.com",
    });
    await annotations.update("headscale_user", "user-1", {
      groups: [],
      note: null,
      displayName: null,
      email: null,
    });

    expect(await annotations.get("headscale_user", "user-1")).toBeUndefined();
  });

  test("clearing groups and note removes the stored record", async () => {
    await annotations.update("headscale_user", "user-1", { groups: ["Office"], note: "Hi" });
    await annotations.update("headscale_user", "user-1", { groups: [], note: null });

    expect(await annotations.get("headscale_user", "user-1")).toBeUndefined();
    expect((await annotations.list("headscale_user")).size).toBe(0);
  });

  test("lists resources of one kind and all group suggestions", async () => {
    await annotations.update("machine", "node-1", {
      groups: ["Personal Server", "Office"],
      note: null,
    });
    await annotations.update("headscale_user", "user-1", {
      groups: ["Office", "Home"],
      note: "Lives here",
    });

    expect([...(await annotations.list("machine")).keys()]).toEqual(["node-1"]);
    expect([...(await annotations.list("headscale_user")).keys()]).toEqual(["user-1"]);
    expect(await annotations.listGroups()).toEqual(["Home", "Office", "Personal Server"]);
  });

  test("remove deletes only the selected resource", async () => {
    await annotations.update("machine", "node-1", { groups: ["Office"], note: null });
    await annotations.update("machine", "node-2", { groups: ["Office"], note: null });

    await annotations.remove("machine", "node-1");

    expect(await annotations.get("machine", "node-1")).toBeUndefined();
    expect(await annotations.get("machine", "node-2")).toEqual({
      groups: ["Office"],
      note: null,
      displayName: null,
      email: null,
    });
  });
});
