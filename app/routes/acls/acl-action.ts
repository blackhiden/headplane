import * as v from "valibot";

import {
  authContext,
  headscaleContext,
  policyHistoryContext,
  requestApiContext,
} from "~/server/context";
import type { HeadscaleClient } from "~/server/headscale/api";
import type { Capabilities as HeadscaleCapabilities } from "~/server/headscale/api/capabilities";
import { isDataWithApiError } from "~/server/headscale/api/error-client";
import { ActionError, createAction } from "~/server/web/actions";
import { Capabilities } from "~/server/web/roles";
import { parsePolicy } from "~/utils/acl-policy";
import { invalid, ok } from "~/utils/form";

// Headscale prefixes policy parse errors with one of these, for HuJSON syntax
// and for the policy structure respectively.
const parseErrorPrefixes = ["parsing HuJSON:", "parsing policy from bytes:"];

async function applyPolicy(
  api: HeadscaleClient,
  capabilities: HeadscaleCapabilities,
  policy: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = parsePolicy(policy);
  if (!parsed.ok) {
    return { ok: false, error: `Syntax error: ${parsed.error}` };
  }

  // Older Headscale only says `unknown field "grants"`.
  const hasGrants = parsed.policy.keyOrder.includes("grants");
  if (hasGrants && !capabilities.policySupportsGrants) {
    throw new ActionError(
      "Grants need Headscale 0.29 or newer. Remove the `grants` section or upgrade Headscale.",
    );
  }

  try {
    await api.policy.set(policy);
  } catch (error) {
    if (!isDataWithApiError(error)) {
      throw error;
    }

    if (error.data.rawData.includes("update is disabled")) {
      throw new ActionError(
        "The ACL policy is read-only. Set `policy.mode` to `database` in your Headscale configuration to edit it.",
        403,
      );
    }

    const message = error.data.data?.message;
    const prefix = parseErrorPrefixes.find(
      (prefix) => typeof message === "string" && message.includes(prefix),
    );
    if (typeof message === "string" && prefix) {
      const detail = message.slice(message.indexOf(prefix) + prefix.length).trim();
      return { ok: false, error: `Syntax error: ${detail}` };
    }

    throw error;
  }

  return { ok: true };
}

export const aclAction = createAction({
  capability: Capabilities.write_policy,
  async setup({ request, context }) {
    const principal = await context.get(authContext).require(request);
    const { api } = await context.get(requestApiContext)(request);
    const { capabilities } = context.get(headscaleContext);
    const policyHistory = context.get(policyHistoryContext);
    return { principal, api, capabilities, policyHistory };
  },
  intents: {
    save: {
      fields: {
        policy: v.pipe(
          v.string(),
          v.check((value) => value.trim().length > 0, "The policy can't be empty."),
        ),
        note: v.optional(v.string(), ""),
      },
      async handler(input, { api, capabilities, policyHistory }) {
        const result = await applyPolicy(api, capabilities, input.policy);
        if (!result.ok) {
          return invalid({ form: result.error });
        }

        await policyHistory.record(input.policy, input.note);
        return ok("Policy updated");
      },
    },
    restore: {
      fields: {
        id: v.pipe(v.string(), v.minLength(1, "Choose a policy version to restore.")),
      },
      async handler(input, { api, capabilities, policyHistory }) {
        const entry = await policyHistory.get(input.id);
        if (!entry) {
          return invalid({ form: "That policy version no longer exists." });
        }

        const result = await applyPolicy(api, capabilities, entry.policy);
        if (!result.ok) {
          return invalid({ form: result.error });
        }

        await policyHistory.record(entry.policy, `Restored from ${entry.createdAt.toISOString()}`);
        return ok("Policy restored");
      },
    },
  },
});
