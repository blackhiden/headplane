import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Regression & merge preservation test.
 *
 * Ensures that fork-specific features (especially Local Administrator Authentication)
 * are never silently removed during upstream merges.
 * Documented in docs/MERGE-PRESERVATION.md.
 */
describe("Merge Preservation: Local Administrator Authentication", () => {
  const rootDir = resolve(__dirname, "../../..");

  it("preserves all standalone local admin and fork files", () => {
    const requiredFiles = [
      "app/server/auth/local-admin.ts",
      "app/server/auth/bcrypt-utils.ts",
      "cmd/headplane-hash-password.ts",
      "cmd/headplane-reset-local-admin-password.ts",
      "cmd/headplane-migrate-local-admin.ts",
      "app/routes/admin/admin/users/route.tsx",
      "app/server/annotations.ts",
      "app/utils/annotations.ts",
      "app/components/metadata-dialog.tsx",
      "app/components/metadata-display.tsx",
      "app/components/textarea.tsx",
      "app/routes/users/dialogs/edit-user.tsx",
      "app/routes/api/registrations.ts",
      "app/layout/pending-registrations.tsx",
      "app/types/PendingRegistration.ts",
      "app/routes/api/routes.ts",
      "app/layout/pending-routes.tsx",
      "app/types/PendingRoute.ts",
      "app/server/rejected-routes.ts",
      "drizzle/20261221000000_add_rejected_routes/migration.sql",
      "drizzle/20261218000000_add_resource_annotations/migration.sql",
      "drizzle/20261220000000_add_user_profile_annotations/migration.sql",
      "CODE_GRAPH.md",
      "SCHEMA.md",
      "docs/MERGE-PRESERVATION.md",
    ];

    for (const file of requiredFiles) {
      expect(existsSync(resolve(rootDir, file)), `Expected file to exist: ${file}`).toBe(true);
    }
  });

  it("preserves the merge preservation document contract", () => {
    const docPath = resolve(rootDir, "docs/MERGE-PRESERVATION.md");
    const content = readFileSync(docPath, "utf-8");

    const docStart = "HEADPLANE-FORK-DOC:START";
    const docEnd = "HEADPLANE-FORK-DOC:END";
    expect(content.split(docStart)).toHaveLength(2);
    expect(content.split(docEnd)).toHaveLength(2);
    expect(content.indexOf(docStart)).toBeLessThan(content.indexOf(docEnd));

    const protectedDoc = content.slice(
      content.indexOf(docStart) + docStart.length,
      content.indexOf(docEnd),
    );

    const features = [
      { id: "update-check", tokens: ["app/update-check/"] },
      { id: "qr-scanner", tokens: ["app/components/qr-scanner/"] },
      { id: "local-admin", tokens: ["app/server/auth/local-admin.ts"] },
      { id: "docs", tokens: ["CODE_GRAPH.md"] },
      { id: "navigation", tokens: ["/routes"] },
      { id: "ui-components", tokens: ["empty-state.tsx"] },
      { id: "design-system", tokens: ["Semantic color tokens"] },
      { id: "backend", tokens: ["/api/admin/server-info"] },
      { id: "agent", tokens: ["Fault tolerance and retry logic"] },
      { id: "build-defines", tokens: ["__COMMIT_HASH__", "__BUILD_TIME__"] },
      {
        id: "custom-groups-notes",
        tokens: [
          "resource_annotations",
          "resolveMachineAnnotation",
          "update_metadata",
          "edit-user.tsx",
          "display_name",
          "20261220000000_add_user_profile_annotations",
        ],
      },
      {
        id: "pending-registrations",
        tokens: [
          "app/routes/api/registrations.ts",
          "app/layout/pending-registrations.tsx",
          "pendingRegistrationsResource",
          "Incoming authentication",
          "v1/auth/pending",
          "app/routes/util/live.ts",
          "app/utils/live-data.tsx",
          "Sending SSE event",
          "needsRevalidateRef",
        ],
      },
      {
        id: "pending-routes",
        tokens: [
          "app/routes/api/routes.ts",
          "app/layout/pending-routes.tsx",
          "pendingRoutesResource",
          "Incoming route advertisement",
          "v1/node/routes/pending",
          "rejected_routes",
          "machine.route_reject",
        ],
      },
    ];

    for (const { id, tokens } of features) {
      const start = `HEADPLANE-FORK-FEATURE:START ${id}`;
      const end = `HEADPLANE-FORK-FEATURE:END ${id}`;
      expect(protectedDoc.split(start), `missing start marker for ${id}`).toHaveLength(2);
      expect(protectedDoc.split(end), `missing end marker for ${id}`).toHaveLength(2);
      expect(protectedDoc.indexOf(start)).toBeLessThan(protectedDoc.indexOf(end));

      const block = protectedDoc.slice(
        protectedDoc.indexOf(start) + start.length,
        protectedDoc.indexOf(end),
      );
      for (const token of tokens) {
        expect(block, `${id} block is missing ${token}`).toContain(token);
      }
    }

    const headings = protectedDoc.match(/^### \d+\. /gm) ?? [];
    const markers = protectedDoc.match(/HEADPLANE-FORK-FEATURE:START /g) ?? [];
    expect(markers).toHaveLength(headings.length);
  });

  it("preserves password authentication logic in login action", () => {
    const actionPath = resolve(rootDir, "app/routes/auth/login/action.ts");
    const content = readFileSync(actionPath, "utf-8");

    expect(content).toContain("localAdminContext");
    expect(content).toContain("createPasswordSession");
    expect(content).toContain("local-admin-token");
    expect(content).toContain("Username cannot be empty");
    expect(content).toContain("Password cannot be empty");
  });

  it("preserves password authentication UI in login page", () => {
    const pagePath = resolve(rootDir, "app/routes/auth/login/page.tsx");
    const content = readFileSync(pagePath, "utf-8");

    expect(content).toContain("loginMethod");
    expect(content).toContain("isHydrated");
    expect(content).toContain('name="username"');
    expect(content).toContain('name="password"');
    expect(content).toContain('placeholder="Username"');
    expect(content).toContain('placeholder="Password"');
    expect(content).toContain('placeholder="API Key"');
  });

  it("preserves localAdminContext in server context container", () => {
    const contextPath = resolve(rootDir, "app/server/context.ts");
    const content = readFileSync(contextPath, "utf-8");

    expect(content).toContain("localAdminContext");
    expect(content).toContain("buildLocalAdmin");
    expect(content).toContain("createLocalAdminService");
    expect(content).toContain("path: config.server.base_path");
    expect(content).toContain("basePath: config.server.base_path");
  });

  it("preserves password session support in SQLite schema and auth service", () => {
    const schemaPath = resolve(rootDir, "app/server/db/schema.ts");
    const schemaContent = readFileSync(schemaPath, "utf-8");
    expect(schemaContent).toContain("authSessions");
    expect(schemaContent).toContain("'password'");

    const authPath = resolve(rootDir, "app/server/web/auth.ts");
    const authContent = readFileSync(authPath, "utf-8");
    expect(authContent).toContain("createPasswordSession");
    expect(authContent).toContain("invalidatePasswordSessions");
  });

  it("preserves pending registration approval wiring", () => {
    const actionPath = resolve(rootDir, "app/routes/api/registrations.ts");
    const actionContent = readFileSync(actionPath, "utf-8");
    expect(actionContent).toContain("pendingRegistrationsResource");
    expect(actionContent).toContain("api.auth.register");
    expect(actionContent).toContain("api.auth.reject");

    const liveStorePath = resolve(rootDir, "app/server/headscale/live-store.ts");
    expect(readFileSync(liveStorePath, "utf-8")).toContain("pendingRegistrationsResource");

    const authApiPath = resolve(rootDir, "app/server/headscale/api/resources/auth.ts");
    expect(readFileSync(authApiPath, "utf-8")).toContain("v1/auth/pending");

    const capabilitiesPath = resolve(rootDir, "app/server/headscale/api/capabilities.ts");
    expect(readFileSync(capabilitiesPath, "utf-8")).toContain("pendingRegistrationsSupported");

    const liveRoutePath = resolve(rootDir, "app/routes/util/live.ts");
    expect(readFileSync(liveRoutePath, "utf-8")).toContain("Sending SSE event");

    const liveDataPath = resolve(rootDir, "app/utils/live-data.tsx");
    const liveDataContent = readFileSync(liveDataPath, "utf-8");
    expect(liveDataContent).toContain("needsRevalidateRef");
    expect(liveDataContent).toContain("hasConnectedRef");
  });

  it("preserves pending route approval wiring", () => {
    const actionPath = resolve(rootDir, "app/routes/api/routes.ts");
    const actionContent = readFileSync(actionPath, "utf-8");
    expect(actionContent).toContain("pendingRoutesResource");
    expect(actionContent).toContain("api.nodes.approveRoutes");
    expect(actionContent).toContain("rejectedRoutes.reject");

    const liveStorePath = resolve(rootDir, "app/server/headscale/live-store.ts");
    expect(readFileSync(liveStorePath, "utf-8")).toContain("pendingRoutesResource");

    const nodesApiPath = resolve(rootDir, "app/server/headscale/api/resources/nodes.ts");
    expect(readFileSync(nodesApiPath, "utf-8")).toContain("v1/node/routes/pending");

    const capabilitiesPath = resolve(rootDir, "app/server/headscale/api/capabilities.ts");
    expect(readFileSync(capabilitiesPath, "utf-8")).toContain("pendingRoutesSupported");

    const rejectedPath = resolve(rootDir, "app/server/rejected-routes.ts");
    expect(readFileSync(rejectedPath, "utf-8")).toContain("rejectedRoutes");

    const schemaPath = resolve(rootDir, "app/server/db/schema.ts");
    expect(readFileSync(schemaPath, "utf-8")).toContain("rejected_routes");

    const contextPath = resolve(rootDir, "app/server/context.ts");
    const contextContent = readFileSync(contextPath, "utf-8");
    expect(contextContent).toContain("pendingRoutesResource");
    expect(contextContent).toContain("rejectedRoutesContext");
  });
});
