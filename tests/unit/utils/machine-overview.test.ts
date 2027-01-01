import { describe, expect, test } from "vitest";

import { countOperatingSystems, countTailscaleVersions } from "~/utils/machine-overview";
import type { PopulatedNode } from "~/utils/node-info";

function makeNode(overrides: Partial<PopulatedNode> = {}): PopulatedNode {
  return {
    id: "1",
    machineKey: "machine:test",
    nodeKey: "nodekey:test",
    discoKey: "disco:test",
    ipAddresses: [],
    name: "node",
    givenName: "node",
    lastSeen: "",
    expiry: null,
    createdAt: "",
    registerMethod: "REGISTER_METHOD_AUTH_KEY",
    tags: [],
    online: true,
    approvedRoutes: [],
    availableRoutes: [],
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

describe("countTailscaleVersions", () => {
  test("counts versions newest first and leaves unknown last", () => {
    const nodes = [
      makeNode({ hostInfo: { IPNVersion: "1.80.0" } }),
      makeNode({ hostInfo: { IPNVersion: "1.86.2-abc" } }),
      makeNode({ hostInfo: { IPNVersion: "1.80.0" } }),
      makeNode(),
    ];

    expect(countTailscaleVersions(nodes)).toEqual([
      { label: "1.86.2", count: 1 },
      { label: "1.80.0", count: 2 },
      { label: "Unknown", count: 1 },
    ]);
  });
});

describe("countOperatingSystems", () => {
  test("counts formatted OS names, most common first", () => {
    const nodes = [
      makeNode({ hostInfo: { OS: "linux" } }),
      makeNode({ hostInfo: { OS: "windows" } }),
      makeNode({ hostInfo: { OS: "linux" } }),
    ];

    expect(countOperatingSystems(nodes)).toEqual([
      { label: "Linux", count: 2 },
      { label: "Windows", count: 1 },
    ]);
  });
});
