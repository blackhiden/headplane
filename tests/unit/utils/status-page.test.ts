import { describe, expect, test } from "vitest";

import { isStatusTokenValid } from "~/server/status-page";
import { buildStatusSummary } from "~/utils/status-page";

const NOW = Date.UTC(2027, 0, 1, 12, 0, 0);
const DAY = 86_400_000;

describe("buildStatusSummary", () => {
  test("counts nodes, online state, and expiry windows", () => {
    const summary = buildStatusSummary({
      nodes: [
        { online: true, expiry: null },
        { online: false, expiry: new Date(NOW - DAY).toISOString() },
        { online: true, expiry: new Date(NOW + 3 * DAY).toISOString() },
        { online: true, expiry: new Date(NOW + 30 * DAY).toISOString() },
      ],
      version: "1.1.20",
      healthy: true,
      now: NOW,
    });

    expect(summary).toMatchObject({
      nodeCount: 4,
      onlineCount: 3,
      expiredCount: 1,
      expiringSoonCount: 1,
      headscaleVersion: "1.1.20",
      headscaleHealthy: true,
      derp: null,
    });
    expect(summary.generatedAt).toBe(new Date(NOW).toISOString());
  });

  test("summarises DERP regions and relay nodes", () => {
    const summary = buildStatusSummary({
      nodes: [],
      version: "1.1.20",
      now: NOW,
      derp: {
        configured: true,
        totalRegions: 2,
        regions: [
          {
            regionId: 1,
            regionName: "one",
            regionCode: "one",
            nodes: [
              { name: "a", hostName: "a", derpPort: 443, stunPort: 3478, ipv4: "", ipv6: "" },
            ],
          },
          {
            regionId: 2,
            regionName: "two",
            regionCode: "two",
            nodes: [
              { name: "b", hostName: "b", derpPort: 443, stunPort: 3478, ipv4: "", ipv6: "" },
              { name: "c", hostName: "c", derpPort: 443, stunPort: 3478, ipv4: "", ipv6: "" },
            ],
          },
        ],
      },
    });

    expect(summary.derp).toEqual({ configured: true, regionCount: 2, nodeCount: 3 });
  });
});

describe("isStatusTokenValid", () => {
  test("accepts only an exact configured token", () => {
    expect(isStatusTokenValid("secret-token", "secret-token")).toBe(true);
    expect(isStatusTokenValid("secret-token", "secret-tokeN")).toBe(false);
    expect(isStatusTokenValid("secret-token", "short")).toBe(false);
  });

  test("rejects missing or empty tokens", () => {
    expect(isStatusTokenValid(undefined, "secret-token")).toBe(false);
    expect(isStatusTokenValid("", "")).toBe(false);
    expect(isStatusTokenValid("secret-token", undefined)).toBe(false);
  });
});
