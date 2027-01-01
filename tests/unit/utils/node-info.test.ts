import { describe, expect, test } from "vitest";

import {
  ATTENTION_MATCH,
  extractTagOwnerTags,
  hasProblems,
  isExpiringSoon,
  isNoExpiry,
  isUnapproved,
  needsAttention,
  needsUpdate,
  sortAssignableTags,
  type PopulatedNode,
} from "~/utils/node-info";

function makeNode(overrides: Partial<PopulatedNode> = {}): PopulatedNode {
  return {
    id: "1",
    machineKey: "machine:test",
    nodeKey: "nodekey:test",
    discoKey: "disco:test",
    ipAddresses: [],
    name: "node",
    givenName: "node",
    lastSeen: "2026-01-01T00:00:00Z",
    expiry: null,
    createdAt: "2026-01-01T00:00:00Z",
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

describe("isNoExpiry", () => {
  test("returns true for null", () => {
    expect(isNoExpiry(null)).toBe(true);
  });

  test("returns true for undefined", () => {
    expect(isNoExpiry(undefined)).toBe(true);
  });

  test("returns true for Go zero-time ISO format", () => {
    expect(isNoExpiry("0001-01-01T00:00:00Z")).toBe(true);
  });

  test("returns true for Go zero-time space format", () => {
    expect(isNoExpiry("0001-01-01 00:00:00")).toBe(true);
  });

  test("returns false for a real future expiry", () => {
    expect(isNoExpiry("2030-01-01T00:00:00Z")).toBe(false);
  });

  test("returns false for a real past expiry", () => {
    expect(isNoExpiry("2020-01-01T00:00:00Z")).toBe(false);
  });
});

describe("extractTagOwnerTags", () => {
  test("reads tags from HuJSON tagOwners", () => {
    expect(
      extractTagOwnerTags(`{
        // comment
        "tagOwners": {
          "tag:prod": ["group:admins"],
          "tag:server": [],
        },
      }`),
    ).toEqual(["tag:prod", "tag:server"]);
  });

  test("returns undefined when the policy cannot be read or parsed", () => {
    // An unreadable policy is not the same as one declaring no tags: callers
    // use `undefined` to keep the tag dialog from flagging every tag.
    expect(extractTagOwnerTags(undefined)).toBeUndefined();
    expect(extractTagOwnerTags("not-json")).toBeUndefined();
  });

  test("returns an empty list when the policy declares no tags", () => {
    expect(extractTagOwnerTags("")).toEqual([]);
    expect(extractTagOwnerTags('{ "groups": { "group:eng": ["alice@"] } }')).toEqual([]);
  });
});

describe("sortAssignableTags", () => {
  test("unions assigned node tags with ACL tag owners", () => {
    expect(
      sortAssignableTags(
        [
          {
            id: "1",
            givenName: "node",
            name: "node",
            machineKey: "mkey:test",
            nodeKey: "nodekey:test",
            discoKey: "discokey:test",
            ipAddresses: [],
            tags: ["tag:used"],
            lastSeen: "",
            expiry: null,
            online: true,
            registerMethod: "REGISTER_METHOD_AUTH_KEY",
            createdAt: "",
            availableRoutes: [],
            approvedRoutes: [],
            subnetRoutes: [],
          },
        ],
        '{"tagOwners":{"tag:declared":[]}}',
      ),
    ).toEqual(["tag:declared", "tag:used"]);
  });
});

describe("needsUpdate", () => {
  test("uses the Headscale v0 updateAvailable flag when present", () => {
    expect(needsUpdate(makeNode({ updateAvailable: false }), "1.90.0")).toBe(false);
    expect(needsUpdate(makeNode({ updateAvailable: true }), "1.70.0")).toBe(true);
  });

  test("falls back to comparing the client version with the latest version", () => {
    const node = makeNode({ hostInfo: { IPNVersion: "1.80.0" } });
    expect(needsUpdate(node, "1.90.0")).toBe(true);
    expect(needsUpdate(node, "1.80.2")).toBe(false);
    expect(needsUpdate(node)).toBe(false);
  });
});

describe("isExpiringSoon", () => {
  const now = Date.parse("2026-01-01T00:00:00Z");

  test("treats an expiry within 30 days as expiring soon", () => {
    expect(isExpiringSoon(makeNode({ expiry: "2026-01-20T00:00:00Z" }), now)).toBe(true);
  });

  test("ignores later expiries, expired nodes, and nodes that never expire", () => {
    expect(isExpiringSoon(makeNode({ expiry: "2026-03-01T00:00:00Z" }), now)).toBe(false);
    expect(isExpiringSoon(makeNode({ expiry: "2025-12-01T00:00:00Z", expired: true }), now)).toBe(
      false,
    );
    expect(isExpiringSoon(makeNode({ expiry: null }), now)).toBe(false);
  });
});

describe("attention filters", () => {
  test("does not treat an unknown approval state as unapproved", () => {
    expect(isUnapproved(makeNode({ approved: false }))).toBe(true);
    expect(isUnapproved(makeNode({ approved: true }))).toBe(false);
    expect(isUnapproved(makeNode({ approved: undefined }))).toBe(false);
  });

  test("detects node health problems", () => {
    expect(hasProblems(makeNode({ problems: ["node_name_invalid"] }))).toBe(true);
    expect(hasProblems(makeNode({ problems: [] }))).toBe(false);
    expect(hasProblems(makeNode({ problems: undefined }))).toBe(false);
  });

  test("marks a node that needs any attention", () => {
    expect(needsAttention(makeNode({ approved: false }))).toBe(true);
    expect(needsAttention(makeNode({ problems: ["node_expiry_invalid"] }))).toBe(true);
    expect(needsAttention(makeNode({ updateAvailable: true }))).toBe(true);
    expect(needsAttention(makeNode({ updateAvailable: false }))).toBe(false);
  });

  test("matches each filter against the node fields", () => {
    const node = makeNode({
      approved: false,
      problems: ["node_name_invalid"],
      updateAvailable: true,
    });

    expect(ATTENTION_MATCH["needs-update"](node)).toBe(true);
    expect(ATTENTION_MATCH.unapproved(node)).toBe(true);
    expect(ATTENTION_MATCH.problems(node)).toBe(true);

    const soon = makeNode({ expiry: new Date(Date.now() + 5 * 86_400_000).toISOString() });
    expect(ATTENTION_MATCH["expiring-soon"](soon)).toBe(true);
  });
});
