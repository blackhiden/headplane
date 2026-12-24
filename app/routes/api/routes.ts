import { data } from "react-router";
import * as v from "valibot";

import { actorFromPrincipal } from "~/server/audit";
import {
  auditContext,
  authContext,
  headscaleLiveStoreContext,
  rejectedRoutesContext,
  requestApiContext,
} from "~/server/context";
import { headscaleErrorMessage, isDataWithApiError } from "~/server/headscale/api/error-client";
import { nodesResource, pendingRoutesResource } from "~/server/headscale/live-store";
import { Capabilities } from "~/server/web/roles";
import { formValues, parseValues } from "~/utils/form";

import type { Route } from "./+types/routes";

const acceptSchema = v.object({
  intent: v.literal("accept"),
  node_id: v.pipe(v.string(), v.minLength(1)),
  route: v.pipe(v.string(), v.minLength(1)),
});

const rejectSchema = v.object({
  intent: v.literal("reject"),
  node_id: v.pipe(v.string(), v.minLength(1)),
  route: v.pipe(v.string(), v.minLength(1)),
});

export async function action({ request, context }: Route.ActionArgs) {
  const auth = context.get(authContext);
  const audit = context.get(auditContext);
  const liveStore = context.get(headscaleLiveStoreContext);
  const rejectedRoutes = context.get(rejectedRoutesContext);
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

      const node = await api.nodes.get(parsed.data.node_id);
      const approved = node.approvedRoutes.includes(parsed.data.route)
        ? node.approvedRoutes
        : [...node.approvedRoutes, parsed.data.route];

      await api.nodes.approveRoutes(node.id, approved);
      await rejectedRoutes.clear(node.id, parsed.data.route);
      await Promise.all([
        liveStore.refresh(pendingRoutesResource, api),
        liveStore.refresh(nodesResource, api),
      ]);

      const actor = actorFromPrincipal(principal);
      await audit.record({
        ...actor,
        action: "machine.routes",
        resourceType: "machine",
        resourceId: node.id,
        details: { name: node.givenName, routes: approved, method: "pending_approval" },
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

      await rejectedRoutes.reject(parsed.data.node_id, parsed.data.route);
      await liveStore.refresh(pendingRoutesResource, api);

      const actor = actorFromPrincipal(principal);
      await audit.record({
        ...actor,
        action: "machine.route_reject",
        resourceType: "machine",
        resourceId: parsed.data.node_id,
        details: { route: parsed.data.route, method: "pending_approval" },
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
