import { formatOS, getTSVersion } from "./host-info";
import type { PopulatedNode } from "./node-info";

export interface CountEntry {
  label: string;
  count: number;
}

export function countTailscaleVersions(nodes: PopulatedNode[]): CountEntry[] {
  return countLabels(
    nodes.map((node) => (node.hostInfo ? getTSVersion(node.hostInfo) : "Unknown")),
  ).toSorted((a, b) => compareVersions(a.label, b.label));
}

export function countOperatingSystems(nodes: PopulatedNode[]): CountEntry[] {
  return countLabels(nodes.map((node) => formatOS(node.hostInfo?.OS)));
}

function countLabels(labels: string[]): CountEntry[] {
  const counts = new Map<string, number>();
  for (const label of labels) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .toSorted((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function compareVersions(a: string, b: string): number {
  if (a === "Unknown" || b === "Unknown") {
    return a === b ? 0 : a === "Unknown" ? 1 : -1;
  }

  const partsA = a.split(".").map(Number);
  const partsB = b.split(".").map(Number);
  const maxLength = Math.max(partsA.length, partsB.length);
  for (let index = 0; index < maxLength; index++) {
    const difference = (partsB[index] ?? 0) - (partsA[index] ?? 0);
    if (difference !== 0) {
      return difference;
    }
  }

  return 0;
}
