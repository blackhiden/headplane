import { data } from "react-router";
import * as v from "valibot";

import { actorFromPrincipal } from "~/server/audit";
import {
  auditContext,
  authContext,
  headscaleLiveStoreContext,
  requestApiContext,
} from "~/server/context";
import { headscaleErrorMessage, isDataWithApiError } from "~/server/headscale/api/error-client";
import { nodesResource, pendingRegistrationsResource } from "~/server/headscale/live-store";
import { Capabilities } from "~/server/web/roles";
import { formValues, parseValues } from "~/utils/form";

import type { Route } from "./+types/registrations";

const acceptSchema = v.object({
  intent: v.literal("accept"),
  auth_id: v.pipe(v.string(), v.minLength(1)),
  user: v.pipe(v.string(), v.minLength(1, "Choose an owner.")),
});

const rejectSchema = v.object({
  intent: v.literal("reject"),
  auth_id: v.pipe(v.string(), v.minLength(1)),
});

export async function action({ request, context }: Route.ActionArgs) {
  const auth = context.get(authContext);
  const audit = context.get(auditContext);
  const liveStore = context.get(headscaleLiveStoreContext);
  const { principal, api } = await context.get(requestApiContext)(request);

  if (!auth.can(principal, Capabilities.write_machines)) {
    return data({ ok: false, error: "You don't have permission to do this." }, { status: 403 });
  }

  const values = formValues(await request.formData());
  const intent = String(values.intent ?? "");

  try {
    if (intent === "accept") {
      const parsed = parseValues(acceptSchema, values);
      if (!parsed.ok) {
        return data(
          { ok: false, error: Object.values(parsed.errors)[0] ?? "Invalid request." },
          { status: 400 },
        );
      }

      const node = await api.auth.register(parsed.data.user, parsed.data.auth_id);
      await Promise.all([
        liveStore.refresh(pendingRegistrationsResource, api),
        liveStore.refresh(nodesResource, api),
      ]);

      const actor = actorFromPrincipal(principal);
      await audit.record({
        ...actor,
        action: "machine.register",
        resourceType: "machine",
        resourceId: node.id,
        details: { name: node.givenName, user: parsed.data.user, method: "pending_approval" },
      });

      return data({ ok: true });
    }

    if (intent === "reject") {
      const parsed = parseValues(rejectSchema, values);
      if (!parsed.ok) {
        return data(
          { ok: false, error: Object.values(parsed.errors)[0] ?? "Invalid request." },
          { status: 400 },
        );
      }

      await api.auth.reject(parsed.data.auth_id);
      await liveStore.refresh(pendingRegistrationsResource, api);

      const actor = actorFromPrincipal(principal);
      const redactedAuthId = parsed.data.auth_id.replace(/^(hskey-authreq-).*/, "$1***");
      await audit.record({
        ...actor,
        action: "machine.reject",
        resourceType: "machine",
        resourceId: redactedAuthId,
        details: { method: "pending_approval" },
      });

      return data({ ok: true });
    }

    return data({ ok: false, error: "This action isn't supported." }, { status: 400 });
  } catch (error) {
    const message =
      headscaleErrorMessage(error) ??
      (error instanceof Error && error.message.trim() !== ""
        ? error.message
        : "Unable to complete the request.");
    const status = isDataWithApiError(error) ? error.data.statusCode : 500;

    return data({ ok: false, error: message }, { status });
  }
}
