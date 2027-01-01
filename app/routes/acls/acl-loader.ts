import {
  authContext,
  headscaleContext,
  headscaleLiveStoreContext,
  policyHistoryContext,
  requestApiContext,
} from "~/server/context";
import { isDataWithApiError } from "~/server/headscale/api/error-client";
import { nodesResource, usersResource } from "~/server/headscale/live-store";
import { Capabilities } from "~/server/web/roles";
import type { Machine } from "~/types";
import { parsePolicy } from "~/utils/acl-policy";
import { buildCleanupReport, emptyCleanupReport, type CleanupReport } from "~/utils/cleanup";
import log from "~/utils/log";

import type { Route } from "./+types/overview";

export interface PolicyHistoryView {
  id: string;
  policy: string;
  note: string | null;
  createdAt: string;
}

// The logic for deciding policy factors is very complicated because
// there are so many factors that need to be accounted for:
// 1. Does the user have permission to read the policy?
// 2. Does the user have permission to write to the policy?
// 3. Is the Headscale policy in file or database mode?
//    If database, we can read/write easily via the API.
//    If in file mode, we can only write if the Headscale config is available.
export async function aclLoader({ request, context }: Route.LoaderArgs) {
  const auth = context.get(authContext);
  const getRequestApi = context.get(requestApiContext);
  const headscaleLiveStore = context.get(headscaleLiveStoreContext);
  const policyHistory = context.get(policyHistoryContext);

  const principal = await auth.requireCapability(request, Capabilities.read_policy);

  const flags = {
    // Can the user write to the ACL policy
    access: auth.can(principal, Capabilities.write_policy),
    writable: false,
    canEditGrants: context.get(headscaleContext).capabilities.policySupportsGrants,
    policy: "",
    // Context for the visual editor; both are optional.
    users: [] as string[],
    tagUsage: [] as { tag: string; nodes: string[] }[],
    cleanup: emptyCleanupReport() as CleanupReport,
    history: [] as PolicyHistoryView[],
  };

  flags.history = (await policyHistory.list(25)).map((entry) => ({
    id: entry.id,
    policy: entry.policy,
    note: entry.note,
    createdAt: entry.createdAt.toISOString(),
  }));

  // Try to load the ACL policy from the API.
  const { api } = await getRequestApi(request);
  let nodes: Machine[] = [];

  try {
    const [nodesSnap, usersSnap] = await Promise.all([
      headscaleLiveStore.get(nodesResource, api),
      headscaleLiveStore.get(usersResource, api),
    ]);

    nodes = nodesSnap.data;
    flags.users = usersSnap.data.map((user) => user.name).sort();

    const usage = new Map<string, string[]>();
    for (const node of nodes) {
      for (const tag of node.tags) {
        usage.set(tag, [...(usage.get(tag) ?? []), node.givenName || node.name]);
      }
    }
    flags.tagUsage = Array.from(usage.entries())
      .map(([tag, tagNodes]) => ({ tag, nodes: tagNodes }))
      .sort((a, b) => a.tag.localeCompare(b.tag));
  } catch (error) {
    log.warn("api", "Failed to load ACL editor context: %s", String(error));
  }

  function cleanupFor(policy: string) {
    const parsed = parsePolicy(policy);
    return parsed.ok ? buildCleanupReport(parsed.policy, nodes) : emptyCleanupReport();
  }

  try {
    const { policy, updatedAt } = await api.policy.get();
    flags.writable = updatedAt !== null;
    flags.policy = policy;
    flags.cleanup = cleanupFor(policy);
    return flags;
  } catch (error) {
    // Database mode before the first save. Any other failure must not look
    // like an empty policy, or saving one would replace the real policy.
    if (isDataWithApiError(error) && error.data.rawData.includes("acl policy not found")) {
      flags.policy = "";
      flags.writable = true;
      flags.cleanup = cleanupFor("");
      return flags;
    }

    // File mode without a file, which is Headscale's default configuration.
    if (
      isDataWithApiError(error) &&
      String(error.data.data?.message).startsWith('reading policy from path "":')
    ) {
      flags.cleanup = cleanupFor("");
      return flags;
    }

    throw error;
  }
}
