<!--
FORK-OWNED FILE: docs/MERGE-PRESERVATION.md

This file is not upstream documentation. During an upstream merge, keep every
line between the document start and end markers, including all feature blocks.
Never accept an upstream version that deletes or rewrites this file.
-->

# Merge Preservation

<!-- HEADPLANE-FORK-DOC:START -->

This document describes how Headplane preserves fork-specific features when merging
changes from upstream Headscale.

## Overview

Headplane is a fork of the upstream Headscale web UI that regularly synchronizes
with upstream changes to benefit from improvements and bug fixes. However, the
fork contains significant additional features and architectural changes that must
not be lost during these merges.

**Key principle:** Every upstream merge must explicitly preserve all fork-specific
features, components, and documentation.

## Document Contract

This file is fork-owned. The document start/end markers define the region that
must survive every upstream merge. Inside it, each protected feature has its own
start/end marker pair with a stable feature id. The merge guard
(`pnpm run check:fork`) fails if a marker is missing, duplicated, out of order,
or if a feature block no longer contains its required path or token.

When resolving an upstream merge:

1. Keep this entire file from the fork side when upstream deletes or rewrites it.
2. Keep every feature block, even when the surrounding section is rewritten.
3. Add a new feature block and a matching guard entry when adding a fork feature.
4. Never move a feature outside the document markers.

## Why This Matters

- **Both projects are forks** that regularly merge upstream changes.
- **Upstream merges can delete or overwrite** fork-specific features, either
  through direct file conflicts or by replacing entire directories.
- **Silent data loss** can occur when upstream renames, moves, or deletes files
  that contain fork-specific functionality.
- **CI protection** and explicit documentation help catch accidental removals
  before they reach production.

## Protected Features and Components

The following features and components are fork-specific and must survive all
upstream merges:

<!-- HEADPLANE-FORK-FEATURE:START update-check -->

### 1. Update Check Feature (`app/update-check/`)

**Status:** Critical fork feature — DO NOT REMOVE

The in-app update checker compares the running Docker image's embedded commit
hash against the latest commit on the remote `main` branch for both Headplane
and Headscale.

- **Location:** `app/update-check/`
- **Files:** `index.ts`, `types.ts`, `git-api.ts`, `useUpdateCheck.ts`,
  `UpdateCheckProvider.tsx`, `UpdateCheckModal.tsx`, `README.md`
- **Protection:** Directory isolation with dedicated README explaining preservation
- **CI Check:** Should verify `app/update-check/` exists
- **Restoration:** If removed, copy the directory back from the last known good commit

See `app/update-check/README.md` for complete documentation.

<!-- HEADPLANE-FORK-FEATURE:END update-check -->

<!-- HEADPLANE-FORK-FEATURE:START qr-scanner -->

### 2. QR Scanner Component (`app/components/qr-scanner/`)

**Status:** Critical fork feature — DO NOT REMOVE

A reusable QR code scanner component with browser camera integration that enables
machine registration via QR code scanning. This feature provides a modern,
user-friendly alternative to manual registration workflows.

- **Location:** `app/components/qr-scanner/`
- **Files:** `index.ts`, `qr-scanner.tsx`, `README.md`
- **Used by:** `app/routes/machines/scan-qr.tsx` (machine registration page)
- **Tests:** `tests/component/qr-scanner.test.tsx`, `tests/component/scan-qr.test.tsx`
- **Dependencies:** Uses `html5-qrcode` library for QR decoding
- **Features:** Camera permission handling, error states, validation, 10 FPS scanning
- **Protection:** Directory isolation with dedicated README and comprehensive test coverage
- **CI Check:** Should verify `app/components/qr-scanner/` exists
- **Restoration:** If removed, copy the directory back from the last known good commit

See `app/components/qr-scanner/README.md` for complete documentation.

<!-- HEADPLANE-FORK-FEATURE:END qr-scanner -->

<!-- HEADPLANE-FORK-FEATURE:START local-admin -->

### 3. Local Administrator Authentication (`app/server/auth/local-admin.ts`)

**Status:** Critical fork feature — DO NOT REMOVE

Enables administrative authentication using a username and password instead of requiring a raw Headscale API key or external OIDC single sign-on provider. This feature provides a standalone, secure login mechanism for self-hosted deployments. It includes bcrypt cost-12 hash enforcement, brute-force rate limiting, profile management, and automatic session invalidation.

- **Location & Key Files:**
  - `app/server/auth/local-admin.ts` — `createLocalAdminService` factory and `LocalAdminService` interface managing username/password verification, rate limiting (max 5 failed attempts per 15-minute sliding window per username), and dynamic credential updates.
  - `app/server/auth/bcrypt-utils.ts` — Bcrypt utilities enforcing cost-12 hashes (`validateBcryptHash`), password verification (`verifyPassword`), and hashing (`hashPassword`).
  - `app/server/context.ts` — Dependency injection container exposing `localAdminContext`, building `LocalAdminService` when `config.user` is defined, and enforcing mutual exclusivity (disabling OIDC and proxy authentication when local admin mode is active).
  - `app/server/config/config-schema.ts` & `app/server/config/load.ts` — ArkType schema and config loader validating `user.username`, `user.password` (bcrypt cost 12), `user.password_path`, `user.name`, and `user.avatar`.
  - `app/server/config/write.ts` — `updateConfig` helper writing configuration changes atomically with private timestamped backups (`.bak.<timestamp>`) and atomic file replacement.
  - `app/server/db/schema.ts` & `app/server/web/auth.ts` — Database schema supporting `authSessions` with `kind = 'password'`, `createPasswordSession`, and `invalidatePasswordSessions()` which revokes all active password sessions upon credential changes.
  - `app/routes/auth/login/action.ts` & `app/routes/auth/login/page.tsx` — Login interface offering username/password authentication alongside API key login.
  - `app/routes/admin/admin/users/route.tsx` — Local administrator profile administration UI allowing username, name, avatar, and password updates.
  - `app/routes/admin/route.tsx` — Administration panel exposing masked Headscale API key view/edit for local administrators.
  - CLI management tools:
    - `cmd/headplane-hash-password.ts` — CLI tool generating bcrypt cost-12 hashes from stdin (`headplane hash-password --password-stdin`).
    - `cmd/headplane-reset-local-admin-password.ts` — CLI tool resetting administrator passwords when config is read-only or in headless environments.
    - `cmd/headplane-migrate-local-admin.ts` — CLI tool migrating legacy Headscale database users to `config.yaml`.
- **Tests:**
  - `tests/unit/auth/local-admin.test.ts` — Rate limiting, credential validation, update verification.
  - `tests/unit/auth/bcrypt-utils.test.ts` — Bcrypt cost-12 validation and password verification.
  - `tests/unit/auth/password-login-action.test.ts` — Login action handling, error handling, session cookie issuance.
  - `tests/unit/auth/session-invalidation.test.ts` — Password session revocation in SQLite.
  - `tests/unit/routes/admin-users.test.ts` — Admin profile loader, profile action, password action.
  - `tests/unit/server/config/user-fields.test.ts` — Configuration schema validation for user fields.
  - `tests/integration/cli/reset-password.test.ts` — CLI reset tool execution and config updates.
  - `tests/integration/cli/migrate-local-admin.test.ts` — CLI migration from legacy database.
- **Why It Is Vulnerable During Upstream Merges:**
  - Upstream Headscale web UI does not support username/password authentication (only API keys and OIDC).
  - Merging upstream updates into shared files (`app/server/context.ts`, `app/routes/auth/login/action.ts`, `app/routes/auth/login/page.tsx`, `app/server/web/auth.ts`) can silently discard the `localAdmin` context, login form toggle, or `kind = 'password'` session handling.
  - Standalone fork files (`app/server/auth/local-admin.ts`, `app/server/auth/bcrypt-utils.ts`, `cmd/headplane-*.ts`) can be orphaned or accidentally deleted if not protected.
- **Protection:**
  - Explicit file and context preservation across all upstream merges.
  - Comprehensive unit and integration test coverage verifying authentication, session lifecycle, and CLI utilities.
- **CI & Pre-Commit Check:**
  - Automated check script: `scripts/check-fork-features.sh` (or `pnpm run check:fork`).
  - Unit test: `tests/unit/auth/merge-preservation.test.ts` (runs in `pnpm test:unit`).
  - Pre-commit hook: Configured in `lefthook.yml` under `check_fork`.
  - CI Workflow: Runs `scripts/check-fork-features.sh` in `.github/workflows/build.yaml`.
  - Verifies existence of:
    - `app/server/auth/local-admin.ts`
    - `app/server/auth/bcrypt-utils.ts`
    - `cmd/headplane-hash-password.ts`
    - `cmd/headplane-reset-local-admin-password.ts`
    - `cmd/headplane-migrate-local-admin.ts`
    - `app/routes/admin/admin/users/route.tsx`
  - Verifies presence of password authentication in shared files:
    - `app/routes/auth/login/action.ts` (`localAdminContext`, `createPasswordSession`)
    - `app/routes/auth/login/page.tsx` (`loginMethod`, `name="password"`, `isHydrated`)
    - `app/server/context.ts` (`localAdminContext`, `buildLocalAdmin`)
    - `app/server/db/schema.ts` (`authSessions` with `'password'`)
    - `app/server/web/auth.ts` (`createPasswordSession`, `invalidatePasswordSessions`)
- **Restoration:**
  If accidentally removed or overwritten during an upstream merge:
  ```bash
  git checkout <last-good-commit> -- \
    app/server/auth/local-admin.ts \
    app/server/auth/bcrypt-utils.ts \
    cmd/headplane-hash-password.ts \
    cmd/headplane-reset-local-admin-password.ts \
    cmd/headplane-migrate-local-admin.ts \
    app/routes/admin/admin/users/route.tsx \
    app/routes/auth/login/action.ts \
    app/routes/auth/login/page.tsx
  ```
  And re-verify integration in `app/server/context.ts` and `app/server/web/auth.ts`. Run `pnpm run check:fork` to validate.

See `docs/configuration/index.md#local-administrator-profile` for complete documentation.

<!-- HEADPLANE-FORK-FEATURE:END local-admin -->

<!-- HEADPLANE-FORK-FEATURE:START docs -->

### 4. Documentation

Fork-specific documentation that must be preserved:

- **`CODE_GRAPH.md`** — High-level codebase structure and architecture map
  (deleted upstream, kept locally)
- **`SCHEMA.md`** — Database and configuration schema documentation
- **`docs/MERGE-PRESERVATION.md`** — This document
- **`session.md`** — Session continuity and working context
- **`ROADMAP.md`** — Fork-specific roadmap and feature tracking

<!-- HEADPLANE-FORK-FEATURE:END docs -->

<!-- HEADPLANE-FORK-FEATURE:START navigation -->

### 5. Navigation and Routes

Additional navigation tabs and routes not present in upstream:

- `/routes` — Routes management page
- `/topology` — Network topology visualization
- `/derp` — DERP server status and configuration
- `/instances` — Multi-instance dashboard
- `/audit` — Audit log viewer
- `/admin` — Administration panel with API key management (reached from
  Settings → Administration)
- `/admin/admin/users` — Local administrator profile and password management

<!-- HEADPLANE-FORK-FEATURE:END navigation -->

<!-- HEADPLANE-FORK-FEATURE:START ui-components -->

### 6. UI Components

Fork-specific UI components in `app/components/`:

- `empty-state.tsx` — Empty state display component
- `error-banner.tsx` — Error notification banner
- `loading-spinner.tsx` — Loading state indicator
- `table-list.tsx` — Enhanced table/list component
- `server-info-card.tsx` — Server information display

Note: The `qr-scanner/` component is documented separately above as a critical feature.

<!-- HEADPLANE-FORK-FEATURE:END ui-components -->

<!-- HEADPLANE-FORK-FEATURE:START design-system -->

### 7. Design System Enhancements

Fork-specific design tokens and theme system:

- Semantic color tokens (canvas, surface, raised, subtle, hover, line, fg, muted,
  faint, accent, ok, warn, bad, danger)
- Enhanced dark mode support
- Backdrop blur effects on header and footer
- Sticky header with active pill indicators

<!-- HEADPLANE-FORK-FEATURE:END design-system -->

<!-- HEADPLANE-FORK-FEATURE:START backend -->

### 8. Backend Features

Fork-specific backend functionality:

- `/api/admin/server-info` — Merged server info endpoint
- `/api/v1/derp` — DERP status endpoint (fork-only, returns 404 on upstream)
- Enhanced authentication and session management (local admin and password sessions)
- Config file atomic updates with backup

<!-- HEADPLANE-FORK-FEATURE:END backend -->

<!-- HEADPLANE-FORK-FEATURE:START agent -->

### 9. Agent Enhancements

Fork-specific Headplane Agent improvements:

- Fault tolerance and retry logic
- Enhanced caching and periodic sync model
- Extended integration tests
- A failed sync reports the reason: the agent's last `LOG FATAL`/`LOG ERROR`
  line is kept per child process and appended to the "Agent process closed
  unexpectedly" error.
- `assertTagInPolicy()` checks the policy's `tagOwners` for the agent's tag
  before it creates the pre-auth key, since Headscale refuses a key whose tag
  the policy does not define.

<!-- HEADPLANE-FORK-FEATURE:END agent -->

<!-- HEADPLANE-FORK-FEATURE:START build-defines -->

### 10. Build Defines (`vite.config.ts`, `vitest.config.ts`)

**Status:** Critical fork feature — DO NOT REMOVE

The update checker and version reporting depend on build-time globals. Upstream
syncs repeatedly rewrite the Vite configuration, so these defines must be
restored in both the app and test configs after every merge.

- **Required defines:** `__COMMIT_HASH__`, `__BUILD_TIME__`
- **App config:** `vite.config.ts`
- **Test config:** `vitest.config.ts`
- **Consumers:** `app/root.tsx`, `app/routes/util/info.ts`, `app/update-check/`
- **CI Check:** `pnpm run check:fork` verifies both defines in `vite.config.ts`
- **Restoration:** Re-add the derive blocks and `define` entries from the last
  known good commit, then run `pnpm run check:fork` and `pnpm run build`.

<!-- HEADPLANE-FORK-FEATURE:END build-defines -->

<!-- HEADPLANE-FORK-FEATURE:START custom-groups-notes -->

### 11. Custom Groups and Notes (`resource_annotations`)

**Status:** Critical fork feature — DO NOT REMOVE

Headplane lets machines and Headscale users carry custom **Groups** and an
editable **Note** that are stored only in Headplane's SQLite database. They are
separate from Headscale ACL policy groups and tags: the ACL group editor is
labelled **Edit ACL groups**, while the custom metadata dialog is opened from
the Groups and Note columns or **Edit groups & note**.

The **Unlinked Headscale Users** table also has an **Edit** menu (replacing the
old **Rename** menu) that edits a Headscale user's **Username**, **Display
Name**, **Email**, and custom **Groups** in one dialog. Headscale's API has no
endpoint to update a user's display name or email after creation, so Headplane
stores those two fields as local overrides in `resource_annotations` alongside
the custom groups. Clearing either field falls back to Headscale's value.

- **Core storage and service:**
  - `app/server/db/schema.ts` — `resourceAnnotations` table definition and
    exported record/insert types, including the `display_name` and `email`
    override columns.
  - `drizzle/20261218000000_add_resource_annotations/migration.sql` — creates
    `resource_annotations` with primary key
    `(resource_type, resource_id)` and JSON `groups` plus nullable `note`.
  - `drizzle/20261220000000_add_user_profile_annotations/migration.sql` — adds
    the nullable `display_name` and `email` override columns.
  - `app/server/annotations.ts` — `createAnnotationService` with `get`, `list`,
    `listGroups`, `update`, and `remove`. Rows are keyed per resource with
    `resource_type` equal to `"machine"` or `"headscale_user"`. User rows also
    carry `displayName` and `email` overrides.
  - `app/server/context.ts` — exposes `annotationsContext` wired to
    `createAnnotationService(db)`.
  - `app/utils/annotations.ts` — `normalizeAnnotationInput`, group validation
    (1–40 characters, no control characters), note limit (1000 characters),
    `ResourceAnnotation` (with optional `displayName`/`email`), and
    `resolveMachineAnnotation` for group inheritance.
- **Machine integration:**
  - `app/routes/machines/machine-actions.ts` — `update_metadata` intent and
    annotation removal on delete/batch delete.
  - `app/routes/machines/overview.tsx`, `machine.tsx`,
    `components/machine-row.tsx`, `components/menu.tsx`,
    `components/machine-filters.tsx`, `hooks/use-machine-filter-params.ts` —
    loads and displays effective annotations, shows inherited groups from the
    owning Headscale user, and provides the **Group** filter (`?group=...`) and
    edit controls.
  - `app/routes/machines/machine.tsx` also displays Groups and Note attributes
    on the detail page and prefills inherited groups in the dialog.
- **User integration:**
  - `app/routes/users/user-actions.ts` — `edit` intent (renames in Headscale and
    saves display name, email, and custom groups), `update_metadata` intent
    (preserves the display name and email overrides), and annotation removal on
    delete/batch delete.
  - `app/routes/users/dialogs/edit-user.tsx` — the **Edit** dialog for unlinked
    Headscale users with **Username**, **Display Name**, **Email**, and
    **Groups** fields. OIDC-managed users can't be renamed, but the other fields
    remain editable.
  - `app/routes/users/overview.tsx`, `components/headplane-user-row.tsx`,
    `components/headscale-user-row.tsx`, `components/menu.tsx`,
    `components/headscale-user-menu.tsx`, `dialogs/user-groups.tsx` — loads and
    edits annotations for linked Headplane users and unlinked Headscale users,
    applies the display name and email overrides to unlinked users, and provides
    the **Group** filter on the **Unlinked Headscale Users** table (`?group=...`).
- **Shared UI:**
  - `app/components/metadata-dialog.tsx` — shared Groups + Note dialog
    submitting `update_metadata`.
  - `app/components/metadata-display.tsx` — `GroupChips` and `NotePreview`.
  - `app/components/textarea.tsx` — shared note textarea.
  - `app/components/filter-dropdown.tsx` — shared group filter dropdown used by
    both tables.
- **Behavior contract:**
  - A machine with no custom groups of its own inherits the custom groups of its
    owning Headscale user via `resolveMachineAnnotation`; once the machine has
    its own groups they override the inherited groups. Tagged-devices
    placeholder users are not treated as owners. Existing machines with empty
    groups inherit on load.
  - The **Edit** menu on the **Unlinked Headscale Users** table edits **Username**
    (a Headscale rename), **Display Name**, **Email**, and custom **Groups**.
    Display name and email are stored in Headplane as overrides because
    Headscale has no API to update them; clearing a field falls back to
    Headscale's value. OIDC-managed users can't be renamed, but their display
    name, email, and groups can still be edited.
  - `update_metadata` preserves the display name and email overrides, and
    `edit` preserves the note. Empty groups, note, display name, and email
    remove the stored row. Deleting a machine or Headscale user through
    Headplane removes its annotation.
  - Annotation edits require `write_machines` (with full machine access for the
    row UI) or `write_users`; they never change ACL policy, tags, or tailnet
    access.
- **Tests:**
  - `tests/unit/server/annotations.test.ts` (annotation CRUD and profile
    overrides)
  - `tests/unit/utils/annotations.test.ts`
  - `tests/integration/headplane/machines.test.ts` (annotation CRUD and owner
    group inheritance)
  - `tests/integration/headplane/users.test.ts` (user annotation CRUD, `edit`
    intent, and profile overrides)
  - `tests/integration/headplane/permissions.test.ts` (`update_metadata`
    permission coverage)
- **Why it is vulnerable during upstream merges:**
  - The feature touches shared files that upstream rewrites frequently:
    `app/server/context.ts`, `app/server/db/schema.ts`,
    `app/routes/machines/overview.tsx`, `app/routes/machines/machine.tsx`,
    `app/routes/machines/machine-actions.ts`, `app/routes/users/overview.tsx`,
    `app/routes/users/user-actions.ts`, and the row/filter/menu components.
  - Upstream syncs can replace route files wholesale, dropping the annotation
    loader, `edit`/`update_metadata` intents, delete cleanup, inherited groups,
    profile overrides, or group filters. The migrations must never be deleted or
    reordered.
  - The ACL policy group editor must remain distinct from these Headplane-local
    groups; do not collapse the two concepts or remove the **Edit ACL groups**
    label distinction.
- **Conflict rule:**
  - Keep the `resource_annotations` table, both migrations, annotation service,
    `annotationsContext`, `edit` and `update_metadata` actions,
    `resolveMachineAnnotation`, `edit-user.tsx`, metadata UI components, group
    filters, tests, and docs.
  - When merging upstream versions of the Machines/Users routes, manually
    re-apply annotation loading, inherited groups, profile overrides, action
    intents, row cells, menu entries, delete cleanup, and `?group=...` filters.
- **Restore:**
  ```bash
  git checkout <last-good-commit> -- \
    app/server/annotations.ts \
    app/utils/annotations.ts \
    app/server/db/schema.ts \
    app/server/context.ts \
    drizzle/20261218000000_add_resource_annotations \
    drizzle/20261220000000_add_user_profile_annotations \
    app/components/metadata-dialog.tsx \
    app/components/metadata-display.tsx \
    app/components/textarea.tsx \
    app/components/filter-dropdown.tsx \
    app/routes/machines \
    app/routes/users
  ```
- **Verify:**
  ```bash
  pnpm run check:fork
  pnpm exec vitest run --project unit tests/unit/utils/annotations.test.ts tests/unit/server/annotations.test.ts
  pnpm exec vitest run --project integration:app tests/integration/headplane/machines.test.ts tests/integration/headplane/users.test.ts
  pnpm run build
  ```
- **CI and guard:** `scripts/check-fork-features.sh` verifies the annotation
  files, both migrations, schema/context/action integration, the `edit` intent,
  and this document block. The matching marker entry is also checked by
  `tests/unit/auth/merge-preservation.test.ts`.

See `docs/SPECIFICATION.md` (FR-2.8, FR-3.3) and `docs/features/acls.mdx` for
user-facing documentation.

<!-- HEADPLANE-FORK-FEATURE:END custom-groups-notes -->

<!-- HEADPLANE-FORK-FEATURE:START pending-registrations -->

### 12. Pending Registration Approval (`app/routes/api/registrations.ts`)

**Status:** Critical fork feature — DO NOT REMOVE

When a device starts an interactive Headscale registration, Headscale keeps the
request in its auth cache until an administrator accepts or rejects it. This
feature surfaces those pending requests in Headplane as a real-time popup so an
administrator can assign an owner and accept or reject the device without
copying the registration key.

- **Location & Key Files:**
  - `app/routes/api/registrations.ts` — resource route `/api/registrations`.
    Requires `write_machines`. Handles `intent=accept` (calls
    `POST /api/v1/auth/register` with the chosen user and auth ID) and
    `intent=reject` (calls `POST /api/v1/auth/reject`). Refreshes the
    `pendingRegistrations` and `nodes` live-store resources and records an audit
    entry (`machine.register` or `machine.reject`).
  - `app/layout/pending-registrations.tsx` — modal popup rendered by the app
    layout. Shows hostname, OS, requested tags, machine key, node key, and
    expiry; lets the admin pick a Headscale user and accept or reject. A
    "Later" button dismisses the current request for the session.
  - `app/layout/app.tsx` — loader loads pending registrations and users for
    principals with `write_machines` when the server supports the endpoint, and
    renders the popup.
  - `app/types/PendingRegistration.ts` — `PendingRegistration` type, exported
    from `app/types/index.ts`.
  - `app/server/headscale/api/resources/auth.ts` — `AuthApi.listPending()`,
    `register()`, and `reject()`. `listPending()` treats a 404 as an empty list
    so upstream Headscale degrades gracefully.
  - `app/server/headscale/api/capabilities.ts` —
    `pendingRegistrationsSupported` is true for fork builds (`1.x`) and unknown
    versions.
  - `app/server/headscale/live-store.ts` — `pendingRegistrationsResource`
    polls `GET /api/v1/auth/pending` every second; changes flow over the
    existing `/events/live` SSE stream.
  - `app/routes/util/live.ts` — the SSE endpoint logs every event it sends
    (`Sending SSE event` for `hello` and `changed`, plus heartbeat) and
    connect/disconnect at `info`.
  - `app/utils/live-data.tsx` — keeps deferred revalidation
    (`needsRevalidateRef`) so a `changed` event that arrives while a
    revalidation is in flight is not lost, and revalidates on reconnect when
    the `hello` versions differ (`hasConnectedRef`).
  - `app/server/context.ts` — registers `pendingRegistrationsResource` in the
    live store.
  - `app/server/audit/index.ts` — adds the `machine.reject` audit action.
  - `app/routes.ts` — registers `/api/registrations`.
  - `tests/unit/headscale/auth-api.test.ts` — unit tests for the auth API
    paths, 404 fallback, and capability.
  - `tests/unit/routes/live.test.ts`, `tests/unit/routes/live-loader.test.ts`
    — SSE endpoint session checks.
  - `tests/integration/headplane/machines.test.ts` — integration tests for
    accepting and rejecting a waiting machine.
- **Headscale dependency:** `GET /api/v1/auth/pending` (admin API key or
  `devices:core` OAuth scope) and the existing `POST /api/v1/auth/register` and
  `POST /api/v1/auth/reject` endpoints. The pending endpoint returns the raw
  auth ID because the authenticated administrator needs it to answer the
  request; it is never logged. Headscale logs every pending response
  (`serving pending registrations` with count and hostnames) and includes the
  hostname in `starting node registration`. `TestAPIV1AuthPendingFullRouter`
  covers the endpoint through the full HTTP router.
- **Protection:** The popup is rendered from the app layout, so it appears on
  every page for administrators. The action route enforces `write_machines`
  server-side. The capability flag and 404 fallback keep upstream Headscale
  working. Deferred revalidation and reconnect catch-up keep the popup
  reliable when other resources revalidate or a dialog pauses live data.
- **CI Check:** `pnpm run check:fork` verifies the files, the
  `pendingRegistrationsResource` wiring, the `Incoming authentication` popup
  text, the `v1/auth/pending` API path, the SSE send log, and the
  deferred/reconnect revalidation.
- **Restoration:** If removed, restore the files above from the last known good
  commit and re-apply the `app/layout/app.tsx`, `app/server/context.ts`,
  `app/server/audit/index.ts`, `app/routes.ts`, `app/routes/util/live.ts`, and
  `app/utils/live-data.tsx` wiring.

See `docs/SPECIFICATION.md` (FR-2.9) and `docs/ARCHITECTURE.md` for
user-facing documentation.

<!-- HEADPLANE-FORK-FEATURE:END pending-registrations -->

<!-- HEADPLANE-FORK-FEATURE:START pending-routes -->

### 13. Pending Route Approval (`app/routes/api/routes.ts`)

**Status:** Critical fork feature — DO NOT REMOVE

When a node advertises a subnet route or exit node, Headscale keeps the route
unapproved until an administrator accepts it. This feature surfaces those
pending route advertisements in Headplane as a real-time popup so an
administrator can review the route, its machine, and its owner, then accept or
reject it.

- **Location & Key Files:**
  - `app/routes/api/routes.ts` — resource route `/api/routes`. Requires
    `write_machines`. Handles `intent=accept` (appends the route to the node's
    approved routes and calls `POST /api/v1/node/{id}/approve_routes`) and
    `intent=reject` (records the route in `rejected_routes`). Refreshes the
    `pendingRoutes` and `nodes` live-store resources and records an audit entry
    (`machine.routes` or `machine.route_reject`).
  - `app/layout/pending-routes.tsx` — modal popup rendered by the app layout.
    Shows the route, whether it is an exit node or subnet route, the machine
    name/hostname, the owner, and the node ID; lets the admin accept or reject.
    A "Later" button dismisses the current route for the session.
  - `app/layout/pending-registrations.tsx` — registration popup, refactored to
    take `onDismiss` so the layout can show one popup at a time.
  - `app/layout/app.tsx` — loader loads pending routes and the rejected-route
    set for principals with `write_machines` when the server supports the
    endpoint, filters rejected routes, and renders the registration popup or
    the route popup.
  - `app/types/PendingRoute.ts` — `PendingRoute` type, exported from
    `app/types/index.ts`.
  - `app/server/headscale/api/resources/nodes.ts` — `NodeApi.listPendingRoutes()`
    with a 404 fallback to an empty list.
  - `app/server/headscale/api/capabilities.ts` — `pendingRoutesSupported` is
    true for fork builds (`1.x`) and unknown versions.
  - `app/server/headscale/live-store.ts` — `pendingRoutesResource` polls
    `GET /api/v1/node/routes/pending` every second; changes flow over the
    existing `/events/live` SSE stream.
  - `app/server/rejected-routes.ts` — `createRejectedRouteService` and
    `routeKey()` over the `rejected_routes` table.
  - `app/server/db/schema.ts` — `rejected_routes` table.
  - `drizzle/20261221000000_add_rejected_routes/migration.sql` — creates the
    table.
  - `app/server/context.ts` — exposes `rejectedRoutesContext` and registers
    `pendingRoutesResource` in `createLiveStore([...])`. Without that
    registration `get()` throws `LiveStore: unknown resource "pendingRoutes"`,
    the layout loader swallows the error, and the popup silently never appears;
    `check:fork` and `merge-preservation.test.ts` guard it.
  - `app/server/audit/index.ts` — adds the `machine.route_reject` audit action.
  - `app/routes.ts` — registers `/api/routes`.
  - `app/routes/audit/overview.tsx` — adds `machine.reject` and
    `machine.route_reject` filter options.
  - `app/utils/live-data.tsx` — reference-counted pause/resume so multiple
    dialogs do not cancel each other's pause.
  - `app/components/dialog.tsx` — pauses live data on open and resumes on
    cleanup.
  - `tests/unit/headscale/routes-api.test.ts` — unit tests for the pending
    routes API path, 404 fallback, and capability.
  - `tests/integration/headplane/machines.test.ts` — integration tests for
    accepting and rejecting a pending route.
- **Headscale dependency:** `GET /api/v1/node/routes/pending` (admin API key or
  `devices:core` OAuth scope) and the existing
  `POST /api/v1/node/{id}/approve_routes` endpoint. Headscale logs every pending
  response (`serving pending routes` with count and routes).
- **Protection:** The popup is rendered from the app layout, so it appears on
  every page for administrators. The action route enforces `write_machines`
  server-side. The capability flag and 404 fallback keep upstream Headscale
  working. Rejected routes persist in `rejected_routes` so they are not offered
  again; approving a route clears its rejection.
- **CI Check:** `pnpm run check:fork` verifies the files, the
  `pendingRoutesResource` wiring, the `Incoming route advertisement` popup text,
  the `v1/node/routes/pending` API path, the `rejected_routes` table, and the
  `machine.route_reject` audit action.
- **Restoration:** If removed, restore the files above from the last known good
  commit and re-apply the `app/layout/app.tsx`, `app/server/context.ts`,
  `app/server/audit/index.ts`, `app/routes.ts`, `app/routes/audit/overview.tsx`,
  `app/utils/live-data.tsx`, and `app/components/dialog.tsx` wiring.

See `docs/SPECIFICATION.md` (FR-2.10) and `docs/ARCHITECTURE.md` for
user-facing documentation.

<!-- HEADPLANE-FORK-FEATURE:END pending-routes -->

<!-- HEADPLANE-FORK-FEATURE:START profile-settings -->

### 14. Profile Settings Persistence (`app/server/headplane-settings.ts`)

**Status:** Critical fork feature — DO NOT REMOVE

The Profile Settings page stores the local administrator's profile settings
(username, display name, avatar, and theme) in Headplane's own database instead
of writing `config.yaml`, so settings can be changed when the config file is
read-only. On startup Headplane reads the stored values and falls back to the
config file for any value that has not been saved.

- **Location & Key Files:**
  - `app/server/headplane-settings.ts` — `createHeadplaneSettingsService`
    (single-row `headplane_settings` get/save), `resolveHeadplaneSettings`
    (database value wins, config file value as fallback),
    `parseHeadplaneSettingsUpdate` (validation), and
    `applyHeadplaneSettingsToConfig` (startup merge into `config.user`).
  - `app/server/db/schema.ts` — `headplaneSettings` table definition.
  - `drizzle/20261231000000_add_headplane_settings/migration.sql` — creates the
    single-row `headplane_settings` table (`id = 1`).
  - `app/server/context.ts` — creates the service, reads the settings row at
    startup and overlays it onto `config.user`, and exposes
    `headplaneSettingsContext`.
  - `app/routes/api/v1/headplane-settings.ts` — `GET` resolves database-first
    with config-file fallback; `POST` validates and saves to the database.
  - `app/routes/settings/profile.tsx` — Profile Settings page; loader/action use
    the settings service directly and the three cards (User Information,
    Settings, Change Password) render in a single row of three equal columns at
    `lg` (`lg:grid-cols-3`).
  - `tests/unit/server/headplane-settings.test.ts` — service and fallback tests.
- **Protection:** `pnpm run check:fork` verifies the service, schema, migration,
  context wiring, and route tokens.
- **Restoration:** If removed, restore the files above from the last known good
  commit and re-apply the `app/server/context.ts` and `app/routes.ts` wiring.

See `SCHEMA.md` (table 8) and `CHANGELOG.md` for documentation.

<!-- HEADPLANE-FORK-FEATURE:END profile-settings -->

<!-- HEADPLANE-FORK-FEATURE:START machine-attention -->

### 15. Machine Attention, Inventory Export, and Diagnostics

**Status:** Critical fork feature — DO NOT REMOVE

The Machines page surfaces machine attention from the Headscale v0 node API
(`problems`, `updateAvailable`, `approved`, `expiry`), summarises machines by
Tailscale version and OS, exports the machine inventory, and copies a
non-secret diagnostic summary. Everything is client-side data shaping over the
existing machines loader; no schema or agent change is required.

- **Location & Key Files:**
  - `app/server/headscale/api/resources/nodes.ts` — `fetchClientInfo` also
    carries `problems`, `updateAvailable`, and `approved` from the v0 nodes.
  - `app/types/Machine.ts` — optional `problems`, `updateAvailable`, `approved`.
  - `app/utils/node-info.ts` — `needsUpdate`, `isExpiringSoon`, `isUnapproved`,
    `hasProblems`, `needsAttention`, and `ATTENTION_MATCH`.
  - `app/utils/machine-overview.ts` — `countTailscaleVersions` and
    `countOperatingSystems`.
  - `app/utils/machine-export.ts` — `buildInventoryRows`, `toCsv`, `toJson`.
  - `app/utils/machine-diagnostics.ts` — `formatMachineDiagnostics`.
  - `app/components/tags/Attention.tsx` — `NeedsUpdateTag`, `UnapprovedTag`,
    `ProblemsTag`.
  - `app/routes/machines/components/attention-summary.tsx` — `AttentionSummary`.
  - `app/routes/machines/components/software-overview.tsx` —
    `SoftwareOverview`.
  - `app/routes/machines/components/export-menu.tsx` — `ExportMenu`.
  - `app/routes/machines/components/machine-row.tsx` — attention badges via
    `uiTagsForNode` and the update arrow via `needsUpdate`.
  - `app/routes/machines/hooks/use-machine-filter-params.ts` and
    `app/routes/machines/components/machine-filters.tsx` — the `attention`
    filter parameter.
  - `app/routes/machines/overview.tsx` — renders the summary cards and exports
    the filtered machines.
  - `app/routes/machines/machine.tsx` — **Copy diagnostics** button and the
    `Problems` attribute.
  - `tests/unit/utils/node-info.test.ts`, `machine-overview.test.ts`,
    `machine-export.test.ts`, `machine-diagnostics.test.ts`;
    `tests/component/attention-summary.test.tsx`.
- **Protection:** `pnpm run check:fork` verifies the files above, the overview
  integration (`AttentionSummary`, `SoftwareOverview`, `ExportMenu`), and the
  detail integration (`formatMachineDiagnostics`).
- **Restoration:** If removed, restore the files above from the last known good
  commit and re-apply the machine filter, overview, row, and detail wiring.

See `docs/SPECIFICATION.md` (FR-2.11) and `CHANGELOG.md` for documentation.

<!-- HEADPLANE-FORK-FEATURE:END machine-attention -->

<!-- HEADPLANE-FORK-FEATURE:START medium-value-lightweight -->

### 16. Policy History, Notifications, Status Page, Bulk Actions, and Cleanup

**Status:** Critical fork feature — DO NOT REMOVE

The "medium value, still lightweight" Headplane features: ACL policy history and
rollback, pending-approval and node-reminder notifications, a token-gated public
status page, bulk machine approve/route-approve actions, and a read-only cleanup
report.

- **Location & Key Files:**
  - `app/server/policy-history.ts` — `createPolicyHistoryService` over the
    `policy_history` table (record, list, get; keeps the newest 200 entries).
  - `drizzle/20270101000000_add_policy_history/migration.sql` — creates
    `policy_history`.
  - `app/routes/acls/acl-action.ts` — records every saved policy version with
    its optional note and adds the `restore` intent.
  - `app/routes/acls/acl-loader.ts` — loads history and the cleanup report.
  - `app/routes/acls/components/policy-history.tsx` — History tab with compare
    and restore.
  - `app/routes/acls/components/cleanup-report.tsx` — Cleanup tab.
  - `app/utils/cleanup.ts` — `buildCleanupReport` (undeclared tags, tags with no
    owner, unused groups, machines without expiry).
  - `app/server/notifications.ts` — `createNotificationService`,
    `collectNodeReminders`, `buildNotificationRequest`; subscribes to the live
    store for pending registrations/routes and runs the reminder interval.
  - `drizzle/20270101000001_add_notification_state/migration.sql` — creates
    `notification_state` for deduplication.
  - `app/server/status-page.ts` — `isStatusTokenValid` (constant-time compare).
  - `app/utils/status-page.ts` — `buildStatusSummary` (aggregate only).
  - `app/routes/status/page.tsx` — public `/status/:token` route.
  - `app/server/headscale/api/resources/nodes.ts` — `approve()` via
    `PUT /api/headscale/v0/nodes/{id}/approval`.
  - `app/server/headscale/api/capabilities.ts` — `nodeApprovalSupported`.
  - `app/routes/machines/machine-actions.ts` — `batch_approve` and
    `batch_approve_routes` intents.
  - `app/routes/machines/components/bulk-actions.tsx` — Approve and Approve
    routes bulk actions.
  - `app/server/config/config-schema.ts` — `notifications` and `status_page`
    sections.
  - `app/server/context.ts` — `policyHistoryContext`, `notificationsContext`,
    service creation, start and dispose wiring.
  - `app/routes.ts` — registers `/status/:token`.
  - `tests/unit/server/policy-history.test.ts`,
    `tests/unit/server/notifications.test.ts`,
    `tests/unit/utils/status-page.test.ts`, `tests/unit/utils/cleanup.test.ts`,
    `tests/unit/headscale/routes-api.test.ts`,
    `tests/component/bulk-actions.test.tsx`.
- **Protection:** `pnpm run check:fork` verifies the files above, the ACL
  history/cleanup wiring, the bulk approve intents, the status route, and the
  notification service wiring.
- **Restoration:** If removed, restore the files above from the last known good
  commit and re-apply the `app/server/context.ts`, `app/routes.ts`,
  `app/routes/acls/overview.tsx`, `app/routes/machines/overview.tsx`, and
  `app/server/db/schema.ts` wiring.

See `docs/SPECIFICATION.md` (FR-2.12, FR-2.13, FR-4.3, FR-11, FR-12),
`SCHEMA.md` (tables 9 and 10), and `CHANGELOG.md` for documentation.

<!-- HEADPLANE-FORK-FEATURE:END medium-value-lightweight -->

## Merge Preservation Strategy

### Before Merging

1. **Document the current state** in `session.md`:
   - Current commit hash
   - List of all protected features and files
   - Any known conflicts or areas of concern

2. **Review upstream changes**:
   - Check the upstream changelog and commit history
   - Identify files that have been moved, renamed, or deleted upstream
   - Look for conflicts with fork-specific features

3. **Create a backup branch**:
   ```bash
   git checkout -b backup/pre-merge-$(date +%Y%m%d)
   git push origin backup/pre-merge-$(date +%Y%m%d)
   ```

### During Merge

1. **Fetch upstream changes**:

   ```bash
   git fetch upstream
   git merge upstream/main
   ```

2. **Resolve conflicts with preservation priority**:
   - For fork-specific files: **always keep the fork version**
   - For shared files: **manually merge, preserving fork features**
   - For deleted files: **restore if they contain fork features**
   - For this document: **keep every marker-delimited block from the fork side**

3. **Check for silent deletions and integration integrity**:

   ```bash
   # Run automated fork preservation check
   pnpm run check:fork
   ```

   The automated script verifies all protected directories, standalone files, and
   critical integration points in shared files (`action.ts`, `page.tsx`, `context.ts`,
   `schema.ts`, `auth.ts`, `vite.config.ts`).

4. **Verify protected features**:
   - Check that all navigation routes still exist
   - Verify UI components are present and functional
   - Confirm backend endpoints respond correctly
   - Run tests to catch regressions

### After Merge

1. **Update documentation**:
   - Add entry to `CHANGELOG.md` under `# Next` section
   - Update `session.md` with merge details and decisions
   - Note any upstream changes that were accepted or rejected

2. **Run full test suite**:

   ```bash
   pnpm run typecheck
   pnpm run lint
   pnpm run test
   pnpm run test:component
   pnpm run test:integration
   ```

3. **Manual verification**:
   - Test update checker functionality
   - Verify all navigation tabs are accessible
   - Check that fork-specific endpoints work
   - Confirm UI components render correctly

4. **Document preserved features in changelog**:
   ```markdown
   ## Changes

   - Synchronized with upstream Headscale main branch (commit XXXXXX),
     incorporating latest upstream improvements while preserving all local features
   - Accepted upstream infrastructure updates: [list]
   - Accepted upstream component improvements: [list]
   - Preserved all local features: [list]
   - Maintained backward compatibility with existing local configuration and
     deployment patterns
   ```

## Code-Level Protection

### Document Markers

`docs/MERGE-PRESERVATION.md` is the source of truth for fork-owned state. Its
document markers protect the whole file, and each feature marker protects one
feature block. `pnpm run check:fork` verifies the markers, their order, and the
required path or token inside every block. A merge that removes a block fails
the check before it can be committed or built in CI.

### Inline Comments for Critical Features

Add comments to critical fork-specific code that might be vulnerable during merges:

```typescript
/**
 * FORK-SPECIFIC FEATURE: User avatar display
 *
 * This component displays the configured `user.avatar` image in the header's
 * user menu button. It is documented in:
 * - docs/SPECIFICATION.md (avatar feature spec)
 * - CHANGELOG.md v1.0.8 (avatar feature announcement)
 * - tests/component/user-avatar.test.tsx (4 tests validating behavior)
 *
 * If this is removed during upstream merge, the user menu will lose
 * the avatar display, breaking the documented functionality.
 */
```

### Directory Isolation

Isolate fork-specific features in dedicated directories with their own README files:

```
app/update-check/
├── README.md          # "DO NOT REMOVE" documentation
├── index.ts
├── types.ts
├── git-api.ts
├── useUpdateCheck.ts
├── UpdateCheckProvider.tsx
└── UpdateCheckModal.tsx
```

### CI and Pre-Commit Checks

Automated checks verify critical fork features, shared file integration points, and the preservation document's marker contract before every commit and in CI:

```bash
# Run automated fork preservation check
pnpm run check:fork
# or directly:
bash scripts/check-fork-features.sh
```

In `.github/workflows/build.yaml`:

```yaml
- name: Check fork features
  run: bash scripts/check-fork-features.sh
```

In `lefthook.yml` (pre-commit hook):

```yaml
pre-commit:
  commands:
    check_fork:
      run: bash scripts/check-fork-features.sh
```

And in Vitest unit test suite (`pnpm test:unit`):
`tests/unit/auth/merge-preservation.test.ts` asserts that all standalone fork files and integration points in `action.ts`, `page.tsx`, `context.ts`, `schema.ts`, and `auth.ts` are intact.

## Historical Merge Record

### 1.0.17 (November 2, 2026)

- **Upstream commit:** 6dd699e / 34059a3
- **Incident:** During upstream 1.0.17 merge, `app/routes/auth/login/action.ts` and `app/routes/auth/login/page.tsx` were replaced with upstream versions, dropping username/password authentication logic and login UI toggle.
- **Resolution:** Restored password authentication in `action.ts` and login UI in `page.tsx`. Added `scripts/check-fork-features.sh` (`pnpm run check:fork`), automated pre-commit hook in `lefthook.yml`, CI verification step in `.github/workflows/build.yaml`, and Vitest unit test `tests/unit/auth/merge-preservation.test.ts` to ensure the feature cannot be removed in future merges.
- **Status:** ✅ All features restored and protected with multi-layer guards

### v1.0.10 (October 19, 2026)

- **Upstream commit:** b19c638
- **Accepted:** GitHub Actions workflows, Dockerfile, build configurations,
  component improvements (action-dialog, avatar, callout, field, filter-dropdown,
  list, logo-mark, page-header, section, table), agent integration tests
- **Preserved:** CODE_GRAPH.md, navigation tabs, local UI components, design system
- **Status:** ✅ All features preserved

### v0.8.14 (October 1, 2026)

- **Upstream commit:** 1976754
- **Accepted:** Vitest test infrastructure updates, removed sequential suite API fix
- **Preserved:** All existing fork features
- **Status:** ✅ All features preserved

### v0.8.13 (September 30, 2026)

- **Upstream commit:** cde64cd
- **Accepted:** Various upstream improvements
- **Preserved:** OIDC enhancements, update checker, all fork features
- **Status:** ✅ All features preserved

## Recovery Procedures

### If a Fork Feature is Accidentally Removed

1. **Identify the last known good commit**:

   ```bash
   git log --all --oneline --graph -- app/update-check/
   ```

2. **Restore the feature**:

   ```bash
   git checkout <last-good-commit> -- app/update-check/
   git add app/update-check/
   git commit -m "restore: Recover accidentally removed update-check feature"
   ```

3. **Verify restoration**:
   - Run tests
   - Check functionality manually
   - Update documentation

4. **Document the incident**:
   - Add entry to `session.md`
   - Update `CHANGELOG.md` if released
   - Review merge process to prevent recurrence

### If Documentation is Lost

Critical documentation can be recovered from:

- Previous commits in git history
- Backup branches created before merges
- GitHub releases (for released versions)

## Best Practices

1. **Never fast-forward merge from upstream** — always create a merge commit
   to preserve the full history.

2. **Review every file change** — don't blindly accept upstream deletions.

3. **Test immediately after merge** — catch issues before they compound.

4. **Document everything** — update `CHANGELOG.md` and `session.md` after
   every merge.

5. **Use backup branches** — create safety branches before risky merges.

6. **Keep this document updated** — add new protected features as they're created.

7. **Run CI checks** — verify fork features exist before considering a merge complete.

## Checklist for Upstream Merges

- [ ] Document current state in `session.md`
- [ ] Create backup branch
- [ ] Fetch and review upstream changes
- [ ] Perform merge with conflict resolution
- [ ] Run `pnpm run check:fork` to verify all fork features, integrations, and marker blocks exist
- [ ] Verify `app/update-check/` exists
- [ ] Verify `app/components/qr-scanner/` exists
- [ ] Verify `app/server/auth/local-admin.ts` and `bcrypt-utils.ts` exist
- [ ] Verify `cmd/headplane-hash-password.ts` and CLI tools exist
- [ ] Verify `app/routes/auth/login/action.ts` and `page.tsx` have password login
- [ ] Verify custom Groups/Notes, machine group inheritance, and group filters on Machines and Unlinked Headscale Users
- [ ] Verify `CODE_GRAPH.md` and `SCHEMA.md` exist
- [ ] Verify all navigation routes work (including `/admin/admin/users`)
- [ ] Run `pnpm run typecheck`
- [ ] Run `pnpm run lint`
- [ ] Run `pnpm run test`
- [ ] Run `pnpm run test:component`
- [ ] Run `pnpm run test:integration`
- [ ] Manual testing of fork-specific features (password login, update check, QR scan)
- [ ] Update `CHANGELOG.md` with preserved features list
- [ ] Update `session.md` with merge details
- [ ] Commit and push changes

## Questions or Issues

If you encounter problems during an upstream merge:

1. Check this document for guidance
2. Review `session.md` for recent merge history
3. Consult `CHANGELOG.md` for previous merge patterns
4. Check `app/update-check/README.md` for the canonical preservation example
5. Use `git log` to review the history of affected files

## Maintenance

This document should be reviewed and updated:

- After every upstream merge
- When adding new fork-specific features
- When changing the merge preservation strategy
- At least once per release cycle

When adding a new fork feature, add its marker block here and to the guard's
feature list in `scripts/check-fork-features.sh` and
`tests/unit/auth/merge-preservation.test.ts`.

---

**Last Updated:** December 19, 2026

<!-- HEADPLANE-FORK-DOC:END -->
