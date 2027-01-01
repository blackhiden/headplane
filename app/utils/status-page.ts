import type { DerpResponse } from "~/server/headscale/api/resources/derp";
import type { Machine } from "~/types";

import { isNoExpiry } from "./node-info";

export interface StatusSummary {
  nodeCount: number;
  onlineCount: number;
  expiredCount: number;
  expiringSoonCount: number;
  headscaleVersion: string;
  headscaleHealthy: boolean;
  derp: {
    configured: boolean;
    regionCount: number;
    nodeCount: number;
  } | null;
  generatedAt: string;
}

export interface StatusSummaryInput {
  nodes: Pick<Machine, "expiry" | "online">[];
  derp?: Pick<DerpResponse, "configured" | "totalRegions" | "regions"> | null;
  version: string;
  healthy?: boolean;
  now?: number;
  expiryDays?: number;
}

export const STATUS_EXPIRY_DAYS = 7;

export function buildStatusSummary(input: StatusSummaryInput): StatusSummary {
  const now = input.now ?? Date.now();
  const expiryLimit = now + (input.expiryDays ?? STATUS_EXPIRY_DAYS) * 86_400_000;

  let onlineCount = 0;
  let expiredCount = 0;
  let expiringSoonCount = 0;

  for (const node of input.nodes) {
    if (node.online) {
      onlineCount++;
    }

    if (isNoExpiry(node.expiry)) {
      continue;
    }

    const expiry = new Date(node.expiry!).getTime();
    if (expiry <= now) {
      expiredCount++;
    } else if (expiry <= expiryLimit) {
      expiringSoonCount++;
    }
  }

  return {
    nodeCount: input.nodes.length,
    onlineCount,
    expiredCount,
    expiringSoonCount,
    headscaleVersion: input.version,
    headscaleHealthy: input.healthy ?? true,
    derp: input.derp
      ? {
          configured: input.derp.configured,
          regionCount: input.derp.totalRegions,
          nodeCount: input.derp.regions.reduce((total, region) => total + region.nodes.length, 0),
        }
      : null,
    generatedAt: new Date(now).toISOString(),
  };
}
