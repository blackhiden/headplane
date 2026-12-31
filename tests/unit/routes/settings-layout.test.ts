import { describe, expect, test, vi } from "vitest";

import { loader } from "~/routes/settings/layout";
import { authContext, headscaleConfigContext } from "~/server/context";
import { Capabilities } from "~/server/web/roles";

function createContext(can: (capability: number) => boolean) {
  const auth = {
    require: vi.fn().mockResolvedValue({ kind: "password" }),
    can: vi.fn((_principal: unknown, capability: number) => can(capability)),
  };
  const headscaleConfig = {
    writable: vi.fn().mockReturnValue(true),
    hasOIDCConfig: vi.fn().mockReturnValue(true),
  };

  return {
    get: (key: unknown) => {
      if (key === authContext) return auth;
      if (key === headscaleConfigContext) return headscaleConfig;
      return undefined;
    },
  };
}

describe("settings layout loader", () => {
  test("exposes administration access for administrators", async () => {
    const result = await loader({
      request: new Request("http://headplane.test/settings"),
      context: createContext((capability) => capability === Capabilities.configure_iam),
      params: {},
    } as never);

    expect(result).toEqual({ hasRestrictions: false, isAdmin: true });
  });

  test("hides administration for non-administrators", async () => {
    const result = await loader({
      request: new Request("http://headplane.test/settings"),
      context: createContext(() => false),
      params: {},
    } as never);

    expect(result).toEqual({ hasRestrictions: false, isAdmin: false });
  });

  test("exposes sign-in restrictions when the config is writable and OIDC is configured", async () => {
    const result = await loader({
      request: new Request("http://headplane.test/settings"),
      context: createContext((capability) => capability === Capabilities.read_feature),
      params: {},
    } as never);

    expect(result).toEqual({ hasRestrictions: true, isAdmin: false });
  });
});
