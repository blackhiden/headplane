import { data } from "react-router";

import { appConfigContext, authContext, headplaneSettingsContext } from "~/server/context";
import {
  parseHeadplaneSettingsUpdate,
  resolveHeadplaneSettings,
} from "~/server/headplane-settings";
import log from "~/utils/log";

import type { Route } from "./+types/headplane-settings";

interface SettingsResponse {
  username: string;
  name?: string;
  avatar?: string;
  theme: string;
  apiKey: string;
}

/**
 * GET /api/v1/headplane/settings
 * Returns the current user's settings. Values stored in the database take
 * precedence; missing values fall back to the config file.
 */
export async function loader({ request, context }: Route.LoaderArgs) {
  const auth = context.get(authContext);
  const config = context.get(appConfigContext);
  const settingsService = context.get(headplaneSettingsContext);

  await auth.require(request);

  const row = await settingsService.get();
  const settings = resolveHeadplaneSettings(row, config.user);

  return data<SettingsResponse>(
    {
      ...settings,
      apiKey: "",
    },
    { status: 200 },
  );
}

/**
 * POST /api/v1/headplane/settings
 * Persists the user's settings in the database so the config file does not
 * need to be writable.
 */
export async function action({ request, context }: Route.ActionArgs) {
  const auth = context.get(authContext);
  const settingsService = context.get(headplaneSettingsContext);

  await auth.require(request);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return data({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = parseHeadplaneSettingsUpdate(body);
  if (!parsed.ok) {
    return data({ error: parsed.error }, { status: 400 });
  }

  try {
    await settingsService.save(parsed.updates);

    log.info("config", "User settings updated");

    return data({ success: true }, { status: 200 });
  } catch (error) {
    log.error("config", "Failed to update settings: %s", String(error));
    return data({ error: "Failed to update settings" }, { status: 500 });
  }
}
