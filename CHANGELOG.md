# Next

## Changes

- The **Access Control** page now keeps a **History** of saved policy versions in Headplane's SQLite database, with an optional note on each save. The History tab lists versions, compares any version with the current policy, and restores a previous version (recorded as a new history entry).
- The **Access Control** page has a **Cleanup** tab that reports machines using undeclared tags, tags with no owner, unused groups, and machines with no expiry, with links to the machine pages and the Tags & Groups editor.
- Optional outbound notifications (`notifications` in `config.yaml`) send a message when a pending registration or route appears and, with `reminders: true`, when nodes are expiring soon or need a Tailscale update. Messages go to a generic JSON webhook, ntfy, or Discord webhook; each item is sent once and tracked in `notification_state`.
- An optional read-only public status page (`status_page` in `config.yaml`) is served at `/status/<token>` with aggregate tailnet health: node and online counts, expired and expiring-soon counts, Headscale version and health, and DERP region/relay counts. It never shows device names, addresses, or keys.
- The **Machines** bulk selection now has **Approve** (unapproved machines) and **Approve routes** (all advertised subnet and exit routes) actions alongside expire, delete, and tags.
- The **Machines** page now flags machines that need attention — a needed Tailscale update, an expiring key, an unapproved device, or a Headscale health check problem — with badges, an **Attention** filter, and a summary card that counts each. A **Software overview** lists machines per Tailscale version and operating system and how many are behind the latest version.
- The **Machines** page can export the current machine list as CSV or JSON, including the owner, addresses, OS, version, tags, routes, custom groups, note, and last seen.
- Each machine page has a **Copy diagnostics** button that copies a summary of the version, OS, expiry, routes, problems, and endpoints to the clipboard, without keys.
- Profile settings (username, display name, avatar, and theme) are now saved in Headplane's database instead of `config.yaml`, so they can be changed when the config file is read-only. On startup Headplane reads the saved values and falls back to the config file for any value that has not been saved.
- The Profile Settings page now shows **User Information**, **Settings**, and **Change Password** in a single row of three equal columns that fills the page width, with **User Information** sized to its content.
- Opening `/` now redirects to Headplane instead of showing a blank 404 page (closes [#738](https://github.com/tale/headplane/issues/738)).
- Auth keys can be created with **Never expires**, which sets the expiry to 1,000 years (closes [#630](https://github.com/tale/headplane/issues/630)).
- Everyone who can create auth keys now sees the **Settings** tab, and viewers and auditors can get there from **Add machine** (closes [#734](https://github.com/tale/headplane/issues/734)).
- Synchronized with upstream Headplane main branch (commit `6cc25bb`), incorporating the `/` redirect, **Never expires** auth keys, the **Settings** tab visibility for auth key creators, the machines search fix, the agent reconnect fix, and the join-key redaction while preserving all fork-specific features.
- The **Machines** page's Tag filter has a **(no tag)** option that lists the machines without a tag (closes [#739](https://github.com/tale/headplane/issues/739)).
- Synchronized with upstream Headplane main branch (commit `5ae9e1b`), incorporating the **(no tag)** machine filter and DNS record identity fixes while preserving all fork-specific features.
- The **Unlinked Headscale Users** table now has an **Edit** menu in place of **Rename**. It edits a Headscale user's **Username**, **Display Name**, **Email**, and custom **Groups** in one dialog. Display name and email are stored in Headplane because Headscale has no API to update them after creation; clearing either field falls back to Headscale's value.
- Machines and Headscale users can now be classified with custom **Groups** and given an editable **Note** on the **Machines** and **Users** pages. Groups and notes are stored in Headplane's own database, so they survive reloads and restarts and apply to linked and unlinked Headscale users alike. They don't change ACL policy, tags, or tailnet access; the ACL group editor is now labelled **Edit ACL groups** to tell the two apart.
- A machine with no custom groups of its own now inherits the custom groups of its owning Headscale user, and keeps them in sync until the machine is given its own groups. The **Machines** and **Unlinked Headscale Users** tables can also be filtered by custom group.
- The **Machines** table now shows **Display Name** (the machine owner's display name) before **Name** (the machine's given name), and both the **Machines** and **Unlinked Headscale Users** tables can be sorted by every column, including multi-value **Groups**.
- Buttons, dialogs, form submissions, and navigation tabs/menu actions now show a spinner and disable while the request or page change is in progress.
- Editing a Headscale user from the Users page now updates the owner display name and username shown on that user's machines, and the Machines table shows the owner username under **Display Name**.

## Fixes

- Machine versions no longer show **Unknown** on Headscale servers that trim peer hostinfo. Headplane reads each node's version and OS from the Headscale v0 node API when available and falls back to the agent's hostinfo on older servers.
- The Profile Settings page now loads and saves settings instead of showing "Failed to connect to server".
- The agent page no longer shows a giant grey circle where the status dot belongs. The dot had lost its size and stretched across the row, pushing the status text off the page. The machine detail page's status dot is small again too.
- When the agent cannot join the tailnet, the agent page now says why instead of only "Agent process closed unexpectedly". A policy that doesn't list the agent's tag in `tagOwners` is reported before the agent starts, since Headscale refuses its pre-auth key.
- The agent no longer fails to start with `Failed to connect to TS control server: 400 Bad Request`. Its startup check asked `/key` with capability version 116 (Tailscale v1.84), which Headscale refuses once its minimum supported client version is higher; the check now asks with the capability version the agent itself uses.
- Searching the machines list no longer lags or drops letters while typing. Every keystroke used to reload the list from Headscale, which was slowest on large tailnets, and added a step to the browser's history (closes [#692](https://github.com/tale/headplane/issues/692)).
- The machines pages no longer send the auth key a machine joined with to the browser. Previously anyone who could view machines could read it, in full on Headscale 0.27 and for keys created before 0.28.
- The agent reconnects after Headscale restarts when `headscale.url` is a plain `http://` address with a hostname, such as `http://headscale:8080`. Previously it kept retrying on port 443 until Headplane restarted, while machine details went stale and the agent page still showed it as healthy. A sync without a connection to Headscale now counts as failed (closes [#661](https://github.com/tale/headplane/issues/661)).
- Removing a DNS record no longer removes every other record with the same name and type. A domain can also have several records of the same type with different addresses (closes [#660](https://github.com/tale/headplane/issues/660)).

# 1.0.21 (December 17, 2026)

## Fixes

- Fixed the sign-in page returning a server error when JWT authentication is not configured. The production request context now includes the optional JWT-auth context.
- Bulk actions on the Machines page work again: deleting, expiring and tagging selected machines no longer fails with a 400 error.

## Changes

- Users on the Users page can now be selected to delete them in bulk, or to disable and re-enable them in Headscale. Disabling a user blocks sign-in and node registration and expires every machine the user owns.
- Synchronized with upstream Headplane main branch (commit `b02f234`), incorporating the agent peer/private-CA fix, the node-owner and key-tag permission fixes, server-side auth key expiry, the live-events 401 fix, read-only DNS config editing, and the Quadlet restart fix while preserving all fork-specific features.

## Fixes

- Dialogs open in a card again instead of spilling their title, fields and
  buttons over the page. This affected every dialog built on the shared action
  dialog, including creating and deleting users and keys, plus the ACL rule
  editor and the machine routes dialog.

# 1.0.19 (December 8, 2026)

## Changes

- Synchronized with upstream Headplane main branch (commit `bb83f07`), incorporating signed JWT identity-aware proxy authentication and upstream fixes while preserving all fork-specific features.

# 1.0.17-4 (November 23, 2026)

## Changes

- Synchronized with upstream Headplane main branch (commit `4d97ffd`), incorporating `oidc.manage_url`, HuJSON formatting and validation in the Access Control file editor, grants and auto approvers in the Rules editor, and the Go 1.27.3 and `ip-address` security updates while preserving all fork-specific features.
- The merge-preservation guide now uses machine-checkable fork markers, and the existing fork check fails when a protected feature block or its required files are removed during an upstream merge.

---

# 1.0.17 (November 1, 2026)

## Upgrading

- DNS records are only read from and written to the file in Headscale's `dns.extra_records_path`. Records listed inline under `dns.extra_records` show as read-only, so move them into the file to keep editing them.
- The `proc` and `kubernetes` integrations now restart Headscale instead of reloading it, so Headscale needs a supervisor that brings it back: systemd with `Restart=always`, which Headscale's own unit and the NixOS module already set, or the kubelet.
- Enabling more than one integration now turns them all off, with an error in the log. Keep one.
- After signing in with single sign-on, only owners, admins and IT admins can pick which Headscale user their account links to. Everyone else links automatically or is linked from the **Users** page.
- Builds no longer read `__INTERNAL_PREFIX`. If a build used it to serve Headplane somewhere other than `/admin`, set `server.base_path` to that path instead.
- Headplane's single sign-on now applies Headscale's `oidc.allowed_domains`, `oidc.allowed_groups` and `oidc.allowed_users` whenever Headplane can read Headscale's config. Check that everyone who signs in to Headplane passes them. With `allowed_groups`, add `groups` to Headplane's `oidc.scope` if the provider only sends that claim when asked, or nobody but the owner gets in.
- Auditors and viewers can no longer change the tags, routes, key expiry or owner of their own machines. Give anyone who needs to a role that manages machines, such as IT admin.
- With `oidc.disable_api_key_login`, API keys are refused while single sign-on works. Anyone who still signs in with an API key needs an SSO account instead.

## Changes

- Synchronized with upstream Headplane main branch (November 1, 2026), incorporating latest upstream improvements while preserving all fork-specific features
- Headplane can be served under a path other than `/admin` by setting `server.base_path`, without building it from source.
- Headplane has a new color palette built from its logo: warm greys, black primary buttons, and a muted blue that marks links, focus, and the current page.
- Dialogs can now be closed by clicking outside them, except the ones that confirm a destructive action.
- The navigation bar is slimmer, and on small screens the pages now live in a menu instead of a second row of tabs.
- The machines list is easier to scan: each machine shows its status next to its name, its tags and badges on one line.
- Settings has a sidebar for **Auth keys**, **Sign-in restrictions**, and **Agent**.
- Preserved all fork-specific features: update checker, QR scanner, local routes/topology/DERP/instances/audit/admin pages, and documentation.

## Fixes

- Restored Local Administrator username/password authentication on the login page after upstream merge regression, and established automated merge-preservation checks (CLI script, pre-commit hook, CI step, and unit test).
- Fixed several broken actions when sitting behind a reverse proxy that terminates TLS.
- Fixed the **Add nameserver** dialog state when closing and reopening.
- Single sign-on no longer fails with "Unexpected Server Error" when `server.base_url` is missing.
- Browser SSH works with SSH rules that use the `check` action on Headscale 0.29.
- Resolved URLs dynamically via router base path instead of undefined build-time global `__PREFIX__`, fixing update checks, admin technical information display, and administrative password change sign-out redirections.

# v1.0.13 (October 26, 2026)

## Changes

- The Administration page now lets the local administrator view and update the
  configured Headscale API key (`headscale.api_key`) directly from `/admin`,
  eliminating the need to edit the config file or use the CLI. The field is
  masked by default with a show/hide toggle, and saving writes the key to
  the config file atomically with a backup. When `headscale.api_key_path` is
  in use, the field is disabled with a notice explaining the key is managed
  externally.
- Beautified the UI/UX across all pages by replacing hardcoded Tailwind color
  classes with the design system's semantic tokens (canvas, surface, raised,
  subtle, hover, line, fg, muted, faint, accent, ok, warn, bad, danger). This
  makes the interface more consistent, theme-aware, and maintainable.
- The header is now sticky with a backdrop blur, and the active navigation tab
  uses a subtle pill background instead of an underline indicator.
- The footer now uses a backdrop blur and a cleaner version/URL display.
- Buttons, dialogs, links, empty states, loading spinners, and error states now
  consistently use the design system tokens for colors, borders, and shadows.
- Toasts now show a type-specific icon (info, success, or error) with matching
  accent colors.
- The login page, machines, DERP, routes, settings, topology, audit, instances,
  users, and admin pages all use the design system tokens for consistent
  theming across light and dark modes.

## Fixes

- Fixed the Audit Log page crashing with `ReferenceError: props is not defined`.
  The shared `Select` component referenced `props` without it being a function
  parameter; it now properly accepts and uses the `aria-label` prop.
- Fixed the Administration page crashing with
  `TypeError: Cannot destructure property 'box' of 'u[e]' as it is undefined`.
  The page passed an unsupported `variant="default"` to the `Notice` component;
  it now uses the supported `"info"` variant, and the `Callout` component falls
  back to a neutral style for any unknown variant instead of crashing.
- Fixed the login page crashing with a 500 error by restoring the missing
  `Card.Title` and `Card.Text` subcomponents on the shared `Card` component.
- Fixed the Machines page (and other pages using destructive dialogs) crashing
  with "Element type is invalid ... but got: object" (React error #130). The
  `ActionDialog` component was rendering the `AlertDialog` namespace object as a
  component; it now uses the `Dialog` wrapper, which already wraps the
  underlying alert-dialog root and accepts the same props.

# 1.0.10 (October 19, 2026)

## Changes

- Synchronized with upstream Headscale main branch (commit b19c638), incorporating latest upstream improvements while preserving all local features
- Accepted upstream infrastructure updates: GitHub Actions workflows, Dockerfile, build configurations
- Accepted upstream component improvements: action-dialog, avatar, callout, field, filter-dropdown, list, logo-mark, page-header, section, table
- Accepted upstream agent integration tests and fault tolerance improvements
- Preserved all local features: CODE_GRAPH.md documentation, navigation tabs (/routes, /topology, /derp, /instances, /audit, /admin), local UI components (empty-state, error-banner, loading-spinner, qr-scanner, table-list), and local design system
- Maintained backward compatibility with existing local configuration and deployment patterns

# 1.0.8 (October 12, 2026)

## Fixes

- Fixed the login page's password visibility toggle (Show/Hide button) not
  changing the password input type between masked and visible text.
- Fixed the login page's API Key and Password tabs ignoring clicks made while
  the server-rendered page was still hydrating.
- Fixed E2E setup to reuse its Docker-created Headscale API key and state rather
  than starting a second Headscale container through Testcontainers.
- Improved accessibility across the dashboard by naming icon-only menus and
  select controls, and by increasing shared link and footer text contrast to
  meet WCAG AA requirements.
- Fixed the Playwright authenticated-page fixture timing out on the password
  login form by selecting the API Key tab before entering its generated key.
- Fixed GitHub Actions E2E tests timing out before setup by waiting for Vite to
  listen instead of waiting for Headscale-dependent application health.
- Fixed QR scanner startup leaving the camera frame blank and closing it before
  startup completed crashing the page with a scanner-stop error.
- Fixed QR registration requests bypassing Headplane's configured URL prefix
  and showing empty errors when registration is rejected.
- Fixed QR registration submitting the selected owner's internal ID instead of
  the Headscale username required by the registration API.
- Fixed QR registration displaying a full Headplane document as an error by
  submitting through React Router's action transport.
- The local administrator profile cards now use the full available page width,
  configured avatars render correctly even when cached during hydration, and
  audit-entry details now open from an Action-column dialog instead of expanding
  every row.
- Fixed the Administration API-key page so its secured server-side key operations
  compile and can be used again.
- Fixed Docker builds failing when the removed legacy `/admin/users` route was
  still registered without a route module.
- Restored the local administrator profile at `/admin/admin/users`, including
  atomic backed-up configuration updates and password-session invalidation after
  username or password changes.
- Local password-authenticated administrators can now configure an optional
  `user.avatar` image for the user menu. The standard user icon remains in use
  when it is unset or cannot be loaded.
- Fixed administration cards being constrained to narrow widths. Password and
  API-key cards now use the full available content width while retaining their
  responsive layout and internal padding.
- Fixed password-authenticated route approvals and disables returning an error after Headscale accepted the change because audit logging did not support password sessions.
- Fixed the admin users Create and Edit dialogs crashing when opened. The role
  selector now uses the shared Select component correctly and only offers the
  `user` and `admin` roles accepted by the Headscale API.
- Fixed password-authenticated dashboard sessions being immediately logged out
  after login. Headplane now uses its configured server-side Headscale API key
  for dashboard API requests instead of incorrectly presenting the password
  session token as an API key.

# 0.8.18-arsydoni4326-alt (October 4, 2026)

## Changes

- Version synchronization release

# 0.8.14-arsydoni4326-alt (October 2, 2026)

## Changes

- Synchronized with upstream Headscale main branch, incorporating latest improvements
- Updated Vitest test infrastructure to support latest API changes
- Merged upstream fix for removed Vitest sequential suite API

# 0.8.12-arsydoni4326-alt (October 1, 2026)

## Fixes

- Fixed logout and invalid-session cleanup leaving an empty session cookie in
  browsers. Headplane now explicitly sends `Max-Age=0` when deleting the
  cookie, preventing repeated `Session cookie is empty` errors.

# 0.8.11-arsydoni4326-alt (September 30, 2026)

## Changes

- Routes page refactored from list to full-featured data table
  - Added sortable columns (Status, Route, Type, Machine)
  - Added real-time search/filtering across all fields
  - Added pagination (10 routes per page)
  - Replaced status circles with color-coded text labels (Approved/Pending)
  - Reduced row height for more compact display
  - Full responsive design with dark mode support

# 0.8.10-arsydoni4326-alt (September 30, 2026)

## Changes

- Synchronized with upstream Headscale main branch, incorporating latest improvements and fixes
- Updated dependencies: React Router 8.4.0, React 19.3.0, and various development tooling updates
- Added OIDC JWKS endpoint configuration support for enhanced SSO flexibility
- Improved clipboard copy functionality with fallback for HTTP contexts
- Updated Go and npm dependencies for security and compatibility
- Enhanced build tooling and native build documentation

## Technical Notes

This release merges upstream changes while preserving all local features including:

- Phase 11 advanced features (plugin system, multi-instance dashboard)
- Comprehensive testing infrastructure (Playwright, accessibility, Lighthouse)
- Enhanced routes management and DNS improvements

# v0.8.8-arsydoni4326-alt (September 30, 2026)

## Phase 11: Advanced Features and Integrations

### Plugin System

- Added plugin API for third-party UI extensions
- Plugin discovery and loading from configuration
- TypeScript interfaces for plugin development
- Example plugin demonstrating routes, widgets, and navigation
- Documentation in `docs/development/plugins.md`

### Multi-Instance Dashboard

- Support for managing multiple Headscale instances from single UI
- Instance configuration with encrypted credential storage
- Instance switcher in navigation
- Documentation in `app/routes/instances/README.md`

### Routes Management

- New routes management page with approve/delete functionality
- Subnet routes management UI
- Integration with Headscale routes API

### DNS Improvements

- CNAME record support in DNS management
- Improved DNS record validation
- Enhanced DNS record UI

### Testing

- Added plugin system tests (unit + component)
- Added instance management tests
- Added DNS record validation tests
- Improved accessibility tests

### Documentation

- Added plugin development guide
- Updated architecture documentation
- Added multi-instance setup guide

# 0.8.9-arsydoni4326-alt (September 30, 2026)

# 0.8.7-arsydoni4326-alt (September 29, 2026)

## Changes

- Standardized empty state components across auth-keys and topology routes for consistency.

# 0.8.5-arsydoni4326-alt (September 28, 2026)

## Changes

- Added comprehensive component tests for UI elements (button, chip, status-circle, switch, table-list, tabs, token-list) using Testing Library and vitest, improving test coverage and reliability.
- Removed the update-check feature as it is no longer needed.

# 0.8.3-arsydoni4326-alt (September 29, 2026)

## Fixes

- Fixed the integration test suite (`pnpm run test:integration`) that failed in
  CI after the audit-log feature added a required audit context to machine
  actions. Node registration tests now provide the audit context and a valid
  principal, and the Vite test config no longer relies on `__dirname`.

# 0.8.2-arsydoni4326-alt (September 28, 2026)

## Changes

- The `/topology` network graph got a visual refresh: nodes now use gradient
  fills with soft colored shadows and a hover glow, subnet edges flow along
  smooth animated curves, group labels sit in subtle pills, and the chart
  container, tooltip, and zoom controls were restyled to match the modern
  dashboard look.

# 0.8.1-arsydoni4326-alt (September 28, 2026)

## Changes

- **Phase 5: Testing, Performance, and CI/CD**:
  - Added a Playwright end-to-end test suite (`tests/e2e/`) covering the
    critical flows: login, machine management, ACL editing, and DNS settings.
    Tests run against a real Headscale container (testcontainers) and the dev
    server, wired into CI.
  - Added axe-core accessibility tests (`tests/e2e/a11y.spec.ts`) that fail on
    critical/serious violations across the main routes, wired into CI.
  - Added Lighthouse CI (`lighthouserc.cjs`) with performance budgets for the
    login page, wired into CI.
  - Added a bundle-size analysis script (`scripts/analyze-bundle.mjs`) that
    gates on per-chunk and total JS budgets in CI.
  - The WASM SSH payload was already lazy-loaded (fetched only when the SSH page
    is opened); verified and documented.

# 0.8.0-arsydoni4326-alt (September 28, 2026)

## Changes

- **Phase 4: Feature Expansion** — machine search/filters & bulk operations,
  audit log, DERP status page, ACL/config export-import, network topology
  visualization, and version compatibility tracking:
  - Machines: added OS and expiry filters (URL-persisted) and multi-select
    bulk actions (expire, delete, tag) with confirmation dialogs.
  - Audit log: a new `/audit` page records who changed what (machines, ACL,
    DNS, auth keys, users) with action/actor filters and pagination.
  - DERP status: a new `/derp` page shows DERP regions, nodes, ports, and IPs
    from the new `GET /api/v1/derp` endpoint, with graceful degradation on
    older servers.
  - Export/import: the ACL policy can be exported as HuJSON and imported from
    a file; the Headscale configuration can be exported as YAML or a JSON
    bundle and imported from `/settings/export`.
  - Topology: a new `/topology` page renders the tailnet as an interactive SVG
    graph grouped by owner, with subnet routers, exit-node highlighting,
    pan/zoom, and click-through to machine details.
  - Version compatibility: the settings page shows the connected Headscale
    version and lists features unavailable on it; feature pages show
    compatibility notices instead of failing.

# 0.7.9-arsydoni4326-alt (September 27, 2026)

- Docker builds now embed the build time (`HEADPLANE_BUILD_TIME` / `BUILD_DATE`
  build arg) alongside the version and commit hash. The `/admin/api/info`
  endpoint now reports `headplane_commit` and `headplane_build_time`.

# 0.7.6-arsydoni4326-alt (September 25, 2026)

- Headscale update checks are now proxied through Headplane's backend at
  `/admin/api/update-check` instead of the browser calling Headscale directly.
  This keeps the internal Headscale URL private and avoids CORS issues.

## Changes

- Added a backend proxy route `/admin/api/update-check` that forwards all query
  parameters to Headscale's `/api/v1/update-check` endpoint.
- The update-check UI now calls the Headplane backend instead of the Headscale
  server directly; the browser no longer needs to know the Headscale URL.

---

# 0.7.8-arsydoni4326-alt (September 26, 2026)

## Changes

- Phase 3: UI/UX polish — visual documentation, accessibility, interaction
  feedback, and responsive refinements.
- Added `role="img"` to status circle SVG for better screen reader support.
- Increased table-list item padding for improved touch targets and visual
  breathing room.
- Simplified add button icon sizing in token list editor.
- Added `active:scale-[0.98]` press-state feedback on buttons.
- Added entrance animation (opacity + scale) to dialog panels.
- Added transition-opacity to mobile navigation tabs.

# 0.7.7-arsydoni4326-alt (September 26, 2026)

## Changes

- Added sessionStorage caching (15-min TTL) for update-check results so the
  modal does not re-fetch on every page load; manual checks bypass the cache.
- Added "Dismiss for this session" and "Remind me later (24h)" buttons to the
  update modal, using sessionStorage.
- Added release notes link when a tag-based update is detected (from the
  server's release version comparison).
- Added `releaseUrl` field to the update-check result type for direct release
  notes navigation.

# 0.7.5-arsydoni4326-alt (September 25, 2026)

- Added an indestructible "Check for Updates" feature in a self-contained
  `app/update-check/` domain. The UI checks for updates on every page load
  (and on demand via the user menu) for both Headplane and Headscale,
  comparing the Docker build commit hash against the remote `main` branch.
  The domain is isolated to survive upstream merges.

## Changes

- Added `__COMMIT_HASH__` global build define (from `APP_COMMIT` / `HEADPLANE_COMMIT`)
- Headplane now calls the Headscale server's `/api/v1/update-check` endpoint
  for Headscale version checks instead of GitHub API directly from the browser
- Updated docs: `ROADMAP.md` (In Progress) and `SPECIFICATION.md` (FR-10)

---

# 0.7.4-arsydoni4326-alt (September 25, 2026)

- Added `APP_VERSION`, `APP_COMMIT`, and `BUILD_DATE` build arguments to the
  Dockerfile for embedding version information in the built image.

## Changes

## Fixes

---

# 0.7.3-arsydoni4326-alt (September 25, 2026)

- Added project-guidelines documentation: a system-level Architecture
  overview, a Specification with functional and non-functional requirements
  and acceptance criteria, and a Roadmap. All three are linked from the docs
  site sidebar under Development, alongside the existing server-side
  architecture patterns page.

## Changes

- The Docker image now embeds the app version, commit, and build date via
  `APP_VERSION`, `APP_COMMIT`, and `BUILD_DATE` build arguments, and a new
  GitHub Actions workflow builds and pushes multi-arch (amd64/arm64) images
  to GHCR on every push to `main`.

## Fixes

---

Going forward, Headplane only works with DNS records defined in `dns.extra_records_path` in your Headscale configuration.
If you have any records defined inline under `dns.extra_records`, they will be read-only in Headplane.

## Changes

- Opening `/` now redirects to Headplane instead of showing a blank 404 page (closes [#738](https://github.com/tale/headplane/issues/738)).
- Auth keys can be created with **Never expires**, which sets the expiry to 1,000 years (closes [#630](https://github.com/tale/headplane/issues/630)).
- The **Machines** page's Tag filter has a **(no tag)** option that lists the machines without a tag (closes [#739](https://github.com/tale/headplane/issues/739)).
- Headplane can be served under a path other than `/admin` by setting `server.base_path`, without building it from source (closes [#637](https://github.com/tale/headplane/issues/637)).
- Headplane has a new color palette built from its logo: warm greys, black primary buttons, and a muted blue that marks links, focus, and the current page. Dark mode now separates the page, menus, and dialogs by shade so overlays stand out, and secondary text is easier to read in both themes (via [#651](https://github.com/tale/headplane/issues/651)).
- Dialogs can now be closed by clicking outside them, except the ones that confirm a destructive action like removing a machine.
- The navigation bar is slimmer, and on small screens the pages now live in a menu instead of a second row of tabs.
- The navigation bar stays at the top while you scroll. With a mouse or trackpad, the page scrollbar is now a thin overlay that fades in while scrolling, so pages no longer shift sideways when they become long enough to scroll.
- The machines list is easier to scan: each machine shows its status next to its name, its tags and badges on one line, and both of its addresses. Badges only use color when something needs attention, like an expired key, a key expiring within a week, or routes waiting for approval. Click an address to copy it (via [#654](https://github.com/tale/headplane/issues/654)).
- With the Headplane agent enabled, the machines list marks clients running an older Tailscale release than the latest stable one. Headplane checks pkgs.tailscale.com for the latest version once a day in the background.
- The machine page uses the same layout as DNS and Settings, with its details split into Routing, Machine, Addresses, and Connectivity sections instead of boxed cards. Addresses, domains, and the node key copy when clicked.
- The Users page matches the new machines list: each user shows their avatar, email, and groups on one line, along with when their machines were last seen. **Add user** now sits in the page header, and users whose profile picture fails to load get an initial instead of a broken image.
- The DNS page is reorganized: the tailnet name, Magic DNS, and the local DNS override sit together under **General**, and each section has its heading and add button in a column beside its list. Split DNS nameservers now sit in the same list as global ones, marked with the domain they answer for, and nameservers can be reordered the same way as search domains.
- Settings has a sidebar for **Auth keys**, **Sign-in restrictions**, and **Agent** instead of a page of links, and `/settings` opens auth keys directly. Auth keys are listed in a table, newest first, with filters like the machines list. Sign-in restrictions and the agent status use the same layout as the DNS page.
- The agent page shows more of what the agent is doing: how many times in a row a sync has failed, how often it syncs, when its process started, its own machine and Tailscale version, and which machines were missing from the last sync and how old their details are.
- The sign-in page is redesigned: the form sits on one side and an animated tailnet on the other, with machines coming and going and passing packets between them. Single sign-on sits above the API key field, sign-in errors are shorter and appear under the field, and the signed-out and single sign-on error pages share the same layout.
- Accounts that sign in with single sign-on keep trying to link to a matching Headscale user (same subject or email) after sign-in, not only during it. With single sign-on set up on Headscale too, an account links by itself once its first device signs in.
- Only admins can pick which Headscale user their account links to, on a page shown once after signing in that they can skip. Previously anyone signing in for the first time could claim any unlinked Headscale user, and with it that user's machines and auth keys wherever their role allowed. Everyone else is linked automatically or by an admin from the Users page.
- People without dashboard access get a new home page that walks through installing Tailscale and connecting it to this network, and shows whether their account is linked yet. It updates live, so it notices as soon as their first device signs in.
- Error pages are redesigned. Inside the app, an error keeps the navigation bar and explains what went wrong in a sentence, with raw details tucked under **Details** and a **Try again** button where retrying can help. Errors that stop the app from loading, and unknown addresses, use the sign-in layout.
- The routes dialog and the lists in the tags, groups, auth key, and policy rule dialogs use the same rows as the DNS and Settings pages, with a **Remove** button on each entry instead of an X.
- Pre-auth keys are called auth keys everywhere in Headplane, matching Tailscale. **Generate Pre-auth Key** in the **Add machine** menu is now **Create auth key**.
- Browser SSH's username prompt, offline machine page, and error pages use the sign-in layout, with shorter error messages that link straight to the matching troubleshooting section.
- Open pages notice within a few seconds when Headscale goes down or comes back, and update on their own. The "Can't reach Headscale" banner and error pages clear without a reload.
- When the Headscale configuration is writable but no integration is set up to restart Headscale, the DNS and sign-in restrictions pages now say that changes only take effect once Headscale restarts.
- Added authentication from a signed assertion injected by an identity-aware proxy, via `server.jwt_auth`. Works with any proxy that signs a header, such as Google IAP, Cloudflare Access and Pomerium, by verifying the signature against the proxy's published keys, so identity does not depend on trusting the client address (closes [#606](https://github.com/tale/headplane/issues/606)).
- The **Rules** tab on the Access Control page can now edit grants and auto approvers. Grants set ports and protocols separately from the destination, can route traffic through tagged subnet routers or exit nodes with `via`, and keep app capabilities as written. Grants need Headscale 0.29 or newer. Auto approvers cover both subnet routes and exit nodes.
- The Access Control file editor now formats HuJSON, preserves comments while formatting, and shows syntax errors before an invalid policy can be saved.
- `oidc.manage_url` sets where the provider link on the **Users** page goes, for providers whose user management lives somewhere other than the issuer.
- Everyone who can create auth keys now sees the **Settings** tab, and viewers and auditors can get there from **Add machine** (closes [#734](https://github.com/tale/headplane/issues/734)).

## Fixes

- Searching the machines list no longer lags or drops letters while typing. Every keystroke used to reload the list from Headscale, which was slowest on large tailnets, and added a step to the browser's history (closes [#692](https://github.com/tale/headplane/issues/692)).
- The agent no longer crashes when Headscale sends it a machine without an address, such as one whose stored address is outside Headscale's current prefixes. It skips that machine and keeps syncing the rest (closes [#728](https://github.com/tale/headplane/issues/728)).
- The agent now trusts the same extra certificate authorities as Headplane, from `NODE_EXTRA_CA_CERTS` and `headscale.tls_cert_path`, so it can connect to a Headscale that uses a private CA. Public certificates stay trusted (closes [#706](https://github.com/tale/headplane/issues/706)).
- The agent reconnects after Headscale restarts when `headscale.url` is a plain `http://` address with a hostname, such as `http://headscale:8080`. Previously it kept retrying on port 443 until Headplane restarted, while machine details went stale and the agent page still showed it as healthy. A sync without a connection to Headscale now counts as failed (closes [#661](https://github.com/tale/headplane/issues/661)).
- A tab left open after its session expires no longer causes a server error each time it retries live updates. The stream now answers 401, and the next page load goes to the sign-in page.
- An auth key that was just expired no longer stays listed as active, with its **Expire** button, when the browser's clock is a little behind the server's. Headplane now decides whether a key has expired on the server.
- Headplane's agent and Browser SSH are now built with Go 1.27.3, which stops trusting a small set of intermediate certificates from a compromised certificate authority. The `ip-address` dependency is also updated to fix a denial of service from very long addresses.
- The Machines, Users and Auth keys pages and the Access Control tabs now fit on a phone screen. Wide tables and the tab row scroll on their own instead of stretching the whole page sideways.
- Search and replace in the Access Control file editor stays open while editing. Previously the search panel closed after the first replacement, after typing in the editor, or whenever the page refreshed its data in the background (closes [#698](https://github.com/tale/headplane/issues/698)).
- Saving from the Rules or Tags & Groups tabs no longer drops the comma from text like `,}` or `,]` inside a policy value.
- Live updates work again right after signing in. Previously the machines list and other pages only refreshed on their own after a full page reload.
- Changes to DNS settings and sign-in restrictions now actually apply with the `proc` and `kubernetes` integrations. Both sent `SIGHUP`, which only makes Headscale reload its ACL policy. They now stop Headscale with `SIGTERM` and wait for systemd or Kubernetes to restart it, so Headscale needs a supervisor that restarts it.
- Changes to Headscale's settings keep working after Podman Quadlet recreates its container (closes [#680](https://github.com/tale/headplane/issues/680)).
- If Headscale doesn't come back after a change, Headplane now shows an error instead of reporting success.
- Enabling two integrations at once is now caught at startup. Previously Headplane only refused when all three were on, and otherwise silently picked Docker.
- The cookie that tracked SSO state was not signed. It is now signed with `server.cookie_secret` and cleared once SSO succeeds (closes [#659](https://github.com/tale/headplane/issues/659)).
- Profile pictures from OIDC now correctly update on each sign-in. If the provider stops sending pictures, Headplane removes the picture instead of leaving a potentially broken image behind.
- A machine's page now requires permission to view machines, like the machines list. Previously anyone signed in could open it by its address.
- The auth keys page only shows people with self-service keys (like auditors and viewers) their own keys. Previously it sent every user's keys to anyone signed in, in full on Headscale 0.27, even when the page itself said they had no access. Self-service users also can no longer create tag-only keys or expire someone else's key by submitting the form directly.
- The machines pages no longer send the auth key a machine joined with to the browser. Previously anyone who could view machines could read it, in full on Headscale 0.27 and for keys created before 0.28.
- Syncing the agent now requires permission to view machines, like the agent page itself. Previously anyone signed in could trigger a sync.
- Enabling key expiry on a machine no longer signs it out on the spot. Its key now expires in 180 days, matching Tailscale. On Headscale 0.29, where machines added with an auth key start with key expiry off, this affected every machine the first time expiry was turned on.
- Signing in ignores spaces and line breaks pasted around an API key. A key with stray characters inside it is reported as invalid instead of "Couldn't reach Headscale."
- Errors on the machine page and in Settings no longer replace the whole app with an error message. The navigation bar and the Settings sidebar stay so you can move on.
- The agent page loads while Headscale is unreachable, showing the agent's sync status without the machine details.
- An unexpected error during a background agent sync no longer crashes Headplane.
- Fixed the error page crashing on errors that bundle several failures together.
- The logo in the navigation bar now follows the theme picked in Headplane instead of the system theme.
- Fields with an error keep their red border while focused instead of turning blue.
- Browser SSH no longer connects as a Headscale user that's already linked to someone else's account just because the email matches. An unlinked account now links the same way it does everywhere else first.
- The agent no longer creates a new auth key everytime it starts, which caused duplicate machines to be registered on Headscale 0.28.
  - The agent now reuses its existing key and will delete leftover machines on Headscale if it detects a duplicate.
  - Restart resiliency and crash recovery have been improved. There is now a 20 second heartbeat to catch an unresponsive agent.
  - Headplane now rejects an agent work directory it can't write to.
- If the agent's machine is deleted while Headplane is stopped, the agent registers again on the next start instead of waiting for a login that never comes.
- Creating or renaming a user to a name that's already taken now says so, instead of showing a database error from Headscale.
- Linking an account to a Headscale user that no longer exists now shows an error instead of saving a broken link.
- Changing the owner's role or transferring ownership to yourself now explains why it can't be done, instead of asking to try again.
- Removing the last global nameserver while local DNS is overridden, or turning the override on without a global nameserver, no longer saves a config Headscale refuses to start with. Headplane now explains what to change first.
- Removing or reordering a nameserver, search domain or DNS record that changed in another tab now says so, instead of restarting Headscale for nothing.
- Records in a writable `dns.extra_records_path` file can now be edited even when the Headscale configuration file is read-only.
- Turning off key expiry on Headscale 0.27 or 0.28 no longer signs the machine out. Headplane now explains that this needs Headscale 0.29 or newer.
- Acting on a machine that was deleted elsewhere now says the machine no longer exists.
- Auditors, viewers and members could change anything about their own machines by submitting the form directly, including tags, which can grant a machine more access in the policy. Now auditors and viewers can only rename, expire and remove their own machines, and members can't manage machines at all.
- A tagged machine no longer counts as belonging to the user who registered it. On Headscale 0.28, that user could still manage it, because Headscale keeps reporting them as its owner.
- Auditors and viewers can no longer add tags to the auth keys they create for themselves. The tags field is hidden for them, and tags need permission to create keys for anyone.
- `oidc.disable_api_key_login` now refuses API keys at sign-in, not only on the page. Previously it hid the field, but a submitted key still signed in. API keys still work while single sign-on is unavailable.
- Headplane's single sign-on now applies Headscale's sign-in restrictions, as the **Sign-in restrictions** page already said it did. Previously anyone the provider let in could get a Headplane account. The owner is always let through, so a restriction can't lock them out (via [#688](https://github.com/tale/headplane/pull/688)).
- The ACL page no longer shows an empty, editable policy when Headscale can't load it. With Headscale's default file-mode configuration it now shows the policy as read-only, and other errors are reported instead of offering to overwrite the policy.
- Browser SSH shows why a session couldn't open, such as SSH rules that don't allow the chosen user, instead of a spinner that never ends. A session that stalls while connecting now gives up after 30 seconds.
- Browser SSH works with SSH rules that use the `check` action on Headscale 0.29. The page links to the sign-in Headscale asks for, and the session opens once it's done (closes [#591](https://github.com/tale/headplane/issues/591)).
- Browser SSH no longer opens a second SSH session right after the first one connects.
- Browser SSH no longer says it isn't available when Headplane can't reach its own public address, as happens behind some reverse proxies. The page checks for its files when it loads them instead.
- Accounts created through single sign-on now record their first sign-in. Previously their last sign-in time stayed empty until they signed in again.
- The session cookie is now `HttpOnly`, so scripts running on the page can't read it. For API key sign-ins the cookie carries the API key itself (closes [#694](https://github.com/tale/headplane/issues/694)).
- Removing a DNS record no longer removes every other record with the same name and type. A domain can also have several records of the same type with different addresses (closes [#660](https://github.com/tale/headplane/issues/660)).

# 0.8.4 (December 26, 2026)

## Upgrading

- Auditors and viewers can no longer change tags, routes, key expiry or the owner of their own machines. Anyone who needs to should have a role that manages machines, such as IT admin.

## Fixes

- Fixed admins and IT admins being able to make themselves owner ([GHSA-j856-qcm2-p284](https://github.com/tale/headplane/security/advisories/GHSA-j856-qcm2-p284)).
- Fixed the auth keys page sending every user's keys to anyone signed in ([GHSA-5pp7-gqm9-w3w9](https://github.com/tale/headplane/security/advisories/GHSA-5pp7-gqm9-w3w9)).
- Fixed the machines page sending the auth keys that each machine joined the tailnet with ([GHSA-5pp7-gqm9-w3w9](https://github.com/tale/headplane/security/advisories/GHSA-5pp7-gqm9-w3w9)).
- Auditors and viewers can no longer create tagged auth keys or expire other people's keys ([GHSA-mxj8-76rx-3rw7](https://github.com/tale/headplane/security/advisories/GHSA-mxj8-76rx-3rw7)).
- Auditors and viewers can now only rename, expire and remove their own machines. Members can't manage machines at all ([GHSA-9gqw-6fr2-9c5q](https://github.com/tale/headplane/security/advisories/GHSA-9gqw-6fr2-9c5q)).
- Session cookies are now `HttpOnly` (closes [#694](https://github.com/tale/headplane/issues/694)).
- Fixed the agent not reconnecting after Headscale restarts when `headscale.url` uses plain `http://` (closes [#661](https://github.com/tale/headplane/issues/661)).
- Fixed removing a DNS record also removing others with the same name and type (closes [#660](https://github.com/tale/headplane/issues/660)).
- Fixed the Docker integration losing Headscale after Podman Quadlet recreates its container (closes [#680](https://github.com/tale/headplane/issues/680)).
- Fixed server errors from tabs left open after their session expires.
- Fixed the last sign-in time staying empty after a first SSO sign-in.

---

# 0.8.3 (December 12, 2026)

## Fixes

- The agent no longer crashes when Headscale sends it a machine without an address, such as one whose stored address is outside Headscale's current prefixes. It skips that machine and keeps syncing the rest (closes [#728](https://github.com/tale/headplane/issues/728)).
- The agent now trusts the same extra certificate authorities as Headplane, from `NODE_EXTRA_CA_CERTS` and `headscale.tls_cert_path`, so it can connect to a Headscale that uses a private CA. Public certificates stay trusted (closes [#706](https://github.com/tale/headplane/issues/706)).

---

# 0.8.2 (October 22, 2026)

This release contains an important security update for Headplane that protects against the [compromised eMudhra intermediate CAs](https://emudhra.com/en/post/certificate-security-incident) with Node.js 24.22.1 and Go 1.27.3. Any native installations should also upgrade to these versions and rebuild the agent.

## Fixes

- Docker images now ship Node.js 24.22.1 and an agent built on Go 1.27.3 (fixes [GHSA-jhh3-g853-mxjc](https://github.com/tale/headplane/security/advisories/GHSA-jhh3-g853-mxjc), reported by [@trouze](https://github.com/trouze)).
- A machine's page now requires permission to view machines, like the machines list. Previously anyone signed in could open it by its address.
- The agent no longer creates a new auth key everytime it starts, which caused duplicate machines to be registered on Headscale 0.28.
  - The agent now reuses its existing key and will delete leftover machines on Headscale if it detects a duplicate.
  - Restart resiliency and crash recovery have been improved. There is now a 20 second heartbeat to catch an unresponsive agent.
  - Headplane now rejects an agent work directory it can't write to.

---

# 0.8.1 (October 16, 2026)

This release fixes actions failing with "Bad Request" or "Unexpected Server Error" when Headplane runs behind a reverse proxy that terminates HTTPS. If you made proxy rules rewriting the `Origin` header as a workaround, it's safe to remove them now.

## Fixes

- Fixed several broken actions (such as creating auth keys) that began failing with "Bad Request" or "Unexpected Server Error" after Headplane 0.8.0 when sitting behind a reverse proxy that terminates TLS. If you added a proxy rule rewriting the `Origin` header as a workaround, it's safe to remove (closes [#657](https://github.com/tale/headplane/issues/657), [#658](https://github.com/tale/headplane/issues/658)).
- Fixed a bug where the **Add nameserver** dialog would not show the **Restrict to domain** switch in the correct state when closing and reopening the dialog after adding or canceling a split DNS nameserver (closes [#635](https://github.com/tale/headplane/issues/635)).
- Single sign-on no longer fails with "Unexpected Server Error" when `server.base_url` is missing. Headplane now logs a warning at startup and turns off single sign-on until `server.base_url` is set to Headplane's public URL (closes [#585](https://github.com/tale/headplane/issues/585)).
- Logs now explain why a request to Headscale failed, such as Headscale being unreachable or rejecting the API key, instead of printing `[object Object]`. This covers signing in with an API key, linking an account after single sign-on, and agent syncs (closes [#587](https://github.com/tale/headplane/issues/587), [#600](https://github.com/tale/headplane/issues/600)).
- Deleting a Headscale user that's linked to a Headplane account now unlinks the account. Previously the account kept pointing at the deleted user, showed its raw single sign-on ID instead of a name, and wasn't marked as **Not linked** (closes [#625](https://github.com/tale/headplane/issues/625)).

---

# 0.8.0 (October 13, 2026)

Building Headplane from source now requires Go 1.27.1 or newer.

## Changes

- Added a structured editor to the Access Control page with **Rules** and **Tags & Groups** tabs for editing `acls`, `ssh`, `hosts`, `groups`, and `tagOwners` without touching HuJSON. Sources and destinations are suggested from the groups, tags, hosts, and users in your tailnet. Nothing is applied until you press Save, and the file editor is still there for everything else. Editing through the structured editor drops comments from the policy, and Headplane warns you when that would happen (closes [#607](https://github.com/tale/headplane/issues/607), via [#608](https://github.com/tale/headplane/pull/608)).
- The Users page now shows which policy groups each user belongs to, and **Edit groups** in the row menu lets you change them (requires the `write_policy` permission).
- The machine tag dialog now flags tags that are missing from `tagOwners`, since Headscale accepts them but they never match any rule.
- Added `config.oidc.jwks_endpoint` to allow manually setting the JWKs keyset for OIDC (via [#620](https://github.com/tale/headplane/pull/620)).
- Docker images now publish floating minor version tags (e.g., `0.8`) that always point to the latest patch release, so you can pin to a minor version in your `docker-compose.yml`.

## Fixes

- The footer now stacks on narrow screens instead of forcing the whole page to scroll sideways on phones (closes [#648](https://github.com/tale/headplane/issues/648)).
- User pickers across Headplane, including the pre-auth key, new machine, change owner, and machine filter menus, are now sorted alphabetically to match the Users page (closes [#622](https://github.com/tale/headplane/issues/622)).
- Long dropdown menus, such as the user and tag filters on the Machines page, now scroll instead of running off the screen (closes [#621](https://github.com/tale/headplane/issues/621)).
- DNS records added from the UI now have leading and trailing whitespace trimmed from their name and value, which previously produced records that silently never resolved (closes [#647](https://github.com/tale/headplane/issues/647)).
- Fixed being signed straight back in a few seconds after logging out when `oidc.disable_api_key_login` is enabled. The logged-out page now stays put across reloads and has a **Sign in again** button (closes [#642](https://github.com/tale/headplane/issues/642)).
- Fixed the Authentication Restrictions link disappearing from Settings after a restart while signed in with an existing session (closes [#645](https://github.com/tale/headplane/issues/645)).
- Fixed copying code, attributes, and machine addresses over plain HTTP, and added feedback when copying fails (closes [#597](https://github.com/tale/headplane/issues/597)).
- Updated NPM & Go dependencies to fix vulnerabilities.
- Fixed the Native installation documentation as it was outdated and missing steps (via [#633](https://github.com/tale/headplane/pull/633)).

---

# 0.7.1 (August 27, 2026)

## Changes

- **Rebuilt the Browser SSH module to use Tailscale's `tsconnect`**, which should result in fewer bugs and better compatibility with future Tailscale releases.
- Added `integration.agent.tailscale_netns`, an agent-only opt-out from Tailscale's routing-loop socket handling for deployments where its fallback pins the agent's Headscale connection to the wrong interface. Existing behavior remains enabled by default.
- Added a Disable/Enable key expiry action to the machine menu (via [#554](https://github.com/tale/headplane/pull/554)). Headscale does not keep the toggle state apart from the expiry date, so re-enabling expiry marks the node expired as of that moment.
- Headplane now supports Docker API version 1.24+ (Engine 1.12+, including Podman's Docker-compatible socket).
- Usernames are now validated before a user is created or renamed, so Headplane rejects names that Headscale accepts but ACL policy can never match (closes [#502](https://github.com/tale/headplane/issues/502)).

## Fixes

- Fixed untagged Headscale builds being read as version 0.0.0. The per-commit `main-*` and `development` images report a Go pseudo-version from `/version`, which is now treated as an unknown version instead of an ancient one (via [#590](https://github.com/tale/headplane/pull/590)).
- Fixed the Browser SSH WASM module not building under Nix (via [#588](https://github.com/tale/headplane/pull/588)).
- Fixed `server.data_path`, `headscale.config_path`, `headscale.dns_records_path` and `headscale.tls_cert_path` being silently lowercased, which pointed Headplane at a different location for any path containing a capital letter (closes [#612](https://github.com/tale/headplane/issues/612)).
- Fixed the Headplane agent falling back to an interactive Tailscale login. The agent now starts with a pre-auth-key, preserves its existing state across restarts, and auto-approves itself when Headscale requires manual approval (closes [#582](https://github.com/tale/headplane/issues/582)).
- Fixed creating pre-auth keys with an expiry of 1000 days or more. The number input submitted its locale-formatted value (`365,000`, `365 000`, `365.000`), which either failed with a 500 or silently created a key with a truncated expiry. The raw value is now submitted and the server rejects malformed expiries with a 400 (closes [#596](https://github.com/tale/headplane/issues/596)).

---

# 0.7.0

- Switched to structured JSON logging (closes [#279](https://github.com/tale/headplane/issues/279)).
- Added suggestions to pick existing tags to the machine tag dialog (closes [#560](https://github.com/tale/headplane/issues/560)).
- Headplane correctly handles `dns.extra_records_path` from the Headscale configuration (closes [#543](https://github.com/tale/headplane/issues/543)).
- Fixed Headscale PostgreSQL config validation so `pass` is not required when `password_file` is supplied (closes [#528](https://github.com/tale/headplane/issues/528)).
- Fixed Browser SSH's WASM DERP probe to account for custom DERP ports (closes [#552](https://github.com/tale/headplane/issues/552)).
- Fixed Browser SSH pre-auth key handling by increasing the temporary key expiry window and showing key creation errors in the UI (closes [#565](https://github.com/tale/headplane/issues/565)).
- Fixed machine rename submission by validating names before sending the rename request (closes [#564](https://github.com/tale/headplane/issues/564)).
- Fixed OIDC token exchange fallback when retrying with `client_secret_basic` (closes [#493](https://github.com/tale/headplane/issues/493)).
- Added support for proxy authentication via `server.proxy_auth` (closes [#353](https://github.com/tale/headplane/issues/353)).
- Added automatic role assignment for new OIDC users via `oidc.default_role` and IdP-provided role claims via `oidc.role_claim` (closes [#352](https://github.com/tale/headplane/issues/352)).
- Fixed the DNS page crashing when Headscale has no Split DNS nameservers configured (closes [#570](https://github.com/tale/headplane/issues/570)).
- User lists now show Headscale display names while preserving usernames as secondary text (closes [#571](https://github.com/tale/headplane/issues/571)).
- Fixed the Register Machine Key dialog so it accepts registration URLs and full `hskey-authreq-...` registration keys (closes [#579](https://github.com/tale/headplane/issues/579)).
- Fixed assigning ACL tags to tag-only (no-user) nodes from the UI. The "Add" and "Remove" tag buttons in the tag dialog lacked `type="button"`, so clicking them submitted the form before the local state update was applied and Headscale received the unchanged tag list. Tag modifications now reach Headscale as intended (closes [#574](https://github.com/tale/headplane/issues/574)).

---

# 0.7.0-beta.4 (May 31, 2026)

> This is a beta release. Please report any issues you encounter.

- **Headplane now requires Headscale 0.27.0 or newer.** Support for 0.26.x has been dropped. If `/version` returns 404 (the endpoint was added in 0.27.0), Headplane logs an error and keeps retrying so an in-place Headscale upgrade is picked up without a restart.
- **Replaced the OpenAPI hash detection with `/version`.** Capabilities are now derived from the version reported by `/version` instead of fingerprinting the OpenAPI schema. This dramatically simplifies version detection and works with every supported release out of the box.
- **Made Headscale boot resilient.** Headplane now boots even when Headscale is unreachable; capabilities default permissively and a background retry settles them once Headscale responds. No more cold-start ordering problems with docker-compose.
- **Added optional in-process TLS termination.** Setting `server.tls_cert_path` and `server.tls_key_path` makes Headplane serve HTTPS/1.1 on `server.port` directly — no reverse proxy required. `server.cookie_secure` is auto-forced to `true` (with a warning) whenever TLS is enabled, since browsers refuse `Secure`-less cookies over HTTPS. HTTP/2 and HTTP/3 are intentionally not supported in-process; terminate those at a reverse proxy if you need them (closes [#403](https://github.com/tale/headplane/issues/403)).
- **Made the bundled Docker healthcheck zero-config across HTTP and HTTPS.** Headplane writes its loopback URL (scheme, port, and basename included) to `/tmp/headplane-listen` on startup, and `hp_healthcheck` reads that file and probes the URL verbatim. Enabling TLS or changing `server.port` no longer requires any healthcheck-specific configuration. Native installs are unaffected — the listen file is only written when `HEADPLANE_LISTEN_FILE` is set, which the Dockerfile does automatically.
- Added Rename and Delete actions for unlinked Headscale users on the Users page so admins can manage Headscale users that have no Headplane account (closes [#525](https://github.com/tale/headplane/issues/525)).
- Documented [Custom Certificate Authorities](/configuration/tls#custom-certificate-authorities) for trusting private or self-signed CAs across every outbound TLS connection (OIDC, Headscale, Docker, etc.) via Node's `NODE_EXTRA_CA_CERTS`. This replaces the previous workaround of rebuilding the Docker image to extend the system trust store (closes [#313](https://github.com/tale/headplane/issues/313)).
- Fixed user-management actions (link, change role, transfer ownership) using the wrong ID type for unlinked Headplane users. Form fields are now explicitly `headplane_user_id` vs. `headscale_user_id`, and the auth layer no longer round-trips through Headscale to recover the OIDC subject.
- Fixed the "Register Machine Key" dialog passing the Headscale numeric user id instead of the username. Headscale's `RegisterNodeRequest.user` proto field is a `string` looked up via `GetUserByName` (no numeric fallback), so registration was failing whenever the selected owner's display name differed from their numeric id (closes [#532](https://github.com/tale/headplane/issues/532)).
- Fixed pre-auth key expiration on Headscale 0.27.x. The pre-0.28 expire endpoint takes a `uint64 user` field which the API layer reads from `key.user?.id`, but the caller was wrapping the id as `{ name: user }`, causing the request to send an empty user field. Headplane now correctly passes the numeric Headscale user id.
- Fixed dialog panels growing beyond the viewport; dialog content is now constrained and scrollable (via [#556](https://github.com/tale/headplane/pull/556)).
- Fixed focus rings on inputs and buttons inside dialogs being clipped by the scrollable content container.
- Fixed tooltips on the last row of the machines table being clipped by the viewport; tooltips now anchor above the trigger with collision padding (closes [#508](https://github.com/tale/headplane/issues/508)).
- Corrected the Docker healthcheck example in the docs to use the required `CMD` prefix so reverse proxies don't see the container as unhealthy (closes [#535](https://github.com/tale/headplane/issues/535)).

---

# 0.7.0-beta.3 (May 14, 2026)

> This is a beta release. Please report any issues you encounter.

- Fixed GHSA-vgj6-hcf2-fqf6, a path traversal / RBAC bypass in Headscale node and user rename API calls.

---

# 0.6.3 (May 14, 2026)

- Fixed GHSA-vgj6-hcf2-fqf6, a path traversal / RBAC bypass in Headscale node and user rename API calls.

---

# 0.7.0-beta.2 (April 9, 2026)

> This is a beta release. Please report any issues you encounter.

- **Rebuilt the user model to enable "account linking" between Headplane and Headscale.** OIDC users are automatically linked to their Headscale counterparts based on subject and email. Users who cannot be automatically linked can claim an unlinked Headscale user during onboarding. See the [SSO docs](/features/sso) for details (via [#489](https://github.com/tale/headplane/pull/489)).
- **Rebuilt Browser SSH** with a new terminal powered by [Ghostty WASM](https://restty.pages.dev), improved session handling, and support for custom DERP ports. See the [Browser SSH docs](/features/ssh) for details (closes [#515](https://github.com/tale/headplane/issues/515), closes [#386](https://github.com/tale/headplane/issues/386)).
- **Rearchitected the Headplane Agent** with a periodic sync model and extensive caching. The agent now auto-generates ephemeral pre-auth keys (requires Headscale 0.28+). See the [Agent docs](/features/agent) for details (closes [#350](https://github.com/tale/headplane/issues/350), closes [#455](https://github.com/tale/headplane/issues/455)).
- **Replaced `openid-client` with a new OIDC implementation.** Fixes `client_secret_basic` not working with Google SSO and other providers (closes [#493](https://github.com/tale/headplane/issues/493), closes [#516](https://github.com/tale/headplane/issues/516)).
- **Migrated all UI components from react-aria to [Base UI](https://base-ui.com).**
- **Consolidated the Headscale API key** under `headscale.api_key` (and `headscale.api_key_path`). Deprecated `oidc.headscale_api_key` — it is still read as a fallback but will be removed in a future release.
- Added machine list filters for user, tag, status, and route (via [#507](https://github.com/tale/headplane/pull/507), closes [#506](https://github.com/tale/headplane/issues/506)).
- Added self-service pre-auth key creation for auditor role users (via [#478](https://github.com/tale/headplane/pull/478), closes [#453](https://github.com/tale/headplane/issues/453)).
- Added an agent status page at `/settings/agent` showing sync status, node count, and errors.
- Added local endpoint and address information to the machine detail page.
- Improved the ACL editor appearance and fixed a CodeMirror version mismatch.
- Store OIDC profile pictures in the database to prevent cookie overflow (via [#510](https://github.com/tale/headplane/pull/510), closes [#326](https://github.com/tale/headplane/issues/326)).
- Detect unsupported Docker API versions early with a clear error message (via [#497](https://github.com/tale/headplane/pull/497)).
- Fixed "No expiry" badge not displaying for nodes with zero-time expiry values (via [#527](https://github.com/tale/headplane/pull/527), closes [#526](https://github.com/tale/headplane/issues/526)).
- Fixed first user not being assigned the owner role on OIDC login (via [#480](https://github.com/tale/headplane/pull/480), closes [#266](https://github.com/tale/headplane/issues/266)).
- Fixed login errors throwing a server error instead of showing form validation (via [#475](https://github.com/tale/headplane/pull/475), closes [#474](https://github.com/tale/headplane/issues/474)).
- Fixed pre-auth key expiration on Headscale 0.28+ (closes [#519](https://github.com/tale/headplane/issues/519)).
- Fixed OIDC subject matching for providers with special characters in user IDs, e.g. Auth0 (closes [#428](https://github.com/tale/headplane/issues/428)).
- Fixed `headscale.api_key` not being used consistently across all code paths.
- Fixed agent HostInfo not refreshing periodically using `cache_ttl` (via [#477](https://github.com/tale/headplane/pull/477), closes [#427](https://github.com/tale/headplane/issues/427)).
- Fixed agent working directory being wiped on restart.
- Fixed a race condition where the SSE controller could be used after being closed.
- Fixed cookie secret generation using incorrect byte length (via [#501](https://github.com/tale/headplane/pull/501)).
- Fixed OIDC configuration error troubleshooting link (via [#518](https://github.com/tale/headplane/pull/518), closes [#517](https://github.com/tale/headplane/issues/517)).
- Fixed deprecated Nix package attributes (via [#521](https://github.com/tale/headplane/pull/521)).
- Updated NixOS module options: removed deprecated agent fields, added `headscale.api_key_path` and `integration.agent.executable_path`.

---

# 0.6.2 (February 26, 2026)

- **Added support for Headscale 0.28.0** including all API and data model changes.
- Added search and sortable columns to the machines list page (closes [#351](https://github.com/tale/headplane/issues/351)).
- Added support for Headscale 0.27.0 and 0.27.1
- Bundle all `node_modules` aside from native ones to reduce bundle and container size (closes [#331](https://github.com/tale/headplane/issues/331)).
- Allow conditionally compiling the SSH WASM integration when building (closes [#337](https://github.com/tale/headplane/issues/337)).
- Implemented the ability to customize the build with a custom script (see `./build.sh --help` for more information).
- Attempt to warn against misconfigured cookie settings on the login page.
- Made `server.cookie_max_age` and `server.cookie_domain` configurable (closes [#348](https://github.com/tale/headplane/issues/348)).
- Re-worked the configuration loading system with several enhancements:
  - It is now possible to skip a configuration file and only use environment variables (closes [#150](https://github.com/tale/headplane/issues/150)).
  - Secret path loading has been reworked from the ground up to be more reliable (closes [#334](https://github.com/tale/headplane/issues/334)).
  - Added better testing and validation for configuration loading
- Re-worked the OIDC integration to adhere to the correct standards and surface more errors to the user.
  - Deprecated `oidc.redirect_uri` and automated callback URL detection in favor of setting `server.base_url` correctly.
  - Explicitly added `oidc.use_pkce` to correctly determine PKCE configuration.
  - `oidc.token_endpoint_auth_method` is now optional and will attempt to be auto-detected, defaulting to `client_secret_basic` if unavailable (closes [#410](https://github.com/tale/headplane/issues/410)).
  - Added `oidc.enabled` config option to explicitly control OIDC availability (via [#463](https://github.com/tale/headplane/pull/463)).
- Removed several unnecessarily verbose or spammy log messages.
- Updated the minimum Docker API used to support the latest Docker versions (via [#370](https://github.com/tale/headplane/pull/370)).
- Enhanced the node tag dialog to show a dropdown of assignable tags (via [#362](https://github.com/tale/headplane/pull/362)).
- Fixed an issue where the website favicon would not load correctly (closes [#323](https://github.com/tale/headplane/issues/323)).
- Correctly handle invalid ACL policy inserts on Headscale 0.27+ (closes [#383](https://github.com/tale/headplane/issues/383)).
- Prevent a machine from changing its owner to itself (closes [#373](https://github.com/tale/headplane/issues/373)).
- Added an `/admin/api/info` route that can expose sensitive information if `server.info_secret` is set in the configuration (closes [#324](https://github.com/tale/headplane/issues/324)).
- Correctly apply Gravatar profile pictures on the user page if applicable (closes [#405](https://github.com/tale/headplane/issues/405)).
- Machine key registration no longer works if the key isn't 24 characters long (closes [#415](https://github.com/tale/headplane/issues/415)).
- Fixed some mobile CSS issues across the application (closes [#401](https://github.com/tale/headplane/issues/401)).
- Added a Docker healthcheck to the container (closes [#411](https://github.com/tale/headplane/issues/411)).
- Strengthened the validation for the `/proc` integration to correctly discover the Headscale PID.
- Added lazy retry logic for OIDC providers if they initially fail to respond (closes [#423](https://github.com/tale/headplane/issues/423)).
- Fixed API key login on Headscale 0.28.0-beta.1+ (closes [#429](https://github.com/tale/headplane/issues/429)).
- Fixed an issue that prevented the pre-auth-key UI from being usable on Headscale 0.28 and later.
- Added support for creating tag-only pre-auth keys on Headscale 0.28+ (via [#465](https://github.com/tale/headplane/pull/465)).
- Pre-auth keys are now listed without a user filter on Headscale 0.28+, with a fallback to per-user fetching on older versions (via [#466](https://github.com/tale/headplane/pull/466)).
- Fixed handling of tag-only nodes that have no user on Headscale 0.28+ (via [#467](https://github.com/tale/headplane/pull/467)).
- Adapted to the removal of Node Ownership Change in Headscale 0.28 (via [#436](https://github.com/tale/headplane/pull/436)).
- Fixed pre-auth keys not showing for OIDC users without a username (via [#470](https://github.com/tale/headplane/pull/470)).
- Fixed truncated pre-auth key display with longer Headscale 0.28 bcrypt tokens (closes [#435](https://github.com/tale/headplane/issues/435)).
- Fixed Nix systemd service to use user-specified package (via [#454](https://github.com/tale/headplane/pull/454)).
- Version displayed in the UI is now derived from git tags and build args instead of `package.json`, fixing incorrect versions shown on beta and nightly builds.
- Improved the no-access user page on the UI (via [#469](https://github.com/tale/headplane/pull/469)).

---

# 0.6.1 (October 12, 2025)

- **Headplane now supports connecting to machines via SSH in the web browser.**
  - This is an experimental feature and requires the `integration.agent` section to be set up in the config file.
  - This is built on top of a Go binary that runs in WebAssembly, using Xterm.js for the terminal interface.
- Begin using a new SQLite database file in `/var/lib/headplane/hp_persist.db`.
  - The database is created automatically if it does not exist.
  - It currently stores SSH connection details and HostInfo for the agent.
  - User information is automatically migrated from the previous database.
- The docker container now runs in a distroless image (closes [#255](https://github.com/tale/headplane/issues/255)).
  - A debug version of the container that runs as root and has a shell is available as `ghcr.io/tale/headplane:<version>-shell`.
- Removing a Split DNS record will no longer make the split domain unresolvable by clients (closes [#231](https://github.com/tale/headplane/issues/231)).
- Reintroduce the toggle for overriding local DNS settings in the Headscale config (closes [#236](https://github.com/tale/headplane/issues/236)).
- Prefer cross-compiling in the Dockerfile to speed up builds while still supporting multiple architectures.
- Add a build attestation to validate SLSA provenance for the Docker image.
- Implement more accurate guessing on the PID with the `/proc` integration (via [#219](https://github.com/tale/headplane/pull/219)).
- Usernames will now correctly fall back to emails if not provided (via [#257](https://github.com/tale/headplane/pull/257)).
- Configuration loading via paths is now supported for sensitive values (via [#283](https://github.com/tale/headplane/pulls/283))
  - Options like `server.cookie_secret_path` can override `server.cookie_secret`
  - Environment variables are interpolatable into these paths
  - See the full reference in the [docs](https://github.com/tale/headplane/blob/main/docs/Configuration.md#sensitive-values)
- The nix overlay build is fixed for the SSH module (via [#282](https://github.com/tale/headplane/pull/282))
- Switch our build processes to use TypeScript Go and Rolldown Vite for better build and type-check performance.
- Cookies are now encrypted JWTs, preserving API key secrets (_GHSA-wrqq-v7qw-r5w7_)
- OIDC profile pictures are now available from Gravatar by setting `oidc.profile_picture_source` to `gravatar` (closes [#232](https://github.com/tale/headplane/issues/232)).
- OIDC now allows passing many custom parameters:
  - `oidc.authorization_endpoint`, `oidc.token_endpoint`, and `oidc.userinfo_endpoint` can be overridden to support non-standard providers or scenarios without discovery (closes [#117](https://github.com/tale/headplane/issues/117)).
  - `oidc.scope` can be set to specify custom scopes (defaults to `openid email profile`).
  - `oidc.extra_params` can be set to pass arbitrary query parameters to the authorization endpoint (closes [#197](https://github.com/tale/headplane/issues/197)).

---

# 0.6.0 (May 25, 2025)

- Headplane 0.6.0 now requires **Headscale 0.26.0** or newer.
  - Breaking API changes with routes and pre auth keys are now supported (closes [#204](https://github.com/tale/headplane/issues/204)).
  - Older versions of Headscale will not work with Headplane.

- OIDC authorization restrictions can now be controlled from the settings UI. (closes [#102](https://github.com/tale/headplane/issues/102))
  - The required permission role for this is **IT Admin** or **Admin/Owner** and require the Headscale configuration.
  - Changes made will modify the `oidc.allowed_{domains,groups,users}` fields in the Headscale config file.
- The Pre-Auth keys page has been fully reworked (closes [#179](https://github.com/tale/headplane/issues/179), [#143](https://github.com/tale/headplane/issues/143)).
- The Headplane agent is now available as an integration (closes [#65](https://github.com/tale/headplane/issues/65)).
  - The agent runs as an embedded process alongside the Headplane server and reports host information and system metrics.
  - Refer to the `integrations.agent` section of the config file for more information and how to enable it.
- Requests to `/admin` will now be redirected to `/admin/` to prevent issues with the React Router (works with custom prefixes, closes [#173](https://github.com/tale/headplane/issues/173)).
- The Login page has been simplified and separately reports errors versus incorrect API keys (closes [#186](https://github.com/tale/headplane/issues/186)).
- The machine actions backend has been reworked to better handle errors and provide more information to the user (closes [#185](https://github.com/tale/headplane/issues/185)).
- Machine tags now show states when waiting for subnet or exit node approval and when expiry is disabled.
- Expiry status on the UI was incorrectly showing as never due to changes in the Headscale API.
- Added validation for machine renaming to prevent invalid submissions (closes [#192](https://github.com/tale/headplane/issues/192)).
- Unmanaged (non-OIDC) users cannot have a role assigned to them so the menu option was disabled.
- Support Docker container discovery through labels (via [#194](https://github.com/tale/headplane/pull/194)).
- AAAA records are now supported on the DNS page (closes [#189](https://github.com/tale/headplane/issues/189)).
- Add support for `dns.extra_records_path` in the Headscale config (closes [#144](https://github.com/tale/headplane/issues/144)).
- Tighten `proc` integration logic by checking for the `headscale serve` command (via #[195](https://github.com/tale/headplane/pull/195)).
- Strip newlines in the OIDC `client_secret_path` file if provided (closes [#199](https://github.com/tale/headplane/issues/199)).

---

# 0.5.10 (April 4, 2025)

- Fix an issue where other preferences to skip onboarding affected every user.

---

# 0.5.9 (April 3, 2025)

- Filter out empty users from the pre-auth keys page which could possibly cause a crash with unmigrated users.
- OIDC users cannot be renamed, so that functionality has been disabled in the menu options.
- Suppress hydration errors for any fields with a date in it.

---

# 0.5.8 (April 3, 2025)

- You can now skip the onboarding page if desired.
- Added the UI to change user roles in the dashboard.
- Fixed an issue where integrations would throw instead of loading properly.
- Loading the ACL page no longer spams blank updates to the Headscale database (fixes [#151](https://github.com/tale/headplane/issues/151))
- Automatically create `/var/lib/headplane` in the Docker container (fixes [#166](https://github.com/tale/headplane/issues/166))
- OIDC logout with `disable_api_key_login` set to true will not automatically login again (fixes [#149](https://github.com/tale/headplane/issues/149))

---

# 0.5.7 (April 2, 2025)

- Hotfix an issue where assets aren't served under `/admin` or the prefix.

---

# 0.5.6 (April 2, 2025)

### IMPORTANT

> **PLEASE** update to this ASAP if you were using Google OIDC. This is because previously _ANY_ accounts have admin access to your Tailnet if they discover the URL that Headplane is being hosted on. This new change enforces that new logins by default are not given any permissions. You will need to re-login to Headplane to generate an owner account and prevent unauthorized access.

Implemented _proper_ authentication methods for OIDC.
This is a large update and copies the permission system from Tailscale.
Permissions are not automatically derived from OIDC, but they can be configured via the UI.
Additionally, certain roles give certain capabilities, limiting access to parts of the dashboard.
By default, new users will have a `member` role which forbids access to the UI.
If there are no users, the first user will be given an `owner` role which cannot be removed.

**Changes**:

- Switched the internal server to use `hono` for better performance.
- Fixed an issue that caused dialogs to randomly refocus every 3 seconds.
- Headplane will not send API requests when the tab is not focused.
- Continue loosening the configuration requirements for Headscale (part of an ongoing effort).
- Unknown values in the Headplane config no longer cause a crash.
- Fixed an issue that caused copied commands to have a random space (fixes [#161](https://github.com/tale/headplane/issues/161))

---

# 0.5.5 (March 18, 2025)

- Hotfix an issue that caused Headplane to crash if no agents are available

---

# 0.5.4 (March 18, 2025)

- Fixed a typo in the Kubernetes documentation
- Handle split and global DNS records not being set in the Headscale config (via [#129](https://github.com/tale/headplane/pull/129))
- Stop checking for the `mkey:` prefix on machine registration (via [#131](https://github.com/tale/headplane/pull/131))
- OIDC auth was not using information from the `user_info` endpoint.
- Support the picture of the user who is logged in via OIDC if available.
- Rewrote the Agent implementation to better utilize disk space and perform better (coming soon).
- Loosened checking for the Headscale configuration as it was too strict and required certain optional fields.
- Deleting a node will now correctly redirect back to the nodes page (fixes [#137](https://github.com/tale/headplane/issues/137))
- Supports connecting to Headscale via TLS and can accept a certificate file (partially fixes [#82](https://github.com/tale/headplane/issues/82))
- Add support for running Headplane through Nix, though currently unsupported (via [#132](https://github.com/tale/headplane/pull/132))
- You can now pass in an OIDC client secret through `oidc.client_secret_path` in the config (fixes [#126](https://github.com/tale/headplane/issues/126))
- Correctly handle differently localized number inputs (fixes [#125](https://github.com/tale/headplane/issues/125))

---

# 0.5.3 (March 1, 2025)

- Fixed an issue where Headplane expected the incorrect config value for OIDC scope (fixes [#111](https://github.com/tale/headplane/issues/111))
- Added an ARIA indicator for when an input is required and fixed the confirm buttons (fixed [#116](https://github.com/tale/headplane/issues/116))
- Fixed a typo in the docs that defaulted to `/var/run/docker.dock` for the Docker socket (via [#112](https://github.com/tale/headplane/pull/112))

---

# 0.5.2 (February 28, 2025)

- Hotfixed an issue where the server bundle got reloaded on each request

---

# 0.5.1 (February 28, 2025)

- Fixed an issue that caused the entire server to crash on start
- Fixed the published semver tags from Docker
- Fixed the Kubernetes integration not reading the config

---

# 0.5 (February 27, 2025)

> This release is a major overhaul and contains a significant breaking change.
> We now use a config file for all settings instead of environment variables.
> Please see [config.example.yaml](/config.example.yaml) for the new format.

- Completely redesigned the UI from the ground up for accessibility and performance.
- Switched to a config-file setup (this introduces breaking changes, see [config.example.yaml](/config.example.yaml) for the new format).
- If the config is read-only, the options are still visible, just disabled (fixes [#48](https://github.com/tale/headplane/issues/48))
- Added support for Headscale 0.25.0 (this drops support for any older versions).
- Fixed issues where renaming, deleting, and changing node owners via users was not possible (fixes [#91](https://github.com/tale/headplane/issues/91))
- Operations now have significantly less moving parts and better error handling.
- Updated to `pnpm` 10 and Node.js 22.
- Settings that were previously shared like `public_url` or `oidc` are now separate within Headplane/Headscale. This is a rather large breaking change but fixes cases where a user may choose to utilize Headscale OIDC for Tailscale but not for the Headplane UI.
- Deprecate the `latest` tag in Docker for explicit versioning and `edge` for nightly builds.

---

# 0.4.1 (January 18, 2025)

- Fixed an urgent issue where the OIDC redirect URI would mismatch.

---

# 0.4.0 (January 18, 2025)

- Switched from Remix.run to React-Router
- Fixed an issue where some config fields were marked as required even if they weren't (fixes [#66](https://github.com/tale/headplane/issues/66))
- Fixed an issue where the toasts would be obscured by the footer (fixes [#68](https://github.com/tale/headplane/issues/68))
- The footer now blurs your Headscale URL as a privacy measure
- Updated to the next stable beta of the React Compiler
- Changed `/healthz` to use a well-known endpoint instead of trying an invalid API key
- Support `OIDC_REDIRECT_URI` to force a specific redirect URI
- Redo the OIDC integration for better error handling and configuration
- Gracefully handle when Headscale is unreachable instead of crashing the dashboard
- Reusable Pre-Auth Keys no longer show expired when used (PR [#88](https://github.com/tale/headplane/pull/88))
- Tweaked some CSS issues in the UI

---

# 0.3.9 (December 6, 2024)

- Fixed a race condition bug in the OIDC validation code

---

# 0.3.8 (December 6, 2024)

- Added a little HTML footer to show the login page and link to a donation page.
- Allow creating pre-auth keys that expire past 90 days (fixes [#58](https://github.com/tale/headplane/issues/58))
- Validates OIDC config and ignores validation if specified via variables or Headscale config (fixes [#63](https://github.com/tale/headplane/issues/63))

---

# 0.3.7 (November 30, 2024)

- Allow customizing the OIDC token endpoint auth method via `OIDC_CLIENT_SECRET_METHOD` (fixes [#57](https://github.com/tale/headplane/issues/57))
- Added a `/healthz` endpoint for Kubernetes and other health checks (fixes [#59](https://github.com/tale/headplane/issues/59))
- Allow `HEADSCALE_PUBLIC_URL` to be set if `HEADSCALE_URL` points to a different internal address (fixes [#60](https://github.com/tale/headplane/issues/60))
- Fixed an issue where the copy machine registration command had a typo.

---

# 0.3.6 (November 20, 2024)

- Fixed an issue where select dropdowns would not scroll (fixes [#53](https://github.com/tale/headplane/issues/53))
- Added a button to copy the machine registration command to the clipboard (fixes [#52](https://github.com/tale/headplane/issues/52))

---

# 0.3.5 (November 8, 2024)

- Quickfix a bug where environment variables are ignored on the server.
- Remove a nagging error about missing cookie since that happens when signed out.

---

# 0.3.4 (November 7, 2024)

- Clicking on the machine name in the users page now takes you to the machine overview page.
- Completely rebuilt the production server to work better outside of Docker and be lighter. More specifically, we've switched from the `@remix-run/serve` package to our own custom built server.
- Fixed a bunch of silly issues introduced by me not typechecking the codebase.
- Improve documentation and support when running Headplane outside of Docker.
- Removing Split DNS records will no longer result in an error (fixes [#40](https://github.com/tale/headplane/issues/40))
- Removing the last ACL tag on a machine no longer results in an error (fixes [#41](https://github.com/tale/headplane/issues/41))
- Added full support for Exit Nodes in the UI and redesigned the machines page (fixes [#36](https://github.com/tale/headplane/issues/36))
- Added a basic check to see if the API keys passed via cookies are invalid.

---

# 0.3.3 (October 28, 2024)

- Added the ability to load a `.env` file from the PWD when `LOAD_ENV_FILE=true` is set as an environment variable.
- Fixed an issue where non-English languages could not create Pre-auth keys due to a localization error
- Improved ACL editor performance by switching back to CodeMirror 6
- Fixed an issue where editing the ACL policy would cause it to revert on the UI (fixes [#34](https://github.com/tale/headplane/issues/34))
- Updated to the next stable beta of the React 19 Compiler ([See More](https://react.dev/learn/react-compiler))

---

# 0.3.2 (October 11, 2024)

- Implement the ability to create and expire pre-auth keys (fixes [#22](https://github.com/tale/headplane/issues/22))
- Fix machine registration not working as expected (fixes [#27](https://github.com/tale/headplane/issues/27))
- Removed more references to usernames in MagicDNS hostnames (fixes [#35](https://github.com/tale/headplane/issues/35))
- Handle `null` values on machine expiry when using a database like PostgreSQL.
- Use `X-Forwarded-Proto` and `Host` headers for building the OIDC callback URL.

---

# 0.3.1 (October 3, 2024)

- Fixed the Docker integration to properly support custom socket paths. This regressed at some point previously.
- Allow you to register a machine using machine keys (`nodekey:...`) on the machines page.
- Added the option for debug logs with the `DEBUG=true` environment variable.

---

# 0.3.0 (September 25, 2024)

- Bumped the minimum supported version of Headscale to 0.23.
- Updated the UI to respect `dns.use_username_in_magic_dns`.

---

# 0.2.4 (August 24, 2024)

- Removed ACL management from the integration since Headscale 0.23-beta2 now supports it natively.
- Removed the `ACL_FILE` environment variable since it's no longer needed.
- Introduce a `COOKIE_SECURE=false` environment variable to disable HTTPS requirements for cookies.
- Fixed a bug where removing Split DNS configurations would crash the UI.

---

# 0.2.3 (August 23, 2024)

- Change the minimum required version of Headscale to 0.23-beta2
- Support the new API policy mode for Headscale 0.23-beta1
- Switch to the new DNS configuration in Headscale 0.23-beta2 (fixes [#29](https://github.com/tale/headplane/issues/29))
- If OIDC environment variables are defined, don't use configuration file values (fixes [#24](https://github.com/tale/headplane/issues/24))

---

# 0.2.2 (August 2, 2024)

- Added a proper Kubernetes integration which utilizes `shareProcessNamespace` for PIDs.
- Added a new logger utility that shows categories, levels, and timestamps.
- Reimplemented the integration system to be more resilient and log more information.
- Fixed an issue where the /proc integration found `undefined` PIDs.

---

# 0.2.1 (July 7, 2024)

- Added the ability to manage custom DNS records on your Tailnet.
- ACL tags for machines are now able to be changed via the machine menu.
- Fixed a bug where the ACL editor did not show the diffs correctly.
- Fixed an issue that stopped the "Discard changes" button in the ACL editor from working.

---

# 0.2.0 (June 23, 2024)

- Fix the dropdown options for machines not working on the machines page.
- Add an option to change the machine owner in the dropdown (aside from the users page).

---

# 0.1.9 (June 2, 2024)

- Switch to Monaco editor with proper HuJSON and YAML syntax highlighting.
- Utilize magic DNS hostnames for the machine overview page.
- Fixed the expiry issue once and for all.
- Add a nightly build with the `ghcr.io/tale/headplane:edge` tag

---

# 0.1.8 (June 2, 2024)

- Built basic functionality for the machine overview page (by machine ID).
- Possibly fixed an issue where expiry disabled machines' timestamps weren't handled correctly.
- Prevent users from being deleted if they still have ownership of machines.
- Fixed some type issues where `Date` was being used instead of `string` for timestamps.

---

# 0.1.7 (May 30, 2024)

- Added support for the `HEADSCALE_INTEGRATION` variable to allow for advanced integration without Docker.
- Fixed a bug where the `expiry` field on the Headscale configuration could cause crashes.
- Made the strict configuration loader more lenient to allow for more flexibility.
- Added `HEADSCALE_CONFIG_UNSTRICT`=true to revert back to a weaker configuration loader.
- Headplane's context now only loads once at start instead of being lazy-loaded.
- Improved logging and error propagation so that it's easier to debug issues.

---

# 0.1.6 (May 22, 2024)

- Added experimental support for advanced integration without Docker.
- Fixed a crash where the Docker integration tried to use `process.env.API_KEY` instead of context.
- Fixed a crash where `ROOT_API_KEY` was not respected in the OIDC flow.

---

# 0.1.5 (May 20, 2024)

- Robust configuration handling with fallbacks based on the headscale source.
- Support for `client_secret_path` on configuration file based OIDC.
- `DISABLE_API_KEY_LOGIN` now works as expected (non 'true' values work).
- `API_KEY` is renamed to `ROOT_API_KEY` for better clarity (old variable still works).
- Fixed button responders not actually being invoked (should fix the ACL page).

---

# 0.1.4 (May 15, 2024)

- Users can now be created, renamed, and deleted on the users page.
- Machines can be dragged between users to change their ownership.
- The login page actually respects the `DISABLE_API_KEY_LOGIN` variable.
- Implemented some fixes that should stop dialogs from hanging a webpage.
- Upgrade to React 19 beta to take advantage of the compiler (may revert if it causes issues).
- Upgrade other dependencies

---

# 0.1.3 (May 4, 2024)

- Switched to a better icon set for the UI.
- Support stable scrollbar gutter if supported by the browser.
- Cleaned up the header which fixed a bug that could crash the entire application on fetch errors.

---

# 0.1.2 (May 1, 2024)

- Added support for renaming, expiring, removing, and managing the routes of a machine.
- Implemented an expiry check for machines which now reflect on the machine table.
- Fixed an issue where `HEADSCALE_CONTAINER` was needed to start even without the Docker integration.
- Removed the requirement for the root `API_KEY` unless OIDC was being used for authentication.
- Switched to [React Aria](https://react-spectrum.adobe.com/react-aria/) for better accessibility support.
- Cleaned up various different UI inconsistencies and copied components that could've been abstracted.
- Added a changelog for any new versions going forward.
