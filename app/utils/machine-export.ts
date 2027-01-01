import type { ResourceAnnotation } from "./annotations";
import { formatOS, getTSVersion } from "./host-info";
import { isNoExpiry, type PopulatedNode } from "./node-info";
import { getUserDisplayNameOrUsername } from "./user";

export interface MachineInventoryRow {
  machine: string;
  hostname: string;
  id: string;
  owner: string;
  ownerUsername: string;
  addresses: string;
  os: string;
  version: string;
  tags: string;
  approvedRoutes: string;
  advertisedRoutes: string;
  groups: string;
  note: string;
  lastSeen: string;
  expiry: string;
  online: string;
  approved: string;
  updateAvailable: string;
  problems: string;
}

export const INVENTORY_COLUMNS: ReadonlyArray<{
  key: keyof MachineInventoryRow;
  label: string;
}> = [
  { key: "machine", label: "Machine" },
  { key: "hostname", label: "Hostname" },
  { key: "id", label: "ID" },
  { key: "owner", label: "Owner" },
  { key: "ownerUsername", label: "Owner username" },
  { key: "addresses", label: "Addresses" },
  { key: "os", label: "OS" },
  { key: "version", label: "Tailscale version" },
  { key: "tags", label: "Tags" },
  { key: "approvedRoutes", label: "Approved routes" },
  { key: "advertisedRoutes", label: "Advertised routes" },
  { key: "groups", label: "Groups" },
  { key: "note", label: "Note" },
  { key: "lastSeen", label: "Last seen" },
  { key: "expiry", label: "Key expiry" },
  { key: "online", label: "Online" },
  { key: "approved", label: "Approved" },
  { key: "updateAvailable", label: "Update available" },
  { key: "problems", label: "Problems" },
];

export function buildInventoryRows(
  nodes: PopulatedNode[],
  annotations: Record<string, ResourceAnnotation>,
): MachineInventoryRow[] {
  return nodes.map((node) => {
    const annotation = annotations[node.id];
    return {
      machine: node.givenName,
      hostname: node.name,
      id: node.id,
      owner: node.user ? getUserDisplayNameOrUsername(node.user) : "Tag-owned",
      ownerUsername: node.user?.name ?? "",
      addresses: node.ipAddresses.join("; "),
      os: node.hostInfo ? formatOS(node.hostInfo.OS) : "Unknown",
      version: node.hostInfo ? getTSVersion(node.hostInfo) : "Unknown",
      tags: node.tags.join("; "),
      approvedRoutes: node.approvedRoutes.join("; "),
      advertisedRoutes: node.availableRoutes.join("; "),
      groups: annotation?.groups.join("; ") ?? "",
      note: annotation?.note ?? "",
      lastSeen: node.lastSeen,
      expiry: isNoExpiry(node.expiry) ? "Never" : (node.expiry ?? ""),
      online: node.online ? "yes" : "no",
      approved: node.approved === undefined ? "" : node.approved ? "yes" : "no",
      updateAvailable:
        node.updateAvailable === undefined ? "" : node.updateAvailable ? "yes" : "no",
      problems: node.problems?.join("; ") ?? "",
    };
  });
}

export function toCsv(rows: MachineInventoryRow[]): string {
  const header = INVENTORY_COLUMNS.map((column) => csvCell(column.label)).join(",");
  const body = rows.map((row) =>
    INVENTORY_COLUMNS.map((column) => csvCell(row[column.key])).join(","),
  );
  return `${[header, ...body].join("\r\n")}\r\n`;
}

export function toJson(rows: MachineInventoryRow[], now = new Date()): string {
  return JSON.stringify(
    { exportedAt: now.toISOString(), count: rows.length, machines: rows },
    null,
    2,
  );
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}
