import { describe, expect, test } from "vitest";

import type { User } from "~/types";
import { buildInventoryRows, INVENTORY_COLUMNS, toCsv, toJson } from "~/utils/machine-export";
import type { PopulatedNode } from "~/utils/node-info";

const alice: User = {
  id: "1",
  name: "alice",
  createdAt: "2026-01-01T00:00:00Z",
  displayName: "Alice A",
};

function makeNode(overrides: Partial<PopulatedNode> = {}): PopulatedNode {
  return {
    id: "7",
    machineKey: "machine:secret",
    nodeKey: "nodekey:secret",
    discoKey: "disco:secret",
    ipAddresses: ["100.64.0.7"],
    name: "edge-host",
    givenName: "edge",
    user: alice,
    lastSeen: "2026-01-01T12:00:00Z",
    expiry: "2027-01-01T00:00:00Z",
    createdAt: "2026-01-01T00:00:00Z",
    registerMethod: "REGISTER_METHOD_AUTH_KEY",
    tags: ["tag:prod"],
    online: true,
    approvedRoutes: ["10.0.0.0/24"],
    availableRoutes: ["10.0.0.0/24", "0.0.0.0/0"],
    subnetRoutes: [],
    routes: [],
    expired: false,
    customRouting: {
      exitRoutes: [],
      exitApproved: false,
      subnetApprovedRoutes: [],
      subnetWaitingRoutes: [],
    },
    ...overrides,
  };
}

describe("buildInventoryRows", () => {
  test("collects the machine owner, network, software, and annotation fields", () => {
    const [row] = buildInventoryRows([makeNode()], {
      7: { groups: ["production"], note: "Rack 3" },
    });

    expect(row).toMatchObject({
      machine: "edge",
      hostname: "edge-host",
      id: "7",
      owner: "Alice A",
      ownerUsername: "alice",
      addresses: "100.64.0.7",
      os: "Unknown",
      version: "Unknown",
      tags: "tag:prod",
      approvedRoutes: "10.0.0.0/24",
      advertisedRoutes: "10.0.0.0/24; 0.0.0.0/0",
      groups: "production",
      note: "Rack 3",
      lastSeen: "2026-01-01T12:00:00Z",
      expiry: "2027-01-01T00:00:00Z",
      online: "yes",
    });
  });

  test("reads version and OS from the v0 client info", () => {
    const [row] = buildInventoryRows(
      [makeNode({ hostInfo: { IPNVersion: "1.86.2-abc", OS: "linux" } })],
      {},
    );

    expect(row.version).toBe("1.86.2");
    expect(row.os).toBe("Linux");
  });

  test("reports unknown approval and update state as blank", () => {
    const [row] = buildInventoryRows([makeNode()], {});
    expect(row.approved).toBe("");
    expect(row.updateAvailable).toBe("");
  });

  test("reports no expiry as Never", () => {
    const [row] = buildInventoryRows([makeNode({ expiry: null })], {});
    expect(row.expiry).toBe("Never");
  });
});

describe("toCsv", () => {
  test("escapes values containing commas, quotes, and newlines", () => {
    const csv = toCsv(
      buildInventoryRows([makeNode()], {
        7: { groups: [], note: 'Rack 3, "rack A"' },
      }),
    );

    expect(csv.startsWith(`${INVENTORY_COLUMNS.map((column) => column.label).join(",")}\r\n`)).toBe(
      true,
    );
    expect(csv).toContain('"Rack 3, ""rack A"""');
    expect(csv.endsWith("\r\n")).toBe(true);
  });
});

describe("toJson", () => {
  test("wraps the rows with the export time and count", () => {
    const rows = buildInventoryRows([makeNode()], {});
    const parsed = JSON.parse(toJson(rows, new Date("2026-01-01T00:00:00Z")));

    expect(parsed.exportedAt).toBe("2026-01-01T00:00:00.000Z");
    expect(parsed.count).toBe(1);
    expect(parsed.machines).toEqual(rows);
  });
});
