import { describe, expect, test } from "vitest";

import { capabilitiesFor } from "~/server/headscale/api/capabilities";
import { makeNodeApi } from "~/server/headscale/api/resources/nodes";
import { parseServerVersion } from "~/server/headscale/api/server-version";
import type { Transport, TransportRequest } from "~/server/headscale/api/transport";

function createTransportRecorder(respond?: (opts: TransportRequest) => unknown) {
  const calls: TransportRequest[] = [];
  const transport: Transport = {
    async request<T>(opts: TransportRequest): Promise<T> {
      calls.push(opts);
      return (respond ? respond(opts) : undefined) as T;
    },
    async getPublic<T>(): Promise<T> {
      throw new Error("getPublic should not be called");
    },
    async postPublic<T>(): Promise<T> {
      throw new Error("postPublic should not be called");
    },
    async health() {
      throw new Error("health should not be called");
    },
    async dispose() {},
  };
  return { calls, transport };
}

const capabilities = capabilitiesFor(parseServerVersion("v1.1.16"));

describe("Headscale node routes API", () => {
  test("lists pending routes", async () => {
    const { calls, transport } = createTransportRecorder(() => ({ routes: [] }));

    await makeNodeApi(transport, capabilities, "api-key").listPendingRoutes();

    expect(calls).toEqual([{ method: "GET", path: "v1/node/routes/pending", apiKey: "api-key" }]);
  });

  test("treats a missing pending routes endpoint as an empty list", async () => {
    const { transport } = createTransportRecorder(() => {
      throw {
        data: {
          requestUrl: "GET /api/v1/node/routes/pending",
          statusCode: 404,
          rawData: "",
          data: null,
        },
      };
    });

    await expect(
      makeNodeApi(transport, capabilities, "api-key").listPendingRoutes(),
    ).resolves.toEqual([]);
  });

  test("approves a node through the v0 approval endpoint", async () => {
    const { calls, transport } = createTransportRecorder();

    await makeNodeApi(transport, capabilities, "api-key").approve("42");

    expect(calls).toEqual([
      {
        method: "PUT",
        path: "headscale/v0/nodes/42/approval",
        apiKey: "api-key",
        body: { approved: true },
      },
    ]);
  });
});

describe("pendingRoutesSupported capability", () => {
  test("is enabled for the fork and unknown builds", () => {
    expect(capabilitiesFor(parseServerVersion("v1.1.16")).pendingRoutesSupported).toBe(true);
    expect(capabilitiesFor(parseServerVersion("dev")).pendingRoutesSupported).toBe(true);
  });

  test("is disabled for upstream releases", () => {
    expect(capabilitiesFor(parseServerVersion("v0.29.0")).pendingRoutesSupported).toBe(false);
  });
});

describe("nodeApprovalSupported capability", () => {
  test("is enabled for the fork and unknown builds", () => {
    expect(capabilitiesFor(parseServerVersion("v1.1.16")).nodeApprovalSupported).toBe(true);
    expect(capabilitiesFor(parseServerVersion("dev")).nodeApprovalSupported).toBe(true);
  });

  test("is disabled for upstream releases", () => {
    expect(capabilitiesFor(parseServerVersion("v0.29.0")).nodeApprovalSupported).toBe(false);
  });
});
