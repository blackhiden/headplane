import { describe, expect, test } from "vitest";

import type { Machine } from "~/types";
import { parsePolicy } from "~/utils/acl-policy";
import { buildCleanupReport, emptyCleanupReport } from "~/utils/cleanup";

function makeNode(overrides: Partial<Machine> = {}): Machine {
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
    ...overrides,
  };
}

const POLICY = `{
  "groups": {
    "group:used": ["alice@"],
    "group:unused": ["bob@"]
  },
  "tagOwners": {
    "tag:web": ["group:used"],
    "tag:orphan": []
  },
  "acls": [
    { "action": "accept", "src": ["group:used"], "dst": ["tag:web:80"] }
  ]
}`;

describe("buildCleanupReport", () => {
  test("finds undeclared tags, ownerless tags, unused groups, and no-expiry nodes", () => {
    const parsed = parsePolicy(POLICY);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const report = buildCleanupReport(parsed.policy, [
      makeNode({ id: "1", givenName: "web", tags: ["tag:web", "tag:ghost"], expiry: null }),
      makeNode({
        id: "2",
        givenName: "db",
        tags: ["tag:orphan"],
        expiry: "2030-01-01T00:00:00Z",
      }),
    ]);

    expect(report.undeclaredTags).toEqual([
      { tag: "tag:ghost", nodes: [{ id: "1", name: "web" }] },
    ]);
    expect(report.tagsWithoutOwner).toEqual(["tag:orphan"]);
    expect(report.unusedGroups).toEqual(["group:unused"]);
    expect(report.nodesWithoutExpiry).toEqual([{ id: "1", name: "web" }]);
    expect(report.hasFindings).toBe(true);
  });

  test("reports no findings for a clean policy and nodes", () => {
    const parsed = parsePolicy(`{
      "groups": { "group:used": ["alice@"] },
      "tagOwners": { "tag:web": ["group:used"] },
      "acls": [{ "action": "accept", "src": ["group:used"], "dst": ["tag:web:80"] }]
    }`);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const report = buildCleanupReport(parsed.policy, [
      makeNode({ id: "1", tags: ["tag:web"], expiry: "2030-01-01T00:00:00Z" }),
    ]);

    expect(report.hasFindings).toBe(false);
    expect(emptyCleanupReport().hasFindings).toBe(false);
  });
});
