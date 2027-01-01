import { describe, expect, test } from "vitest";

import { formatMachineDiagnostics } from "~/utils/machine-diagnostics";
import type { PopulatedNode } from "~/utils/node-info";

function makeNode(overrides: Partial<PopulatedNode> = {}): PopulatedNode {
  return {
    id: "7",
    machineKey: "machine:secret",
    nodeKey: "nodekey:secret",
    discoKey: "disco:secret",
    ipAddresses: ["100.64.0.7"],
    name: "edge-host",
    givenName: "edge",
    lastSeen: "2026-01-01T12:00:00Z",
    expiry: "2027-01-01T00:00:00Z",
    createdAt: "2026-01-01T00:00:00Z",
    registerMethod: "REGISTER_METHOD_AUTH_KEY",
    tags: [],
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

describe("formatMachineDiagnostics", () => {
  test("includes the machine's software, expiry, routes, problems, and endpoints", () => {
    const summary = formatMachineDiagnostics(
      makeNode({
        hostInfo: { IPNVersion: "1.86.2-abc", OS: "linux", OSVersion: "6.8" },
        problems: ["node_name_invalid"],
        updateAvailable: true,
      }),
      { Endpoints: ["203.0.113.5:41641", "192.168.1.2:41641"] },
    );

    expect(summary).toContain("Machine: edge (7)");
    expect(summary).toContain("Hostname: edge-host");
    expect(summary).toContain("Tailscale version: 1.86.2");
    expect(summary).toContain("OS: Linux 6.8");
    expect(summary).toContain("Key expiry: 2027-01-01T00:00:00Z");
    expect(summary).toContain("Update available: yes");
    expect(summary).toContain("Approved routes: 10.0.0.0/24");
    expect(summary).toContain("Advertised routes: 10.0.0.0/24, 0.0.0.0/0");
    expect(summary).toContain("Problems: node_name_invalid");
    expect(summary).toContain("Endpoints: 203.0.113.5:41641, 192.168.1.2:41641");
  });

  test("never includes node, machine, or disco keys", () => {
    const summary = formatMachineDiagnostics(makeNode());
    expect(summary).not.toContain("nodekey:secret");
    expect(summary).not.toContain("machine:secret");
    expect(summary).not.toContain("disco:secret");
  });

  test("prints none for empty route, problem, and endpoint lists", () => {
    const summary = formatMachineDiagnostics(makeNode());
    expect(summary).toContain("Problems: none");
    expect(summary).toContain("Endpoints: none");
  });
});
