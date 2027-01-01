#!/usr/bin/env bash
# scripts/check-fork-features.sh
#
# Verifies that all fork-specific features, their critical integration points,
# and the marker contract in the merge preservation document are present and
# have not been removed during an upstream merge.
#
# Referenced in docs/MERGE-PRESERVATION.md and executed during pre-commit & CI.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

FAILED=0

fail() {
  echo "❌ ERROR: $1" >&2
  FAILED=1
}

pass() {
  echo "✅ $1"
}

echo "🔍 Checking fork-specific features and merge preservation..."

# 1. Check fork-specific directories
for dir in "app/update-check" "app/components/qr-scanner" "docs"; do
  if [ -d "$dir" ]; then
    pass "Directory exists: $dir"
  else
    fail "Directory missing: $dir"
  fi
done

# 2. Check standalone fork-specific files
for file in \
  "app/server/auth/local-admin.ts" \
  "app/server/auth/bcrypt-utils.ts" \
  "cmd/headplane-hash-password.ts" \
  "cmd/headplane-reset-local-admin-password.ts" \
  "cmd/headplane-migrate-local-admin.ts" \
  "app/routes/admin/admin/users/route.tsx" \
  "app/server/annotations.ts" \
  "app/utils/annotations.ts" \
  "app/components/metadata-dialog.tsx" \
  "app/components/metadata-display.tsx" \
  "app/components/textarea.tsx" \
  "app/routes/users/dialogs/edit-user.tsx" \
  "app/routes/api/registrations.ts" \
  "app/layout/pending-registrations.tsx" \
  "app/types/PendingRegistration.ts" \
  "app/routes/api/routes.ts" \
  "app/layout/pending-routes.tsx" \
  "app/types/PendingRoute.ts" \
  "app/server/rejected-routes.ts" \
  "app/server/headplane-settings.ts" \
  "app/utils/machine-overview.ts" \
  "app/utils/machine-export.ts" \
  "app/utils/machine-diagnostics.ts" \
  "app/components/tags/Attention.tsx" \
  "app/routes/machines/components/attention-summary.tsx" \
  "app/routes/machines/components/software-overview.tsx" \
  "app/routes/machines/components/export-menu.tsx" \
  "app/server/policy-history.ts" \
  "app/server/notifications.ts" \
  "app/server/status-page.ts" \
  "app/utils/status-page.ts" \
  "app/utils/cleanup.ts" \
  "app/routes/status/page.tsx" \
  "app/routes/acls/components/policy-history.tsx" \
  "app/routes/acls/components/cleanup-report.tsx" \
  "drizzle/20270101000000_add_policy_history/migration.sql" \
  "drizzle/20270101000001_add_notification_state/migration.sql" \
  "tests/unit/server/policy-history.test.ts" \
  "tests/unit/server/notifications.test.ts" \
  "tests/unit/utils/status-page.test.ts" \
  "tests/unit/utils/cleanup.test.ts" \
  "drizzle/20261221000000_add_rejected_routes/migration.sql" \
  "drizzle/20261231000000_add_headplane_settings/migration.sql" \
  "drizzle/20261218000000_add_resource_annotations/migration.sql" \
  "drizzle/20261220000000_add_user_profile_annotations/migration.sql" \
  "CODE_GRAPH.md" \
  "SCHEMA.md" \
  "docs/MERGE-PRESERVATION.md"; do
  if [ -f "$file" ]; then
    pass "File exists: $file"
  else
    fail "File missing: $file"
  fi
done

# 3. Check Local Administrator integration in shared files
# 3a. Login Action (app/routes/auth/login/action.ts)
LOGIN_ACTION="app/routes/auth/login/action.ts"
if grep -q "localAdminContext" "$LOGIN_ACTION" && grep -q "createPasswordSession" "$LOGIN_ACTION"; then
  pass "Login action contains Local Admin password authentication ($LOGIN_ACTION)"
else
  fail "Login action is missing Local Admin password authentication logic ($LOGIN_ACTION)"
fi

# 3b. Login Page (app/routes/auth/login/page.tsx)
LOGIN_PAGE="app/routes/auth/login/page.tsx"
if grep -q "loginMethod" "$LOGIN_PAGE" && grep -q "name=\"password\"" "$LOGIN_PAGE" && grep -q "isHydrated" "$LOGIN_PAGE"; then
  pass "Login page contains Local Admin password UI ($LOGIN_PAGE)"
else
  fail "Login page is missing Local Admin password UI ($LOGIN_PAGE)"
fi

# 3c. Context Container (app/server/context.ts)
CONTEXT="app/server/context.ts"
if grep -q "localAdminContext" "$CONTEXT" && grep -q "buildLocalAdmin" "$CONTEXT" && grep -q "path: config.server.base_path" "$CONTEXT"; then
  pass "Context container exposes localAdminContext and base_path cookie scoping ($CONTEXT)"
else
  fail "Context container is missing localAdminContext or base_path cookie scoping ($CONTEXT)"
fi

# 3d. Database Schema (app/server/db/schema.ts)
DB_SCHEMA="app/server/db/schema.ts"
if grep -q "authSessions" "$DB_SCHEMA" && grep -q "'password'" "$DB_SCHEMA"; then
  pass "Database schema supports password sessions ($DB_SCHEMA)"
else
  fail "Database schema is missing password session support ($DB_SCHEMA)"
fi

# 3e. Auth Service (app/server/web/auth.ts)
AUTH_SERVICE="app/server/web/auth.ts"
if grep -q "createPasswordSession" "$AUTH_SERVICE" && grep -q "invalidatePasswordSessions" "$AUTH_SERVICE"; then
  pass "Auth service provides password session operations ($AUTH_SERVICE)"
else
  fail "Auth service is missing password session operations ($AUTH_SERVICE)"
fi

# 3f. Resource annotations (custom Groups and Notes)
ANNOTATIONS_SERVICE="app/server/annotations.ts"
if grep -q "resourceAnnotations" "$ANNOTATIONS_SERVICE" && grep -q "listGroups" "$ANNOTATIONS_SERVICE"; then
  pass "Annotation service provides custom group and note persistence ($ANNOTATIONS_SERVICE)"
else
  fail "Annotation service is missing custom group/note persistence ($ANNOTATIONS_SERVICE)"
fi

ANNOTATIONS_UTILS="app/utils/annotations.ts"
if grep -q "normalizeAnnotationInput" "$ANNOTATIONS_UTILS" && grep -q "resolveMachineAnnotation" "$ANNOTATIONS_UTILS"; then
  pass "Annotation utilities provide validation and machine group inheritance ($ANNOTATIONS_UTILS)"
else
  fail "Annotation utilities are missing validation or machine group inheritance ($ANNOTATIONS_UTILS)"
fi

DB_SCHEMA_ANNOTATIONS="app/server/db/schema.ts"
if grep -q "resource_annotations" "$DB_SCHEMA_ANNOTATIONS" && grep -q "resourceAnnotations" "$DB_SCHEMA_ANNOTATIONS" && grep -q "display_name" "$DB_SCHEMA_ANNOTATIONS"; then
  pass "Database schema supports resource annotations and user profile overrides ($DB_SCHEMA_ANNOTATIONS)"
else
  fail "Database schema is missing resource annotation or user profile override support ($DB_SCHEMA_ANNOTATIONS)"
fi

CONTEXT_ANNOTATIONS="app/server/context.ts"
if grep -q "annotationsContext" "$CONTEXT_ANNOTATIONS" && grep -q "createAnnotationService" "$CONTEXT_ANNOTATIONS"; then
  pass "Context container exposes annotationsContext ($CONTEXT_ANNOTATIONS)"
else
  fail "Context container is missing annotationsContext ($CONTEXT_ANNOTATIONS)"
fi

MACHINE_ACTIONS="app/routes/machines/machine-actions.ts"
if grep -q "update_metadata" "$MACHINE_ACTIONS" && grep -q 'annotations.remove("machine"' "$MACHINE_ACTIONS"; then
  pass "Machine actions support annotation updates and cleanup ($MACHINE_ACTIONS)"
else
  fail "Machine actions are missing annotation updates or cleanup ($MACHINE_ACTIONS)"
fi

USER_ACTIONS="app/routes/users/user-actions.ts"
if grep -q "update_metadata" "$USER_ACTIONS" && grep -q 'annotations.remove("headscale_user"' "$USER_ACTIONS"; then
  pass "User actions support annotation updates and cleanup ($USER_ACTIONS)"
else
  fail "User actions are missing annotation updates or cleanup ($USER_ACTIONS)"
fi

if grep -q "edit: {" "$USER_ACTIONS" && grep -q "display_name" "$USER_ACTIONS"; then
  pass "User actions support editing usernames, display names, emails, and groups ($USER_ACTIONS)"
else
  fail "User actions are missing the edit intent ($USER_ACTIONS)"
fi

if grep -q 'intent="edit"' app/routes/users/dialogs/edit-user.tsx && grep -q "display_name" app/routes/users/dialogs/edit-user.tsx; then
  pass "Unlinked Headscale users have an Edit dialog"
else
  fail "Unlinked Headscale users are missing the Edit dialog"
fi

if grep -q "annotation?.displayName" app/routes/users/overview.tsx && grep -q "annotation?.email" app/routes/users/overview.tsx; then
  pass "Users overview applies display name and email overrides"
else
  fail "Users overview is missing display name or email overrides"
fi

if grep -q "resolveMachineAnnotation" app/routes/machines/overview.tsx && grep -q "filterGroup" app/routes/machines/overview.tsx; then
  pass "Machines overview loads inherited groups and group filter"
else
  fail "Machines overview is missing inherited groups or group filter"
fi

if grep -q "filterGroup" app/routes/users/overview.tsx && grep -q "MetadataDialog" app/routes/users/components/headscale-user-row.tsx; then
  pass "Users overview keeps group filter and unlinked user annotation controls"
else
  fail "Users overview is missing group filter or unlinked user annotation controls"
fi

# 3g. Pending registration approval
PENDING_ACTION="app/routes/api/registrations.ts"
if grep -q "pendingRegistrationsResource" "$PENDING_ACTION" && grep -q "api.auth.register" "$PENDING_ACTION" && grep -q "api.auth.reject" "$PENDING_ACTION"; then
  pass "Pending registration action accepts and rejects requests ($PENDING_ACTION)"
else
  fail "Pending registration action is missing accept/reject wiring ($PENDING_ACTION)"
fi

PENDING_POPUP="app/layout/pending-registrations.tsx"
if grep -q "Incoming authentication" "$PENDING_POPUP" && grep -q "/api/registrations" "$PENDING_POPUP"; then
  pass "Pending registration popup renders and submits to the action ($PENDING_POPUP)"
else
  fail "Pending registration popup is missing its content or action target ($PENDING_POPUP)"
fi

LIVE_STORE="app/server/headscale/live-store.ts"
if grep -q "pendingRegistrationsResource" "$LIVE_STORE"; then
  pass "Live store polls pending registrations ($LIVE_STORE)"
else
  fail "Live store is missing the pending registrations resource ($LIVE_STORE)"
fi

AUTH_API="app/server/headscale/api/resources/auth.ts"
if grep -q "v1/auth/pending" "$AUTH_API" && grep -q "listPending" "$AUTH_API"; then
  pass "Auth API client lists pending registrations ($AUTH_API)"
else
  fail "Auth API client is missing pending registration support ($AUTH_API)"
fi

CAPABILITIES="app/server/headscale/api/capabilities.ts"
if grep -q "pendingRegistrationsSupported" "$CAPABILITIES"; then
  pass "Capabilities track pending registration support ($CAPABILITIES)"
else
  fail "Capabilities are missing pendingRegistrationsSupported ($CAPABILITIES)"
fi

LIVE_ROUTE="app/routes/util/live.ts"
if grep -q "Sending SSE event" "$LIVE_ROUTE"; then
  pass "SSE endpoint logs every event ($LIVE_ROUTE)"
else
  fail "SSE endpoint is missing event logging ($LIVE_ROUTE)"
fi

LIVE_DATA="app/utils/live-data.tsx"
if grep -q "needsRevalidateRef" "$LIVE_DATA" && grep -q "hasConnectedRef" "$LIVE_DATA"; then
  pass "Live data defers revalidation and catches up on reconnect ($LIVE_DATA)"
else
  fail "Live data is missing deferred revalidation or reconnect catch-up ($LIVE_DATA)"
fi

# 3h. Pending route approval
ROUTES_ACTION="app/routes/api/routes.ts"
if grep -q "pendingRoutesResource" "$ROUTES_ACTION" && grep -q "api.nodes.approveRoutes" "$ROUTES_ACTION" && grep -q "rejectedRoutes.reject" "$ROUTES_ACTION"; then
  pass "Pending route action accepts and rejects routes ($ROUTES_ACTION)"
else
  fail "Pending route action is missing accept/reject wiring ($ROUTES_ACTION)"
fi

ROUTES_POPUP="app/layout/pending-routes.tsx"
if grep -q "Incoming route advertisement" "$ROUTES_POPUP" && grep -q "/api/routes" "$ROUTES_POPUP"; then
  pass "Pending route popup renders and submits to the action ($ROUTES_POPUP)"
else
  fail "Pending route popup is missing its content or action target ($ROUTES_POPUP)"
fi

REJECTED_ROUTES="app/server/rejected-routes.ts"
if grep -q "rejectedRoutes" "$REJECTED_ROUTES" && grep -q "routeKey" "$REJECTED_ROUTES"; then
  pass "Rejected route service persists rejections ($REJECTED_ROUTES)"
else
  fail "Rejected route service is missing persistence ($REJECTED_ROUTES)"
fi

ROUTES_LIVE_STORE="app/server/headscale/live-store.ts"
if grep -q "pendingRoutesResource" "$ROUTES_LIVE_STORE"; then
  pass "Live store polls pending routes ($ROUTES_LIVE_STORE)"
else
  fail "Live store is missing the pending routes resource ($ROUTES_LIVE_STORE)"
fi

ROUTES_API="app/server/headscale/api/resources/nodes.ts"
if grep -q "v1/node/routes/pending" "$ROUTES_API" && grep -q "listPendingRoutes" "$ROUTES_API"; then
  pass "Node API client lists pending routes ($ROUTES_API)"
else
  fail "Node API client is missing pending route support ($ROUTES_API)"
fi

CONTEXT_ROUTES="app/server/context.ts"
if grep -q "pendingRoutesResource" "$CONTEXT_ROUTES" && grep -q "rejectedRoutesContext" "$CONTEXT_ROUTES"; then
  pass "Context registers pending routes resource and rejected routes ($CONTEXT_ROUTES)"
else
  fail "Context is missing pending routes resource or rejected routes ($CONTEXT_ROUTES)"
fi

# 3i. Profile settings persistence
SETTINGS_SERVICE="app/server/headplane-settings.ts"
if grep -q "createHeadplaneSettingsService" "$SETTINGS_SERVICE" && grep -q "resolveHeadplaneSettings" "$SETTINGS_SERVICE" && grep -q "applyHeadplaneSettingsToConfig" "$SETTINGS_SERVICE"; then
  pass "Profile settings service persists settings with config fallback ($SETTINGS_SERVICE)"
else
  fail "Profile settings service is missing persistence or fallback ($SETTINGS_SERVICE)"
fi

CONTEXT_SETTINGS="app/server/context.ts"
if grep -q "headplaneSettingsContext" "$CONTEXT_SETTINGS" && grep -q "createHeadplaneSettingsService" "$CONTEXT_SETTINGS"; then
  pass "Context exposes headplaneSettingsContext ($CONTEXT_SETTINGS)"
else
  fail "Context is missing headplaneSettingsContext ($CONTEXT_SETTINGS)"
fi

SETTINGS_ROUTE="app/routes/api/v1/headplane-settings.ts"
if grep -q "parseHeadplaneSettingsUpdate" "$SETTINGS_ROUTE" && grep -q "resolveHeadplaneSettings" "$SETTINGS_ROUTE"; then
  pass "Settings API route reads and writes the database ($SETTINGS_ROUTE)"
else
  fail "Settings API route is missing database read/write ($SETTINGS_ROUTE)"
fi

PROFILE_ROUTE="app/routes/settings/profile.tsx"
if grep -q "headplaneSettingsContext" "$PROFILE_ROUTE" && grep -q "lg:grid-cols-3" "$PROFILE_ROUTE"; then
  pass "Profile settings page uses the settings service and 3-column layout ($PROFILE_ROUTE)"
else
  fail "Profile settings page is missing the settings service or 3-column layout ($PROFILE_ROUTE)"
fi

# 3j. Machine attention, inventory export, and diagnostics
OVERVIEW_ATTENTION="app/routes/machines/overview.tsx"
if grep -q "AttentionSummary" "$OVERVIEW_ATTENTION" && grep -q "SoftwareOverview" "$OVERVIEW_ATTENTION" && grep -q "ExportMenu" "$OVERVIEW_ATTENTION"; then
  pass "Machines overview renders attention, software overview, and export ($OVERVIEW_ATTENTION)"
else
  fail "Machines overview is missing attention, software overview, or export ($OVERVIEW_ATTENTION)"
fi

MACHINE_DIAGNOSTICS="app/routes/machines/machine.tsx"
if grep -q "formatMachineDiagnostics" "$MACHINE_DIAGNOSTICS" && grep -q "copyDiagnostics" "$MACHINE_DIAGNOSTICS"; then
  pass "Machine detail page copies a diagnostic summary ($MACHINE_DIAGNOSTICS)"
else
  fail "Machine detail page is missing the diagnostics button ($MACHINE_DIAGNOSTICS)"
fi

ATTENTION_UTILS="app/utils/node-info.ts"
if grep -q "needsUpdate" "$ATTENTION_UTILS" && grep -q "isExpiringSoon" "$ATTENTION_UTILS" && grep -q "ATTENTION_MATCH" "$ATTENTION_UTILS"; then
  pass "Node info exposes machine attention helpers ($ATTENTION_UTILS)"
else
  fail "Node info is missing machine attention helpers ($ATTENTION_UTILS)"
fi

# 3k. Policy history, notifications, status page, bulk actions, and cleanup
ACL_ACTION="app/routes/acls/acl-action.ts"
if grep -q "policyHistory.record" "$ACL_ACTION" && grep -q "restore:" "$ACL_ACTION"; then
  pass "ACL action records policy history and supports restore ($ACL_ACTION)"
else
  fail "ACL action is missing policy history recording or restore ($ACL_ACTION)"
fi

ACL_OVERVIEW="app/routes/acls/overview.tsx"
if grep -q "PolicyHistory" "$ACL_OVERVIEW" && grep -q "CleanupReport" "$ACL_OVERVIEW"; then
  pass "ACL overview renders policy history and cleanup tabs ($ACL_OVERVIEW)"
else
  fail "ACL overview is missing policy history or cleanup tabs ($ACL_OVERVIEW)"
fi

CONTEXT_NOTIFICATIONS="app/server/context.ts"
if grep -q "createNotificationService" "$CONTEXT_NOTIFICATIONS" && grep -q "createPolicyHistoryService" "$CONTEXT_NOTIFICATIONS" && grep -q "notifications.start()" "$CONTEXT_NOTIFICATIONS"; then
  pass "Context wires policy history and notifications ($CONTEXT_NOTIFICATIONS)"
else
  fail "Context is missing policy history or notification wiring ($CONTEXT_NOTIFICATIONS)"
fi

MACHINE_ACTIONS_BULK="app/routes/machines/machine-actions.ts"
if grep -q "batch_approve:" "$MACHINE_ACTIONS_BULK" && grep -q "batch_approve_routes:" "$MACHINE_ACTIONS_BULK"; then
  pass "Machine actions support bulk approve and bulk route approval ($MACHINE_ACTIONS_BULK)"
else
  fail "Machine actions are missing bulk approve or bulk route approval ($MACHINE_ACTIONS_BULK)"
fi

BULK_ACTIONS="app/routes/machines/components/bulk-actions.tsx"
if grep -q "batch_approve" "$BULK_ACTIONS" && grep -q "batch_approve_routes" "$BULK_ACTIONS"; then
  pass "Bulk actions expose approve and approve routes ($BULK_ACTIONS)"
else
  fail "Bulk actions are missing approve or approve routes ($BULK_ACTIONS)"
fi

STATUS_ROUTE="app/routes/status/page.tsx"
if grep -q "isStatusTokenValid" "$STATUS_ROUTE" && grep -q "buildStatusSummary" "$STATUS_ROUTE"; then
  pass "Public status route validates its token and builds an aggregate summary ($STATUS_ROUTE)"
else
  fail "Public status route is missing token validation or summary building ($STATUS_ROUTE)"
fi

# 4. Check Build Defines (vite.config.ts)
VITE_CONFIG="vite.config.ts"
if grep -q "__COMMIT_HASH__" "$VITE_CONFIG" && grep -q "__BUILD_TIME__" "$VITE_CONFIG"; then
  pass "Vite config contains fork build defines ($VITE_CONFIG)"
else
  fail "Vite config is missing __COMMIT_HASH__ or __BUILD_TIME__ ($VITE_CONFIG)"
fi

# 5. Check merge preservation document contract
PRESERVATION_DOC="docs/MERGE-PRESERVATION.md"
DOC_START="HEADPLANE-FORK-DOC:START"
DOC_END="HEADPLANE-FORK-DOC:END"

if [ -f "$PRESERVATION_DOC" ]; then
  doc_start_count=$(grep -Fc -- "$DOC_START" "$PRESERVATION_DOC" || true)
  doc_end_count=$(grep -Fc -- "$DOC_END" "$PRESERVATION_DOC" || true)
  doc_start_line=$(awk -v marker="$DOC_START" 'index($0, marker) { print NR; exit }' "$PRESERVATION_DOC")
  doc_end_line=$(awk -v marker="$DOC_END" 'index($0, marker) { print NR; exit }' "$PRESERVATION_DOC")

  if [ "$doc_start_count" -eq 1 ] && [ "$doc_end_count" -eq 1 ] && [ -n "$doc_start_line" ] && [ -n "$doc_end_line" ] && [ "$doc_start_line" -lt "$doc_end_line" ]; then
    pass "Merge preservation document has ordered start/end markers ($PRESERVATION_DOC)"

    protected_doc=$(awk -v start="$DOC_START" -v end="$DOC_END" '
      index($0, start) { inside = 1; next }
      index($0, end) { inside = 0 }
      inside { print }
    ' "$PRESERVATION_DOC")

    feature_entries=(
      "update-check|app/update-check/"
      "qr-scanner|app/components/qr-scanner/"
      "local-admin|app/server/auth/local-admin.ts"
      "docs|CODE_GRAPH.md"
      "navigation|/routes"
      "ui-components|empty-state.tsx"
      "design-system|Semantic color tokens"
      "backend|/api/admin/server-info"
      "agent|Fault tolerance and retry logic;assertTagInPolicy"
      "build-defines|__COMMIT_HASH__;__BUILD_TIME__"
      "custom-groups-notes|resource_annotations;resolveMachineAnnotation;update_metadata;edit-user.tsx;display_name;20261220000000_add_user_profile_annotations"
      "pending-registrations|app/routes/api/registrations.ts;app/layout/pending-registrations.tsx;pendingRegistrationsResource;Incoming authentication;v1/auth/pending;app/routes/util/live.ts;app/utils/live-data.tsx;Sending SSE event;needsRevalidateRef"
      "pending-routes|app/routes/api/routes.ts;app/layout/pending-routes.tsx;pendingRoutesResource;Incoming route advertisement;v1/node/routes/pending;rejected_routes;machine.route_reject"
      "profile-settings|app/server/headplane-settings.ts;headplane_settings;resolveHeadplaneSettings;20261231000000_add_headplane_settings;headplaneSettingsContext"
      "machine-attention|app/utils/node-info.ts;app/utils/machine-overview.ts;app/utils/machine-export.ts;app/utils/machine-diagnostics.ts;app/components/tags/Attention.tsx;attention-summary.tsx;software-overview.tsx;export-menu.tsx"
      "medium-value-lightweight|app/server/policy-history.ts;app/server/notifications.ts;app/server/status-page.ts;app/utils/status-page.ts;app/utils/cleanup.ts;app/routes/status/page.tsx;policy_history;notification_state;batch_approve;batch_approve_routes;status_page;notifications"
    )

    for entry in "${feature_entries[@]}"; do
      feature_id="${entry%%|*}"
      feature_tokens="${entry#*|}"
      start_marker="HEADPLANE-FORK-FEATURE:START $feature_id"
      end_marker="HEADPLANE-FORK-FEATURE:END $feature_id"
      start_count=$(grep -Fc -- "$start_marker" <<< "$protected_doc" || true)
      end_count=$(grep -Fc -- "$end_marker" <<< "$protected_doc" || true)
      start_line=$(awk -v marker="$start_marker" '
        !found && index($0, marker) { print NR; found = 1 }
      ' <<< "$protected_doc")
      end_line=$(awk -v marker="$end_marker" '
        !found && index($0, marker) { print NR; found = 1 }
      ' <<< "$protected_doc")
      feature_block=$(awk -v start="$start_marker" -v end="$end_marker" '
        index($0, start) { inside = 1; next }
        index($0, end) { inside = 0 }
        inside { print }
      ' <<< "$protected_doc")

      tokens_ok=1
      IFS=';' read -ra required_tokens <<< "$feature_tokens"
      for token in "${required_tokens[@]}"; do
        if [[ "$feature_block" != *"$token"* ]]; then
          tokens_ok=0
        fi
      done

      if [ "$start_count" -eq 1 ] && [ "$end_count" -eq 1 ] && [ -n "$start_line" ] && [ -n "$end_line" ] && [ "$start_line" -lt "$end_line" ] && [ -n "$feature_block" ] && [ "$tokens_ok" -eq 1 ]; then
        pass "Merge preservation feature block is intact: $feature_id"
      else
        fail "Merge preservation feature block is missing or incomplete: $feature_id"
      fi
    done

    feature_heading_count=$(awk '
      /^## Protected Features and Components/ { in_section = 1; next }
      /^## / { in_section = 0 }
      in_section && /^### / { count++ }
      END { print count + 0 }
    ' <<< "$protected_doc")
    feature_marker_count=$(grep -Fc "HEADPLANE-FORK-FEATURE:START " <<< "$protected_doc" || true)
    if [ "$feature_heading_count" -eq "$feature_marker_count" ]; then
      pass "Every protected feature heading has a marker block"
    else
      fail "Protected feature headings ($feature_heading_count) do not match marker blocks ($feature_marker_count)"
    fi
  else
    fail "Merge preservation document markers are missing, duplicated, or out of order ($PRESERVATION_DOC)"
  fi
else
  fail "Merge preservation document missing: $PRESERVATION_DOC"
fi

if [ "$FAILED" -eq 1 ]; then
  echo ""
  echo "🚨 Fork feature preservation check FAILED!" >&2
  echo "   Refer to docs/MERGE-PRESERVATION.md for restoration instructions." >&2
  exit 1
fi

echo ""
echo "🎉 All fork-specific features and integration points verified successfully."
exit 0
