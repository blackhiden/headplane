import type { Machine } from "~/types";

import type { Policy } from "./acl-policy";
import { isNoExpiry } from "./node-info";

export interface CleanupNode {
  id: string;
  name: string;
}

export interface UndeclaredTag {
  tag: string;
  nodes: CleanupNode[];
}

export interface CleanupReport {
  undeclaredTags: UndeclaredTag[];
  tagsWithoutOwner: string[];
  unusedGroups: string[];
  nodesWithoutExpiry: CleanupNode[];
  hasFindings: boolean;
}

export function buildCleanupReport(policy: Policy, nodes: Machine[]): CleanupReport {
  const declaredTags = new Set(Object.keys(policy.tagOwners));
  const undeclared = new Map<string, CleanupNode[]>();

  for (const node of nodes) {
    for (const tag of node.tags) {
      if (declaredTags.has(tag)) {
        continue;
      }

      const list = undeclared.get(tag) ?? [];
      list.push({ id: node.id, name: node.givenName || node.name || node.id });
      undeclared.set(tag, list);
    }
  }

  const undeclaredTags = Array.from(undeclared.entries())
    .map(([tag, tagNodes]) => ({
      tag,
      nodes: tagNodes.toSorted((a, b) => a.name.localeCompare(b.name)),
    }))
    .toSorted((a, b) => a.tag.localeCompare(b.tag));

  const tagsWithoutOwner = Object.entries(policy.tagOwners)
    .filter(([, owners]) => owners.every((owner) => owner.trim() === ""))
    .map(([tag]) => tag)
    .toSorted();

  // Every group reference in a rule, grant, tagOwner, autoApprover or SSH rule
  // appears as a quoted `"group:name"` value. The definition key itself is the
  // first occurrence, so a group is unused when the name appears only once.
  const serialized = JSON.stringify(policy);
  const unusedGroups = Object.keys(policy.groups)
    .filter((group) => countOccurrences(serialized, `"${group}"`) <= 1)
    .toSorted();

  const nodesWithoutExpiry = nodes
    .filter((node) => isNoExpiry(node.expiry))
    .map((node) => ({ id: node.id, name: node.givenName || node.name || node.id }))
    .toSorted((a, b) => a.name.localeCompare(b.name));

  return {
    undeclaredTags,
    tagsWithoutOwner,
    unusedGroups,
    nodesWithoutExpiry,
    hasFindings:
      undeclaredTags.length > 0 ||
      tagsWithoutOwner.length > 0 ||
      unusedGroups.length > 0 ||
      nodesWithoutExpiry.length > 0,
  };
}

export function emptyCleanupReport(): CleanupReport {
  return {
    undeclaredTags: [],
    tagsWithoutOwner: [],
    unusedGroups: [],
    nodesWithoutExpiry: [],
    hasFindings: false,
  };
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let index = 0;
  while ((index = haystack.indexOf(needle, index)) !== -1) {
    count++;
    index += needle.length;
  }
  return count;
}
