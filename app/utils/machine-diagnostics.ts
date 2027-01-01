import type { HostInfo } from "~/types";

import { getOSInfo, getTSVersion } from "./host-info";
import { isNoExpiry, type PopulatedNode } from "./node-info";
import { getUserDisplayName } from "./user";

// A summary safe to paste into an issue: no node, machine or disco keys.
export function formatMachineDiagnostics(
  node: PopulatedNode,
  stats?: Pick<HostInfo, "Endpoints">,
): string {
  const expiry = isNoExpiry(node.expiry) ? "Never" : (node.expiry ?? "Unknown");
  const updateAvailable =
    node.updateAvailable === undefined ? "unknown" : node.updateAvailable ? "yes" : "no";

  return [
    `Machine: ${node.givenName} (${node.id})`,
    `Hostname: ${node.name}`,
    `Owner: ${node.user ? getUserDisplayName(node.user) : "Tag-owned"}`,
    `Online: ${node.online && !node.expired ? "yes" : "no"}`,
    `Last seen: ${node.lastSeen}`,
    `Tailscale version: ${node.hostInfo ? getTSVersion(node.hostInfo) : "Unknown"}`,
    `OS: ${node.hostInfo ? getOSInfo(node.hostInfo) : "Unknown"}`,
    `Key expiry: ${expiry}`,
    `Update available: ${updateAvailable}`,
    `Approved routes: ${formatList(node.approvedRoutes)}`,
    `Advertised routes: ${formatList(node.availableRoutes)}`,
    `Problems: ${formatList(node.problems ?? [])}`,
    `Endpoints: ${formatList(stats?.Endpoints ?? [])}`,
  ].join("\n");
}

function formatList(values: readonly string[]): string {
  return values.length > 0 ? values.join(", ") : "none";
}
