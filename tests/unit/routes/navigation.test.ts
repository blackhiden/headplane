import { describe, expect, test } from "vitest";

import { canSeeTab } from "~/layout/navigation";

const noAccess = {
  ui: false,
  machines: false,
  dns: false,
  users: false,
  policy: false,
  settings: false,
  audit: false,
  admin: false,
};

const settingsTab = { to: "/settings", key: "settings" as const };
const instancesTab = { to: "/instances", key: "settings" as const };
const dnsTab = { to: "/dns", key: "dns" as const };
const machinesTab = { to: "/machines", key: "machines" as const };

describe("navigation tab visibility", () => {
  test("shows Settings for administrators without the settings capability", () => {
    expect(canSeeTab(settingsTab, { ...noAccess, admin: true }, true)).toBe(true);
  });

  test("shows Settings for users with the settings capability", () => {
    expect(canSeeTab(settingsTab, { ...noAccess, settings: true }, true)).toBe(true);
  });

  test("hides Settings when the user has neither settings nor admin access", () => {
    expect(canSeeTab(settingsTab, noAccess, true)).toBe(false);
  });

  test("keeps Instances gated by the settings capability", () => {
    expect(canSeeTab(instancesTab, { ...noAccess, admin: true }, true)).toBe(false);
    expect(canSeeTab(instancesTab, { ...noAccess, settings: true }, true)).toBe(true);
  });

  test("hides DNS when the Headscale config is unavailable", () => {
    expect(canSeeTab(dnsTab, { ...noAccess, dns: true }, false)).toBe(false);
    expect(canSeeTab(dnsTab, { ...noAccess, dns: true }, true)).toBe(true);
  });

  test("hides tabs the user cannot access", () => {
    expect(canSeeTab(machinesTab, noAccess, true)).toBe(false);
    expect(canSeeTab(machinesTab, { ...noAccess, machines: true }, true)).toBe(true);
  });
});
