import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { HostInfo } from "~/types";

export const hostInfo = sqliteTable("host_info", {
  host_id: text("host_id").primaryKey(),
  payload: text("payload", { mode: "json" }).$type<HostInfo>(),
  updated_at: integer("updated_at", { mode: "timestamp" }).$default(() => new Date()),
});

export type HostInfoRecord = typeof hostInfo.$inferSelect;
export type HostInfoInsert = typeof hostInfo.$inferInsert;

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  sub: text("sub").notNull().unique(),
  name: text("name"),
  email: text("email"),
  picture: text("picture"),
  role: text("role").notNull().default("member"),
  headscale_user_id: text("headscale_user_id").unique(),
  created_at: integer("created_at", { mode: "timestamp" }).$default(() => new Date()),
  updated_at: integer("updated_at", { mode: "timestamp" }).$default(() => new Date()),
  last_login_at: integer("last_login_at", { mode: "timestamp" }),

  // Deprecated: kept for migration compatibility, will be removed in 1.0
  caps: integer("caps").notNull().default(0),
});

export type HeadplaneUser = typeof users.$inferSelect;
export type HeadplaneUserInsert = typeof users.$inferInsert;

export const authSessions = sqliteTable("auth_sessions", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(), // 'oidc' | 'api_key' | 'password' (proxy auth is request-scoped)
  user_id: text("user_id"),
  api_key_hash: text("api_key_hash"),
  api_key_display: text("api_key_display"),
  oidc_id_token: text("oidc_id_token"),
  expires_at: integer("expires_at", { mode: "timestamp" }).notNull(),
  created_at: integer("created_at", { mode: "timestamp" }).$default(() => new Date()),
});

export type AuthSessionRecord = typeof authSessions.$inferSelect;
export type AuthSessionInsert = typeof authSessions.$inferInsert;

export const auditLog = sqliteTable("audit_log", {
  id: text("id").primaryKey(),
  actor_id: text("actor_id"),
  actor_name: text("actor_name").notNull(),
  action: text("action").notNull(),
  resource_type: text("resource_type").notNull(),
  resource_id: text("resource_id"),
  details: text("details", { mode: "json" }).$type<Record<string, unknown> | null>(),
  created_at: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$default(() => new Date()),
});

export type AuditLogRecord = typeof auditLog.$inferSelect;
export type AuditLogInsert = typeof auditLog.$inferInsert;

export const instances = sqliteTable("instances", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  api_url: text("api_url").notNull(),
  api_key_encrypted: text("api_key_encrypted"),
  oidc_client_id: text("oidc_client_id"),
  oidc_client_secret_encrypted: text("oidc_client_secret_encrypted"),
  is_default: integer("is_default", { mode: "boolean" }).notNull().default(false),
  created_at: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$default(() => new Date()),
  updated_at: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$default(() => new Date()),
});

export type InstanceRecord = typeof instances.$inferSelect;
export type InstanceInsert = typeof instances.$inferInsert;

export const resourceAnnotations = sqliteTable(
  "resource_annotations",
  {
    resource_type: text("resource_type").notNull(),
    resource_id: text("resource_id").notNull(),
    groups: text("groups", { mode: "json" }).$type<string[]>().notNull(),
    note: text("note"),
    // Headplane-local overrides for Headscale users. Machines leave these null.
    display_name: text("display_name"),
    email: text("email"),
    created_at: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$default(() => new Date()),
    updated_at: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .$default(() => new Date()),
  },
  (table) => [primaryKey({ columns: [table.resource_type, table.resource_id] })],
);

export type ResourceAnnotationRecord = typeof resourceAnnotations.$inferSelect;
export type ResourceAnnotationInsert = typeof resourceAnnotations.$inferInsert;

export const rejectedRoutes = sqliteTable(
  "rejected_routes",
  {
    node_id: text("node_id").notNull(),
    route: text("route").notNull(),
    created_at: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$default(() => new Date()),
  },
  (table) => [primaryKey({ columns: [table.node_id, table.route] })],
);

export type RejectedRouteRecord = typeof rejectedRoutes.$inferSelect;
export type RejectedRouteInsert = typeof rejectedRoutes.$inferInsert;

export const headplaneSettings = sqliteTable("headplane_settings", {
  id: integer("id").primaryKey(),
  username: text("username"),
  name: text("name"),
  avatar: text("avatar"),
  theme: text("theme").notNull().default("light"),
});

export type HeadplaneSettingsRecord = typeof headplaneSettings.$inferSelect;
export type HeadplaneSettingsInsert = typeof headplaneSettings.$inferInsert;

export const policyHistory = sqliteTable("policy_history", {
  id: text("id").primaryKey(),
  policy: text("policy").notNull(),
  note: text("note"),
  created_at: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$default(() => new Date()),
});

export type PolicyHistoryRecord = typeof policyHistory.$inferSelect;
export type PolicyHistoryInsert = typeof policyHistory.$inferInsert;

export const notificationState = sqliteTable("notification_state", {
  key: text("key").primaryKey(),
  notified_at: integer("notified_at", { mode: "timestamp" })
    .notNull()
    .$default(() => new Date()),
});

export type NotificationStateRecord = typeof notificationState.$inferSelect;
export type NotificationStateInsert = typeof notificationState.$inferInsert;
