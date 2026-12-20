import { describe, expect, test } from "vitest";

import { capabilitiesFor } from "~/server/headscale/api/capabilities";
import { makeAuthApi } from "~/server/headscale/api/resources/auth";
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
    async health() {
      throw new Error("health should not be called");
    },
    async dispose() {},
  };
  return { calls, transport };
}

const capabilities = capabilitiesFor(parseServerVersion("v1.1.15-arsydoni4326-alt"));

describe("Headscale auth API", () => {
  test("lists pending registrations", async () => {
    const { calls, transport } = createTransportRecorder(() => ({ registrations: [] }));

    await makeAuthApi(transport, capabilities, "api-key").listPending();

    expect(calls).toEqual([{ method: "GET", path: "v1/auth/pending", apiKey: "api-key" }]);
  });

  test("treats a missing pending endpoint as an empty list", async () => {
    const { transport } = createTransportRecorder(() => {
      throw {
        data: {
          requestUrl: "GET /api/v1/auth/pending",
          statusCode: 404,
          rawData: "",
          data: null,
        },
      };
    });

    await expect(makeAuthApi(transport, capabilities, "api-key").listPending()).resolves.toEqual(
      [],
    );
  });

  test("registers a pending node under the chosen user", async () => {
    const { calls, transport } = createTransportRecorder(() => ({ node: { id: "1" } }));

    await makeAuthApi(transport, capabilities, "api-key").register("alice", "hskey-authreq-abc");

    expect(calls).toEqual([
      {
        method: "POST",
        path: "v1/auth/register",
        apiKey: "api-key",
        body: { user: "alice", authId: "hskey-authreq-abc" },
      },
    ]);
  });

  test("rejects a pending request", async () => {
    const { calls, transport } = createTransportRecorder();

    await makeAuthApi(transport, capabilities, "api-key").reject("hskey-authreq-abc");

    expect(calls).toEqual([
      {
        method: "POST",
        path: "v1/auth/reject",
        apiKey: "api-key",
        body: { authId: "hskey-authreq-abc" },
      },
    ]);
  });
});

describe("pendingRegistrationsSupported capability", () => {
  test("is enabled for the fork and unknown builds", () => {
    expect(capabilitiesFor(parseServerVersion("v1.1.15")).pendingRegistrationsSupported).toBe(true);
    expect(capabilitiesFor(parseServerVersion("v1.1.15")).pendingRegistrationsSupported).toBe(true);
    expect(capabilitiesFor(parseServerVersion("dev")).pendingRegistrationsSupported).toBe(true);
  });

  test("is disabled for upstream releases", () => {
    expect(capabilitiesFor(parseServerVersion("v0.29.0")).pendingRegistrationsSupported).toBe(
      false,
    );
  });
});
