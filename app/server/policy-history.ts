import { desc, eq, inArray } from "drizzle-orm";
import { NodeSQLiteDatabase } from "drizzle-orm/node-sqlite";
import { ulid } from "ulidx";

import { policyHistory } from "./db/schema";

export interface PolicyHistoryEntry {
  id: string;
  policy: string;
  note: string | null;
  createdAt: Date;
}

export interface PolicyHistoryService {
  record(policy: string, note?: string | null): Promise<PolicyHistoryEntry>;
  list(limit?: number): Promise<PolicyHistoryEntry[]>;
  get(id: string): Promise<PolicyHistoryEntry | undefined>;
}

const MAX_NOTE_LENGTH = 200;
const MAX_ENTRIES = 200;

export function createPolicyHistoryService(db: NodeSQLiteDatabase): PolicyHistoryService {
  function toEntry(row: typeof policyHistory.$inferSelect): PolicyHistoryEntry {
    return {
      id: row.id,
      policy: row.policy,
      note: row.note,
      createdAt: row.created_at,
    };
  }

  return {
    async record(policy, note) {
      const trimmed = note?.trim() ?? "";
      const row = {
        id: ulid(),
        policy,
        note: trimmed === "" ? null : trimmed.slice(0, MAX_NOTE_LENGTH),
        created_at: new Date(),
      };
      await db.insert(policyHistory).values(row);

      // Keep the history bounded so an often-edited policy cannot grow the
      // Headplane database without limit.
      const stale = await db
        .select({ id: policyHistory.id })
        .from(policyHistory)
        .orderBy(desc(policyHistory.created_at), desc(policyHistory.id))
        .limit(1000)
        .offset(MAX_ENTRIES);
      if (stale.length > 0) {
        await db.delete(policyHistory).where(
          inArray(
            policyHistory.id,
            stale.map((entry) => entry.id),
          ),
        );
      }

      return toEntry(row);
    },

    async list(limit = 50) {
      const rows = await db
        .select()
        .from(policyHistory)
        .orderBy(desc(policyHistory.created_at), desc(policyHistory.id))
        .limit(Math.min(Math.max(limit, 1), MAX_ENTRIES));
      return rows.map(toEntry);
    },

    async get(id) {
      const [row] = await db.select().from(policyHistory).where(eq(policyHistory.id, id)).limit(1);
      return row ? toEntry(row) : undefined;
    },
  };
}
