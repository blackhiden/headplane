import { redirect } from "react-router";
import * as v from "valibot";

import {
  annotationsContext,
  authContext,
  headscaleContext,
  headscaleLiveStoreContext,
  requestApiContext,
} from "~/server/context";
import { isDataWithApiError } from "~/server/headscale/api/error-client";
import { nodesResource } from "~/server/headscale/live-store";
import { ActionError, createAction } from "~/server/web/actions";
import { Capabilities } from "~/server/web/roles";
import { normalizeAnnotationInput } from "~/utils/annotations";
import { invalid, list, ok } from "~/utils/form";
import { normalizeRegistrationKey } from "~/utils/register-key";

import { machineName } from "./schemas";

const nodeId = v.pipe(v.string(), v.minLength(1));
const toggle = v.picklist(["true", "false"]);

// Bulk dialogs submit comma-separated lists in single form fields.
const splitList = v.pipe(
  v.string(),
  v.transform((value) =>
    value
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item !== ""),
  ),
);
const nodeIds = v.pipe(
  splitList,
  v.check((ids) => ids.length > 0, "Select at least one machine."),
);
const tags = splitList;
const optionalNote = v.optional(v.string(), "");

export const machineAction = createAction({
  async setup({ request, context }) {
    const { principal, api } = await context.get(requestApiContext)(request);
    const annotations = context.get(annotationsContext);
    const auth = context.get(authContext);
    const liveStore = context.get(headscaleLiveStoreContext);
    const { capabilities } = context.get(headscaleContext);

    // Owners may rename, expire and delete; everything else needs write_machines.
    async function requireNode(id: string) {
      const node = await api.nodes.get(id).catch((error: unknown) => {
        if (isDataWithApiError(error) && error.data.statusCode === 404) {
          throw new ActionError("This machine no longer exists.", 404);
        }

        throw error;
      });

      if (auth.nodeAccess(principal, node) === "none") {
        throw new ActionError("You don't have permission to manage this machine.", 403);
      }

      return node;
    }

    return {
      principal,
      api,
      annotations,
      capabilities,
      requireNode,
      refresh: () => liveStore.refresh(nodesResource, api),
    };
  },
  intents: {
    register: {
      capability: Capabilities.write_machines,
      fields: {
        register_key: v.pipe(v.string(), v.minLength(1, "Paste the machine key.")),
        user: v.pipe(v.string(), v.minLength(1, "Choose an owner.")),
      },
      async handler(input, { api, refresh }) {
        const registrationKey = normalizeRegistrationKey(input.register_key);
        if (!registrationKey) {
          return invalid({
            register_key:
              "Paste the registration URL or full hskey-authreq-... key from tailscale up.",
          });
        }

        const node = await api.nodes.register(input.user, registrationKey);
        await refresh();
        return redirect(`/machines/${node.id}`);
      },
    },
    rename: {
      fields: { node_id: nodeId, name: machineName },
      async handler(input, { api, requireNode, refresh }) {
        const node = await requireNode(input.node_id);
        await api.nodes.rename(node.id, input.name);
        await refresh();
        return ok("Machine renamed");
      },
    },
    delete: {
      fields: { node_id: nodeId },
      async handler(input, { api, annotations, requireNode, refresh }) {
        const node = await requireNode(input.node_id);
        await api.nodes.delete(node.id);
        await annotations.remove("machine", node.id);
        await refresh();
        return redirect("/machines");
      },
    },
    expire: {
      fields: { node_id: nodeId },
      async handler(input, { api, requireNode, refresh }) {
        const node = await requireNode(input.node_id);
        await api.nodes.expire(node.id);
        await refresh();
        return ok("Machine expired");
      },
    },
    toggle_expiry: {
      capability: Capabilities.write_machines,
      fields: { node_id: nodeId, disable_expiry: toggle },
      async handler(input, { api, capabilities, requireNode, refresh }) {
        const node = await requireNode(input.node_id);
        const disableExpiry = input.disable_expiry === "true";

        // Older versions take this as a request to expire the machine now.
        if (disableExpiry && !capabilities.keyExpiryCanBeDisabled) {
          throw new ActionError("Turning off key expiry needs Headscale 0.29 or newer.");
        }

        await api.nodes.toggleExpiry(node.id, disableExpiry);
        await refresh();
        return ok(disableExpiry ? "Key expiry disabled" : "Key expiry enabled");
      },
    },
    update_tags: {
      capability: Capabilities.write_machines,
      fields: { node_id: nodeId, tags: list() },
      async handler(input, { api, requireNode, refresh }) {
        const node = await requireNode(input.node_id);
        const tags = input.tags.map((tag) => tag.trim()).filter((tag) => tag !== "");
        await api.nodes.setTags(node.id, tags);
        await refresh();
        return ok("Tags updated");
      },
    },
    update_metadata: {
      capability: Capabilities.write_machines,
      fields: { node_id: nodeId, groups: list(), note: optionalNote },
      async handler(input, { annotations, requireNode }) {
        const node = await requireNode(input.node_id);
        const parsed = normalizeAnnotationInput(input.groups, input.note);
        if (!parsed.ok) {
          return invalid({ form: parsed.error });
        }

        await annotations.update("machine", node.id, parsed.annotation);
        return ok("Groups and note updated");
      },
    },
    update_routes: {
      capability: Capabilities.write_machines,
      fields: { node_id: nodeId, routes: list(), enabled: toggle },
      async handler(input, { api, requireNode, refresh }) {
        const node = await requireNode(input.node_id);
        const routes = input.routes.map((route) => route.trim()).filter((route) => route !== "");
        const approved =
          input.enabled === "true"
            ? [...new Set([...node.approvedRoutes, ...routes])]
            : node.approvedRoutes.filter((route) => !routes.includes(route));

        await api.nodes.approveRoutes(node.id, approved);
        await refresh();
        return ok("Routes updated");
      },
    },
    reassign: {
      capability: Capabilities.write_machines,
      fields: {
        node_id: nodeId,
        user_id: v.pipe(v.string(), v.minLength(1, "Choose an owner.")),
      },
      async handler(input, { api, requireNode, refresh }) {
        const node = await requireNode(input.node_id);
        if (!api.nodes.reassignUser) {
          throw new ActionError(
            "Changing a machine's owner isn't supported on this Headscale version.",
          );
        }

        await api.nodes.reassignUser(node.id, input.user_id);
        await refresh();
        return ok("Owner changed");
      },
    },
    batch_expire: {
      fields: { node_ids: nodeIds },
      async handler(input, { api, requireNode, refresh }) {
        const nodes = await Promise.all(input.node_ids.map((id) => requireNode(id)));
        await Promise.all(nodes.map((node) => api.nodes.expire(node.id)));
        await refresh();
        return ok(`${nodes.length} ${nodes.length === 1 ? "machine" : "machines"} expired`);
      },
    },
    batch_approve: {
      capability: Capabilities.write_machines,
      fields: { node_ids: nodeIds },
      async handler(input, { api, capabilities, requireNode, refresh }) {
        if (!capabilities.nodeApprovalSupported) {
          throw new ActionError(
            "Approving machines needs a Headscale version with the v0 node approval endpoint.",
          );
        }

        const nodes = await Promise.all(input.node_ids.map((id) => requireNode(id)));
        const pending = nodes.filter((node) => node.approved === false);
        await Promise.all(pending.map((node) => api.nodes.approve(node.id, true)));
        await refresh();
        return ok(`${pending.length} ${pending.length === 1 ? "machine" : "machines"} approved`);
      },
    },
    batch_approve_routes: {
      capability: Capabilities.write_machines,
      fields: { node_ids: nodeIds },
      async handler(input, { api, requireNode, refresh }) {
        const nodes = await Promise.all(input.node_ids.map((id) => requireNode(id)));
        let updated = 0;
        for (const node of nodes) {
          const waiting = node.availableRoutes.filter(
            (route) => !node.approvedRoutes.includes(route),
          );
          if (waiting.length === 0) {
            continue;
          }

          await api.nodes.approveRoutes(node.id, [
            ...new Set([...node.approvedRoutes, ...waiting]),
          ]);
          updated++;
        }
        await refresh();
        return ok(`Routes approved on ${updated} ${updated === 1 ? "machine" : "machines"}`);
      },
    },
    batch_delete: {
      fields: { node_ids: nodeIds },
      async handler(input, { api, annotations, requireNode, refresh }) {
        const nodes = await Promise.all(input.node_ids.map((id) => requireNode(id)));
        await Promise.all(nodes.map((node) => api.nodes.delete(node.id)));
        await Promise.all(nodes.map((node) => annotations.remove("machine", node.id)));
        await refresh();
        return ok(`${nodes.length} ${nodes.length === 1 ? "machine" : "machines"} removed`);
      },
    },
    batch_update_tags: {
      capability: Capabilities.write_machines,
      fields: { node_ids: nodeIds, tags },
      async handler(input, { api, requireNode, refresh }) {
        const nodes = await Promise.all(input.node_ids.map((id) => requireNode(id)));
        await Promise.all(nodes.map((node) => api.nodes.setTags(node.id, input.tags)));
        await refresh();
        return ok(`Tags updated on ${nodes.length} ${nodes.length === 1 ? "machine" : "machines"}`);
      },
    },
  },
});
