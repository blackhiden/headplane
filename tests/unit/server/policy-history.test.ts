import { drizzle } from "drizzle-orm/node-sqlite";
import { migrate } from "drizzle-orm/node-sqlite/migrator";
import { beforeEach, describe, expect, test } from "vitest";

import { createPolicyHistoryService, type PolicyHistoryService } from "~/server/policy-history";

function createTestHistory() {
  const db = drizzle(":memory:");
  migrate(db, { migrationsFolder: "./drizzle" });
  return createPolicyHistoryService(db);
}

describe("policy history service", () => {
  let history: PolicyHistoryService;

  beforeEach(() => {
    history = createTestHistory();
  });

  test("records and lists versions newest first", async () => {
    const first = await history.record('{"acls":[]}', "initial");
    await new Promise((resolve) => setTimeout(resolve, 2));
    const second = await history.record('{"acls":[{"action":"accept"}]}', "  allow all  ");

    const entries = await history.list();

    expect(entries.map((entry) => entry.id)).toEqual([second.id, first.id]);
    expect(entries[0].note).toBe("allow all");
    expect(entries[1].note).toBe("initial");
    expect(entries[0].policy).toBe('{"acls":[{"action":"accept"}]}');
  });

  test("stores an empty note as null", async () => {
    const entry = await history.record('{"acls":[]}', "   ");
    expect(entry.note).toBeNull();
  });

  test("gets a version by id and returns undefined when missing", async () => {
    const entry = await history.record('{"acls":[]}', "saved");

    expect(await history.get(entry.id)).toMatchObject({
      id: entry.id,
      policy: '{"acls":[]}',
      note: "saved",
    });
    expect(await history.get("missing")).toBeUndefined();
  });
});
