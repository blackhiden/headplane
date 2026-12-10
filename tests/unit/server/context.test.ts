import { describe, expect, test, vi } from "vitest";

import { loader as loginLoader } from "~/routes/auth/login/page";
import { createLoadContext, type AppContext } from "~/server/context";

describe("production route load context", () => {
  test("allows the login loader to run when JWT auth is disabled", async () => {
    const request = new Request("https://headplane.example/admin/login");
    const registerRequestClientAddress = vi.fn();
    const auth = {
      registerRequestClientAddress,
      require: vi.fn().mockRejectedValue(new Error("No session")),
    };
    const appContext = {
      agents: undefined,
      config: { server: { cookie_secure: false }, oidc: undefined },
      audit: undefined,
      auth,
      db: undefined,
      headscale: undefined,
      headscaleApiKey: undefined,
      hs: undefined,
      hsLive: undefined,
      integration: undefined,
      localAdmin: undefined,
      jwtAuth: undefined,
      oidc: { state: "disabled", reason: "OIDC is not configured" },
      apiForRequest: undefined,
    } as unknown as AppContext;

    const context = createLoadContext(appContext, request, "192.0.2.1");
    const result = await loginLoader({
      request,
      context,
      params: {},
      url: new URL(request.url),
    } as never);

    expect(result).toMatchObject({
      isCookieSecureEnabled: false,
      isOidcConnectorEnabled: false,
      oidcErrorCodes: [],
      jwtAuthRejected: false,
    });
    expect(registerRequestClientAddress).toHaveBeenCalledWith(request, "192.0.2.1");
  });
});
