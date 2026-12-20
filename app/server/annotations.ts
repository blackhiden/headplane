import { and, eq } from "drizzle-orm";
import { NodeSQLiteDatabase } from "drizzle-orm/node-sqlite";

import type { ResourceAnnotation } from "~/utils/annotations";

import { resourceAnnotations } from "./db/schema";

export type AnnotationResource = "machine" | "headscale_user";

export interface AnnotationService {
  get(resource: AnnotationResource, id: string): Promise<ResourceAnnotation | undefined>;
  list(resource: AnnotationResource): Promise<Map<string, ResourceAnnotation>>;
  listGroups(): Promise<string[]>;
  update(resource: AnnotationResource, id: string, annotation: ResourceAnnotation): Promise<void>;
  remove(resource: AnnotationResource, id: string): Promise<void>;
}

export function createAnnotationService(db: NodeSQLiteDatabase): AnnotationService {
  function whereResource(resource: AnnotationResource, id: string) {
    return and(
      eq(resourceAnnotations.resource_type, resource),
      eq(resourceAnnotations.resource_id, id),
    );
  }

  return {
    async get(resource, id) {
      const [row] = await db
        .select()
        .from(resourceAnnotations)
        .where(whereResource(resource, id))
        .limit(1);

      if (!row) {
        return;
      }

      return {
        groups: row.groups,
        note: row.note,
        displayName: row.display_name,
        email: row.email,
      };
    },

    async list(resource) {
      const rows = await db
        .select()
        .from(resourceAnnotations)
        .where(eq(resourceAnnotations.resource_type, resource));

      return new Map(
        rows.map((row) => [
          row.resource_id,
          {
            groups: row.groups,
            note: row.note,
            displayName: row.display_name,
            email: row.email,
          },
        ]),
      );
    },

    async listGroups() {
      const rows = await db
        .select({ groups: resourceAnnotations.groups })
        .from(resourceAnnotations);
      const groups = new Set<string>();
      for (const row of rows) {
        for (const group of row.groups) {
          if (group !== "") {
            groups.add(group);
          }
        }
      }

      return [...groups].sort((a, b) => a.localeCompare(b));
    },

    async update(resource, id, annotation) {
      const displayName = annotation.displayName ?? null;
      const email = annotation.email ?? null;
      if (
        annotation.groups.length === 0 &&
        annotation.note === null &&
        displayName === null &&
        email === null
      ) {
        await db.delete(resourceAnnotations).where(whereResource(resource, id));
        return;
      }

      const now = new Date();
      await db
        .insert(resourceAnnotations)
        .values({
          resource_type: resource,
          resource_id: id,
          groups: annotation.groups,
          note: annotation.note,
          display_name: displayName,
          email,
          created_at: now,
          updated_at: now,
        })
        .onConflictDoUpdate({
          target: [resourceAnnotations.resource_type, resourceAnnotations.resource_id],
          set: {
            groups: annotation.groups,
            note: annotation.note,
            display_name: displayName,
            email,
            updated_at: now,
          },
        });
    },

    async remove(resource, id) {
      await db.delete(resourceAnnotations).where(whereResource(resource, id));
    },
  };
}
