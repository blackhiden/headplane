import * as v from "valibot";

import {
  annotationsContext,
  authContext,
  headscaleLiveStoreContext,
  requestApiContext,
} from "~/server/context";
import type { HeadscaleClient } from "~/server/headscale/api";
import { isDataWithApiError } from "~/server/headscale/api/error-client";
import { usersResource } from "~/server/headscale/live-store";
import { ActionError, createAction } from "~/server/web/actions";
import { type AuthService, isUserPrincipal } from "~/server/web/auth";
import { Capabilities, Roles, type Role } from "~/server/web/roles";
import { isValidGroupName, parsePolicy, serializePolicy, setUserGroups } from "~/utils/acl-policy";
import { normalizeAnnotationInput } from "~/utils/annotations";
import { invalid, list, ok } from "~/utils/form";

import { username } from "./schemas";

const id = v.pipe(v.string(), v.minLength(1));
const optionalText = v.pipe(
  v.optional(v.string(), ""),
  v.trim(),
  v.transform((value) => value || undefined),
);
const optionalNote = v.optional(v.string(), "");

// Bulk dialogs submit a comma-separated list in a single form field.
const userIds = v.pipe(
  v.string(),
  v.transform((value) => [
    ...new Set(
      value
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item !== ""),
    ),
  ]),
  v.check((ids) => ids.length > 0, "Select at least one user."),
);

const assignableRoles = Object.keys(Roles).filter((role) => role !== "owner") as Exclude<
  Role,
  "owner"
>[];

export const userAction = createAction({
  capability: Capabilities.write_users,
  async setup({ request, context }) {
    const { principal, api } = await context.get(requestApiContext)(request);
    const liveStore = context.get(headscaleLiveStoreContext);

    return {
      principal,
      api,
      annotations: context.get(annotationsContext),
      auth: context.get(authContext),
      refresh: () => liveStore.refresh(usersResource, api),
    };
  },
  intents: {
    create: {
      fields: { name: username, display_name: optionalText, email: optionalText },
      async handler(input, { api, refresh }) {
        await requireFreeName(api, input.name);
        await api.users.create({
          name: input.name,
          displayName: input.display_name,
          email: input.email,
        });
        await refresh();
        return ok("User created");
      },
    },
    delete: {
      fields: { headscale_user_id: id },
      async handler(input, { api, annotations, auth, refresh }) {
        await deleteHeadscaleUser(api, auth, input.headscale_user_id);
        await annotations.remove("headscale_user", input.headscale_user_id);
        await refresh();
        return ok("User deleted");
      },
    },
    batch_delete: {
      fields: { user_ids: userIds },
      async handler(input, { api, annotations, auth, refresh }) {
        for (const userId of input.user_ids) {
          await deleteHeadscaleUser(api, auth, userId);
          await annotations.remove("headscale_user", userId);
        }

        await refresh();
        return ok(`${input.user_ids.length} ${userCount(input.user_ids.length)} deleted`);
      },
    },
    batch_disable: {
      fields: { user_ids: userIds },
      async handler(input, { api, refresh }) {
        await Promise.all(input.user_ids.map((userId) => api.users.setDisabled(userId, true)));
        await refresh();
        return ok(`${input.user_ids.length} ${userCount(input.user_ids.length)} disabled`);
      },
    },
    batch_enable: {
      fields: { user_ids: userIds },
      async handler(input, { api, refresh }) {
        await Promise.all(input.user_ids.map((userId) => api.users.setDisabled(userId, false)));
        await refresh();
        return ok(`${input.user_ids.length} ${userCount(input.user_ids.length)} enabled`);
      },
    },
    edit: {
      fields: {
        headscale_user_id: id,
        name: username,
        display_name: optionalText,
        email: optionalText,
        groups: list(),
      },
      async handler(input, { api, annotations, refresh }) {
        const [user] = await api.users.list({ id: input.headscale_user_id });
        if (!user || user.id !== input.headscale_user_id) {
          throw new ActionError("This user no longer exists.", 404);
        }

        const existing = await annotations.get("headscale_user", user.id);
        const parsed = normalizeAnnotationInput(input.groups, existing?.note ?? "");
        if (!parsed.ok) {
          return invalid({ form: parsed.error });
        }

        if (input.name !== user.name) {
          if (user.provider === "oidc") {
            throw new ActionError("Users managed by OIDC can't be renamed.", 403);
          }

          await requireFreeName(api, input.name);
          await api.users.rename(user.id, input.name);
        }

        await annotations.update("headscale_user", user.id, {
          groups: parsed.annotation.groups,
          note: parsed.annotation.note,
          displayName:
            input.display_name && input.display_name !== user.displayName
              ? input.display_name
              : null,
          email: input.email && input.email !== user.email ? input.email : null,
        });

        await refresh();
        return ok("User updated");
      },
    },
    reassign: {
      fields: { headplane_user_id: id, role: v.picklist(assignableRoles, "Choose a role.") },
      async handler(input, { auth }) {
        const user = await requireHeadplaneUser(auth, input.headplane_user_id);
        if (user.role === "owner") {
          throw new ActionError("Transfer ownership to change the owner's role.", 403);
        }

        if (!(await auth.reassignUser(user.id, input.role))) {
          throw new ActionError("Couldn't change the role. Try again.", 500);
        }

        return ok("Role changed");
      },
    },
    transfer: {
      fields: { headplane_user_id: id },
      async handler(input, { auth, principal }) {
        if (!isUserPrincipal(principal) || principal.user.role !== "owner") {
          throw new ActionError("Only the owner can transfer ownership.", 403);
        }

        const target = await requireHeadplaneUser(auth, input.headplane_user_id);
        if (target.id === principal.user.id) {
          throw new ActionError("You already own Headplane.");
        }

        if (!(await auth.transferOwnership(principal.user.id, input.headplane_user_id))) {
          throw new ActionError("Couldn't transfer ownership. Try again.", 500);
        }

        return ok("Ownership transferred");
      },
    },
    link: {
      fields: {
        headplane_user_id: id,
        headscale_user_id: v.pipe(v.string(), v.minLength(1, "Choose a Headscale user.")),
      },
      async handler(input, { api, auth }) {
        const user = await requireHeadplaneUser(auth, input.headplane_user_id);
        const [headscaleUser] = await api.users.list({ id: input.headscale_user_id });
        if (headscaleUser?.id !== input.headscale_user_id) {
          throw new ActionError("That Headscale user no longer exists.", 404);
        }

        if (!(await auth.linkHeadscaleUser(user.id, headscaleUser.id))) {
          throw new ActionError("That Headscale user is already linked to another account.", 409);
        }

        return ok("Headscale user linked");
      },
    },
    update_groups: {
      // Group membership lives in the policy, so `write_policy` is needed too.
      capability: Capabilities.write_policy,
      fields: { user_name: id, groups: list() },
      async handler(input, { api }) {
        const groups = input.groups.map((group) => group.trim()).filter((group) => group !== "");
        const invalidGroups = groups.filter((group) => !isValidGroupName(group));
        if (invalidGroups.length > 0) {
          return invalid({ form: `Invalid group name: ${invalidGroups.join(", ")}` });
        }

        const { policy } = await api.policy.get();
        const parsed = parsePolicy(policy);
        if (!parsed.ok) {
          throw new ActionError(`The ACL policy couldn't be parsed: ${parsed.error}`);
        }

        try {
          await api.policy.set(
            serializePolicy(setUserGroups(parsed.policy, input.user_name, groups)),
          );
        } catch (error) {
          // Headscale refuses policy writes in `file` mode. The UI hides group
          // editing then, but a stale page can still get here.
          if (isDataWithApiError(error) && error.data.rawData.includes("update is disabled")) {
            throw new ActionError(
              "The ACL policy is read-only. Set `policy.mode` to `database` in your Headscale configuration to edit groups.",
              403,
            );
          }

          throw error;
        }

        return ok("Groups updated");
      },
    },
    update_metadata: {
      fields: { headscale_user_id: id, groups: list(), note: optionalNote },
      async handler(input, { api, annotations }) {
        const parsed = normalizeAnnotationInput(input.groups, input.note);
        if (!parsed.ok) {
          return invalid({ form: parsed.error });
        }

        const [user] = await api.users.list({ id: input.headscale_user_id });
        if (!user || user.id !== input.headscale_user_id) {
          throw new ActionError("This user no longer exists.", 404);
        }

        const existing = await annotations.get("headscale_user", user.id);
        await annotations.update("headscale_user", user.id, {
          ...parsed.annotation,
          displayName: existing?.displayName ?? null,
          email: existing?.email ?? null,
        });
        return ok("Groups and note updated");
      },
    },
  },
});

async function deleteHeadscaleUser(
  api: HeadscaleClient,
  auth: AuthService,
  headscaleUserId: string,
) {
  await api.users.delete(headscaleUserId);
  for (const user of await auth.listUsers()) {
    if (user.headscale_user_id === headscaleUserId) {
      await auth.unlinkHeadscaleUser(user.id);
    }
  }
}

function userCount(count: number) {
  return count === 1 ? "user" : "users";
}

async function requireFreeName(api: HeadscaleClient, name: string) {
  const [existing] = await api.users.list({ name });
  if (existing?.name === name) {
    throw new ActionError(`A user named ${name} already exists.`, 409);
  }
}

async function requireHeadplaneUser(auth: AuthService, id: string) {
  const user = (await auth.listUsers()).find((user) => user.id === id);
  if (!user) {
    throw new ActionError("This user no longer exists.", 404);
  }

  return user;
}
