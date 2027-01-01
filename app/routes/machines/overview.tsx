import { Info, QrCode } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router";

import Code from "~/components/code";
import EmptyState from "~/components/empty-state";
import Link from "~/components/link";
import PageError from "~/components/page-error";
import { SortHeader } from "~/components/table";
import Tooltip from "~/components/tooltip";
import {
  agentsContext,
  annotationsContext,
  appConfigContext,
  authContext,
  headscaleConfigContext,
  headscaleContext,
  headscaleLiveStoreContext,
  requestApiContext,
} from "~/server/context";
import { nodesResource, usersResource } from "~/server/headscale/live-store";
import { latestTailscaleVersion } from "~/server/tailscale-release";
import { Capabilities } from "~/server/web/roles";
import {
  resolveHeadscaleUser,
  resolveMachineAnnotation,
  type ResourceAnnotation,
} from "~/utils/annotations";
import cn from "~/utils/cn";
import { formatOS } from "~/utils/host-info";
import {
  ATTENTION_MATCH,
  extractTagOwnerTags,
  isNoExpiry,
  mapNodes,
  sortAssignableTags,
  type PopulatedNode,
} from "~/utils/node-info";
import { getUserDisplayNameOrUsername, isTaggedDevicesUser } from "~/utils/user";

import type { Route } from "./+types/overview";
import AttentionSummary from "./components/attention-summary";
import BulkActions from "./components/bulk-actions";
import ExportMenu from "./components/export-menu";
import { MachineFilters } from "./components/machine-filters";
import MachineRow from "./components/machine-row";
import { MachineSearch } from "./components/machine-search";
import SoftwareOverview from "./components/software-overview";
import NewMachine from "./dialogs/new";
import { useMachineFilterParams } from "./hooks/use-machine-filter-params";
import { machineAction } from "./machine-actions";

export async function loader({ request, context }: Route.LoaderArgs) {
  const agentsFeature = context.get(agentsContext);
  const auth = context.get(authContext);
  const config = context.get(appConfigContext);
  const getRequestApi = context.get(requestApiContext);
  const headscale = context.get(headscaleContext);
  const headscaleConfig = context.get(headscaleConfigContext);
  const headscaleLiveStore = context.get(headscaleLiveStoreContext);

  const principal = await auth.require(request);

  if (!auth.can(principal, Capabilities.read_machines)) {
    throw new Error(
      "You do not have permission to view this page. Please contact your administrator.",
    );
  }

  const writablePermission = auth.can(principal, Capabilities.write_machines);

  let nodes;
  let users;
  try {
    const { api } = await getRequestApi(request);
    const [nodesSnap, usersSnap] = await Promise.all([
      headscaleLiveStore.get(nodesResource, api),
      headscaleLiveStore.get(usersResource, api),
    ]);
    nodes = nodesSnap.data;
    users = usersSnap.data;
  } catch (_error) {
    throw new Error(
      "Unable to load machines from Headscale. Please check that Headscale is running and accessible.",
    );
  }

  const magic = headscaleConfig.getMagicDNSBaseDomain();
  const annotationService = context.get(annotationsContext);
  const [nodeAnnotations, userAnnotations, existingGroups] = await Promise.all([
    annotationService.list("machine"),
    annotationService.list("headscale_user"),
    annotationService.listGroups(),
  ]);
  const annotations: Record<string, ResourceAnnotation> = Object.fromEntries(nodeAnnotations);
  const usersById = new Map(users.map((user) => [user.id, user]));
  nodes = nodes.map((node) => {
    if (!node.user) return node;
    const owner = resolveHeadscaleUser(
      node.user,
      usersById.get(node.user.id),
      userAnnotations.get(node.user.id),
    );
    return owner === node.user ? node : { ...node, user: owner };
  });
  for (const node of nodes) {
    const ownerGroups =
      node.user && !isTaggedDevicesUser(node.user)
        ? userAnnotations.get(node.user.id)?.groups
        : undefined;
    const annotation = resolveMachineAnnotation(nodeAnnotations.get(node.id), ownerGroups);
    if (annotation) {
      annotations[node.id] = annotation;
    } else {
      delete annotations[node.id];
    }
  }

  const agents = agentsFeature.state === "enabled" ? agentsFeature.value : undefined;
  let stats;
  let policy;

  try {
    const { api } = await getRequestApi(request);
    const [statsResult, policyResult] = await Promise.allSettled([
      agents?.lookup(nodes.map((node) => node.nodeKey)),
      api.policy.get(),
    ]);
    stats = statsResult.status === "fulfilled" ? statsResult.value : undefined;
    policy = policyResult.status === "fulfilled" ? policyResult.value.policy : undefined;
  } catch (_error) {
    // Agent stats and policy are optional; continue without them if they fail
    stats = undefined;
    policy = undefined;
  }

  const populatedNodes = mapNodes(nodes, stats);
  const supportsNodeOwnerChange = !headscale.capabilities.nodeOwnerIsImmutable;
  const supportsDisablingKeyExpiry = headscale.capabilities.keyExpiryCanBeDisabled;
  const agentSync = agents?.lastSync();

  return {
    agent: agentSync
      ? {
          syncedAt: agentSync.syncedAt?.toISOString() ?? null,
          nodeCount: agentSync.nodeCount,
          nodeKey: agents?.agentNodeKey(),
        }
      : undefined,
    access: Object.fromEntries(nodes.map((node) => [node.id, auth.nodeAccess(principal, node)])),
    annotations,
    existingGroups,
    existingTags: sortAssignableTags(nodes, policy),
    latestVersion: agents ? latestTailscaleVersion() : undefined,
    // `undefined` keeps the tag dialog from flagging every tag as undeclared.
    policyTags: extractTagOwnerTags(policy),
    magic,
    nodes,
    populatedNodes,
    publicServer: config.headscale.public_url,
    server: config.headscale.url,
    supportsNodeOwnerChange: supportsNodeOwnerChange,
    supportsDisablingKeyExpiry: supportsDisablingKeyExpiry,
    users,
    writable: writablePermission,
  };
}

export const action = machineAction;

type SortField = "displayName" | "name" | "ip" | "version" | "groups" | "note" | "lastSeen";

const STATUS_MATCH: Record<string, (n: PopulatedNode) => boolean> = {
  online: (n) => n.online && !n.expired,
  offline: (n) => !n.online && !n.expired,
  expired: (n) => n.expired,
};

const ROUTE_MATCH: Record<string, (n: PopulatedNode) => boolean> = {
  "exit-node": (n) => n.customRouting.exitRoutes.length > 0,
  subnet: (n) =>
    n.customRouting.subnetApprovedRoutes.length > 0 ||
    n.customRouting.subnetWaitingRoutes.length > 0,
};

const EXPIRY_MATCH: Record<string, (n: PopulatedNode) => boolean> = {
  expired: (n) => n.expired,
  expiring: (n) => !n.expired && !isNoExpiry(n.expiry),
  never: (n) => isNoExpiry(n.expiry),
};

export default function Page({ loaderData }: Route.ComponentProps) {
  const { key } = useLocation();
  const [searchParams] = useSearchParams();
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // What was typed since the last navigation wins over the router's URL.
  const [typed, setTyped] = useState<{ key: string; query: string }>();
  const searchQuery = typed?.key === key ? typed.query : (searchParams.get("q") ?? "");
  const {
    filterUser,
    filterTag,
    filterGroup,
    filterStatus,
    filterRoute,
    filterOS,
    filterExpiry,
    filterAttention,
    hasActiveFilters,
    setParam,
    clearFilters,
  } = useMachineFilterParams();

  // Navigating on each keystroke would reload the list and cancel live updates.
  function search(query: string) {
    setTyped({ key, query });

    const url = new URL(window.location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url);
  }

  const filteredAndSortedNodes = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    let nodes = loaderData.populatedNodes.filter(
      (node) =>
        (!query ||
          node.givenName.toLowerCase().includes(query) ||
          node.ipAddresses.some((ip) => ip.toLowerCase().includes(query))) &&
        (filterUser === null ||
          (filterUser === "tag-owned" ? !node.user : node.user?.name === filterUser)) &&
        (filterTag === null ||
          (filterTag === "untagged" ? node.tags.length === 0 : node.tags.includes(filterTag))) &&
        (filterGroup === null ||
          (loaderData.annotations[node.id]?.groups.includes(filterGroup) ?? false)) &&
        (filterStatus === null || STATUS_MATCH[filterStatus](node)) &&
        (filterRoute === null || ROUTE_MATCH[filterRoute](node)) &&
        (filterOS === null || formatOS(node.hostInfo?.OS) === filterOS) &&
        (filterExpiry === null || EXPIRY_MATCH[filterExpiry](node)) &&
        (filterAttention === null ||
          ATTENTION_MATCH[filterAttention](node, loaderData.latestVersion)),
    );

    nodes = [...nodes].toSorted((a, b) => {
      let comparison = 0;

      switch (sortField) {
        case "displayName": {
          const displayNameA = a.user ? getUserDisplayNameOrUsername(a.user) : "Tag-owned";
          const displayNameB = b.user ? getUserDisplayNameOrUsername(b.user) : "Tag-owned";
          comparison = displayNameA.localeCompare(displayNameB);
          break;
        }
        case "name": {
          comparison = a.givenName.localeCompare(b.givenName);
          break;
        }
        case "ip": {
          const getIPv4 = (addresses: string[]) =>
            addresses.find((ip) => !ip.includes(":")) || addresses[0] || "";
          const ipA = getIPv4(a.ipAddresses);
          const ipB = getIPv4(b.ipAddresses);

          if (!ipA.includes(":") && !ipB.includes(":")) {
            const octetsA = ipA.split(".").map(Number);
            const octetsB = ipB.split(".").map(Number);
            for (let i = 0; i < 4; i++) {
              if (octetsA[i] !== octetsB[i]) {
                comparison = octetsA[i] - octetsB[i];
                break;
              }
            }
          } else {
            comparison = ipA.localeCompare(ipB);
          }
          break;
        }
        case "version": {
          const versionA = a.hostInfo?.IPNVersion?.split("-")[0] || "0";
          const versionB = b.hostInfo?.IPNVersion?.split("-")[0] || "0";
          const partsA = versionA.split(".").map(Number);
          const partsB = versionB.split(".").map(Number);
          const maxLen = Math.max(partsA.length, partsB.length);

          for (let i = 0; i < maxLen; i++) {
            const segA = partsA[i] || 0;
            const segB = partsB[i] || 0;
            if (segA !== segB) {
              comparison = segA - segB;
              break;
            }
          }
          break;
        }
        case "groups": {
          const groupsA = loaderData.annotations[a.id]?.groups ?? [];
          const groupsB = loaderData.annotations[b.id]?.groups ?? [];
          comparison = groupsA.toSorted().join(", ").localeCompare(groupsB.toSorted().join(", "));
          break;
        }
        case "note": {
          comparison = (loaderData.annotations[a.id]?.note ?? "").localeCompare(
            loaderData.annotations[b.id]?.note ?? "",
          );
          break;
        }
        case "lastSeen": {
          if (a.online !== b.online) {
            comparison = a.online ? 1 : -1;
            break;
          }
          comparison = new Date(a.lastSeen).getTime() - new Date(b.lastSeen).getTime();
          break;
        }
      }

      return sortDirection === "asc" ? comparison : -comparison;
    });

    return nodes;
  }, [
    loaderData.populatedNodes,
    loaderData.annotations,
    searchQuery,
    filterUser,
    filterTag,
    filterGroup,
    filterStatus,
    filterRoute,
    filterOS,
    filterExpiry,
    filterAttention,
    sortField,
    sortDirection,
  ]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    setSelectedIds((prev) => {
      const visibleIds = filteredAndSortedNodes.map((n) => n.id);
      const allSelected = visibleIds.every((id) => prev.has(id));
      const next = new Set(prev);
      if (allSelected) {
        for (const id of visibleIds) {
          next.delete(id);
        }
      } else {
        for (const id of visibleIds) {
          next.add(id);
        }
      }
      return next;
    });
  }, [filteredAndSortedNodes]);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const selectedNodes = useMemo(
    () => loaderData.populatedNodes.filter((node) => selectedIds.has(node.id)),
    [loaderData.populatedNodes, selectedIds],
  );
  const canApprove = selectedNodes.some((node) => node.approved === false);
  const canApproveRoutes = selectedNodes.some((node) =>
    node.availableRoutes.some((route) => !node.approvedRoutes.includes(route)),
  );

  // Deleted machines drop out of the list; don't keep them selected.
  useEffect(() => {
    const visible = new Set(filteredAndSortedNodes.map((n) => n.id));
    setSelectedIds((prev) => {
      const next = new Set([...prev].filter((id) => visible.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [filteredAndSortedNodes]);

  // Drop the selection whenever the visible set changes so a bulk action can
  // never silently apply to machines the user can no longer see.
  useEffect(() => {
    setSelectedIds(new Set());
  }, [
    searchQuery,
    filterUser,
    filterTag,
    filterGroup,
    filterStatus,
    filterRoute,
    filterOS,
    filterExpiry,
    filterAttention,
  ]);

  const scanQRClassName = cn(
    "inline-flex w-fit items-center justify-center gap-2 rounded-md px-3.5 py-2 text-sm",
    "transition-colors duration-100 active:scale-[0.98]",
    "focus:outline-hidden focus:ring-2 focus:ring-accent/40 focus:ring-offset-1",
    "dark:focus:ring-accent/40 dark:focus:ring-offset-canvas",
    "border border-line bg-surface font-medium hover:bg-subtle",
    "dark:border-line-strong dark:bg-raised/50 dark:hover:bg-hover",
    !loaderData.writable && "pointer-events-none opacity-50",
  );

  // Handle empty state: no machines at all
  if (loaderData.populatedNodes.length === 0) {
    return (
      <>
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col">
            <h1 className="mb-2 text-2xl font-medium">Machines</h1>
            <p>
              Manage the devices connected to your Tailnet.{" "}
              <Link external styled to="https://tailscale.com/kb/1372/manage-devices">
                Learn more
              </Link>
            </p>
          </div>
          <div className="flex gap-3">
            <Link to="/machines/scan-qr" className={scanQRClassName}>
              <QrCode className="h-4 w-4" />
              Scan QR
            </Link>
            <NewMachine
              canRegister={loaderData.writable}
              server={loaderData.publicServer ?? loaderData.server}
              users={loaderData.users}
            />
          </div>
        </div>
        <EmptyState
          title="No machines yet"
          description="Connect your first device to get started. You can register a machine using a pre-authenticated key or the standard registration flow."
          secondaryAction={{
            label: "Learn More",
            onClick: () => window.open("https://tailscale.com/kb/1017/install", "_blank"),
            variant: "ghost",
          }}
        />
      </>
    );
  }

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col">
          <h1 className="mb-2 text-2xl font-medium">Machines</h1>
          <p>
            Manage the devices connected to your Tailnet.{" "}
            <Link external styled to="https://tailscale.com/kb/1372/manage-devices">
              Learn more
            </Link>
          </p>
        </div>
        <div className="flex gap-3">
          <ExportMenu annotations={loaderData.annotations} nodes={filteredAndSortedNodes} />
          <Link to="/machines/scan-qr" className={scanQRClassName}>
            <QrCode className="h-4 w-4" />
            Scan QR
          </Link>
          <NewMachine
            canRegister={loaderData.writable}
            server={loaderData.publicServer ?? loaderData.server}
            users={loaderData.users}
          />
        </div>
      </div>
      <AttentionSummary
        active={filterAttention}
        latestVersion={loaderData.latestVersion}
        nodes={loaderData.populatedNodes}
        onSelect={(filter) => setParam("attention", filter)}
      />
      <SoftwareOverview
        latestVersion={loaderData.latestVersion}
        nodes={loaderData.populatedNodes}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <MachineSearch initialQuery={searchQuery} key={key} onSearch={search} />
        <MachineFilters
          groups={loaderData.existingGroups}
          populatedNodes={loaderData.populatedNodes}
          users={loaderData.users}
        />
        <span className="text-faint ml-auto text-sm whitespace-nowrap">
          {searchQuery || hasActiveFilters
            ? `Showing ${filteredAndSortedNodes.length} of ${loaderData.populatedNodes.length} machines`
            : `${loaderData.populatedNodes.length} machines`}
        </span>
      </div>
      <BulkActions
        canApprove={canApprove}
        canApproveRoutes={canApproveRoutes}
        existingTags={loaderData.existingTags}
        onClear={clearSelection}
        policyTags={loaderData.policyTags}
        selectedIds={Array.from(selectedIds)}
        writable={loaderData.writable}
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-160 table-auto rounded-lg">
          <thead className="text-muted">
            <tr className="px-0.5 text-left">
              <th className="w-10 pb-2">
                <input
                  aria-label="Select all machines"
                  checked={
                    filteredAndSortedNodes.length > 0 &&
                    filteredAndSortedNodes.every((n) => selectedIds.has(n.id))
                  }
                  className="border-line-strong text-accent focus:ring-accent/40 dark:bg-surface h-4 w-4 cursor-pointer rounded"
                  onChange={toggleSelectAll}
                  type="checkbox"
                />
              </th>
              <SortHeader
                className="h-auto px-0 pb-2 text-xs font-bold uppercase"
                field="displayName"
                onSort={handleSort}
                sortDirection={sortDirection}
                sortField={sortField}
              >
                Display Name
              </SortHeader>
              <SortHeader
                className="h-auto px-0 pb-2 text-xs font-bold uppercase"
                field="name"
                onSort={handleSort}
                sortDirection={sortDirection}
                sortField={sortField}
              >
                Name
              </SortHeader>
              <SortHeader
                className="h-auto w-1/4 px-0 pb-2 text-xs font-bold uppercase"
                field="ip"
                onSort={handleSort}
                sortDirection={sortDirection}
                sortField={sortField}
                suffix={
                  loaderData.magic ? (
                    <span className="ml-1 inline-flex align-middle">
                      <Tooltip
                        content={
                          <span className="font-normal">
                            Since MagicDNS is enabled, you can access devices based on their name
                            and also at{" "}
                            <Code>
                              [name].
                              {loaderData.magic}
                            </Code>
                          </span>
                        }
                      >
                        <Info className="h-4 w-4" />
                      </Tooltip>
                    </span>
                  ) : undefined
                }
              >
                Addresses
              </SortHeader>
              {/* We only want to show the version column if there are agents */}
              {loaderData.agent !== undefined ? (
                <SortHeader
                  className="h-auto px-0 pb-2 text-xs font-bold uppercase"
                  field="version"
                  onSort={handleSort}
                  sortDirection={sortDirection}
                  sortField={sortField}
                >
                  Version
                </SortHeader>
              ) : undefined}
              <SortHeader
                className="h-auto px-0 pb-2 text-xs font-bold uppercase"
                field="groups"
                onSort={handleSort}
                sortDirection={sortDirection}
                sortField={sortField}
              >
                Groups
              </SortHeader>
              <SortHeader
                className="h-auto px-0 pb-2 text-xs font-bold uppercase"
                field="note"
                onSort={handleSort}
                sortDirection={sortDirection}
                sortField={sortField}
              >
                Note
              </SortHeader>
              <SortHeader
                className="h-auto px-0 pb-2 text-xs font-bold uppercase"
                field="lastSeen"
                onSort={handleSort}
                sortDirection={sortDirection}
                sortField={sortField}
              >
                Last Seen
              </SortHeader>
              <th className="w-12 pb-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className={cn("divide-y divide-line align-top", "border-t border-line")}>
            {filteredAndSortedNodes.length === 0 ? (
              <tr>
                <td colSpan={loaderData.agent !== undefined ? 9 : 8}>
                  <EmptyState
                    variant="filtered"
                    title="No machines found"
                    description="No machines match your current search or filter criteria. Try adjusting your filters or clearing the search."
                    action={{
                      label: "Clear Filters",
                      onClick: () => {
                        search("");
                        clearFilters();
                      },
                      variant: "light",
                    }}
                  />
                </td>
              </tr>
            ) : (
              filteredAndSortedNodes.map((node) => (
                <MachineRow
                  annotation={loaderData.annotations[node.id]}
                  existingGroups={loaderData.existingGroups}
                  existingTags={loaderData.existingTags}
                  isAgent={
                    loaderData.agent !== undefined
                      ? node.nodeKey === loaderData.agent.nodeKey
                      : undefined
                  }
                  access={loaderData.access[node.id] ?? "none"}
                  isSelected={selectedIds.has(node.id)}
                  key={node.id}
                  latestVersion={loaderData.latestVersion}
                  magic={loaderData.magic}
                  node={node}
                  onToggleSelect={toggleSelect}
                  policyTags={loaderData.policyTags}
                  supportsNodeOwnerChange={loaderData.supportsNodeOwnerChange}
                  supportsDisablingKeyExpiry={loaderData.supportsDisablingKeyExpiry}
                  users={loaderData.users}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <PageError error={error} page="Machines" />;
}
