import { and, eq } from "drizzle-orm";
import { NodeSQLiteDatabase } from "drizzle-orm/node-sqlite";

import { rejectedRoutes } from "./db/schema";

export interface RejectedRouteService {
  list(): Promise<Set<string>>;
  reject(nodeId: string, route: string): Promise<void>;
  clear(nodeId: string, route: string): Promise<void>;
}

export function routeKey(nodeId: string, route: string): string {
  return `${nodeId}:${route}`;
}

export function createRejectedRouteService(db: NodeSQLiteDatabase): RejectedRouteService {
  return {
    async list() {
      const rows = await db.select().from(rejectedRoutes);
      return new Set(rows.map((row) => routeKey(row.node_id, row.route)));
    },

    async reject(nodeId, route) {
      const now = new Date();
      await db
        .insert(rejectedRoutes)
        .values({ node_id: nodeId, route, created_at: now })
        .onConflictDoUpdate({
          target: [rejectedRoutes.node_id, rejectedRoutes.route],
          set: { created_at: now },
        });
    },

    async clear(nodeId, route) {
      await db
        .delete(rejectedRoutes)
        .where(and(eq(rejectedRoutes.node_id, nodeId), eq(rejectedRoutes.route, route)));
    },
  };
}
