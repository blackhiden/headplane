import type { HeaderProps } from "./header";

export type TabKey = "machines" | "users" | "policy" | "dns" | "audit" | "settings";

/**
 * Whether a top-level navigation tab is visible for the given access flags.
 *
 * Settings is the single entry point for settings and administration, so it is
 * visible to administrators even when they lack the settings capability.
 */
export function canSeeTab(
  tab: { to: string; key: TabKey },
  access: HeaderProps["access"],
  configAvailable: boolean,
): boolean {
  if (tab.to === "/settings") {
    return access.settings || access.admin;
  }

  if (!access[tab.key]) {
    return false;
  }

  if (tab.key === "dns" && !configAvailable) {
    return false;
  }

  return true;
}
