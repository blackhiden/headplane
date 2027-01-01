import type { Machine, PendingRoute } from "~/types";

import type { Capabilities } from "../capabilities";
import { isDataWithApiError } from "../error-client";
import type { Transport } from "../transport";

interface RawMachine extends Omit<Machine, "tags"> {
  tags?: string[];
  forcedTags?: string[];
  validTags?: string[];
  invalidTags?: string[];
}

// When enabling expiry we set it to 180 days, following Tailscale.
export const KEY_EXPIRY_DAYS = 180;

export interface NodeApi {
  list(): Promise<Machine[]>;
  get(id: string): Promise<Machine>;
  approve(id: string, approved?: boolean): Promise<void>;
  delete(id: string): Promise<void>;
  register(user: string, key: string): Promise<Machine>;
  approveRoutes(id: string, routes: string[]): Promise<void>;
  /**
   * List routes announced by nodes that are not yet approved.
   * Returns an empty list on Headscale versions without the endpoint.
   */
  listPendingRoutes(): Promise<PendingRoute[]>;
  expire(id: string): Promise<void>;
  rename(id: string, newName: string): Promise<void>;
  setTags(id: string, tags: string[]): Promise<void>;
  toggleExpiry(nodeId: string, disableExpiry: boolean): Promise<void>;
  /**
   * Reassign a node to a different user. Only present when
   * `capabilities.nodeOwnerIsImmutable` is false (Headscale < 0.28).
   */
  reassignUser?: (id: string, user: string) => Promise<void>;
}

export function makeNodeApi(
  transport: Transport,
  capabilities: Capabilities,
  apiKey: string,
): NodeApi {
  function normalize(raw: RawMachine): Machine {
    // Nodes reach the browser, and Headscale can include the full key here.
    const preAuthKey = raw.preAuthKey && { ephemeral: raw.preAuthKey.ephemeral };
    if (capabilities.nodeTagsAreFlat) {
      return { ...raw, preAuthKey, tags: raw.tags ?? [] } as Machine;
    }

    const tags = Array.from(new Set([...(raw.forcedTags ?? []), ...(raw.validTags ?? [])]));
    return { ...raw, preAuthKey, tags } as Machine;
  }

  interface ClientInfo {
    clientVersion: string;
    os: string;
    problems: string[];
    updateAvailable?: boolean;
    approved?: boolean;
  }

  async function fetchClientInfo(): Promise<Map<string, ClientInfo>> {
    const info = new Map<string, ClientInfo>();
    let pageToken: string | undefined;

    do {
      const page = await transport.request<{
        nodes?: Array<{
          nodeKey?: string;
          clientVersion?: string;
          os?: string;
          problems?: string[];
          updateAvailable?: boolean;
          approved?: boolean;
        }>;
        nextPageToken?: string;
      }>({
        method: "GET",
        path: "headscale/v0/nodes",
        apiKey,
        query: { pageSize: 1000, ...(pageToken ? { pageToken } : {}) },
      });

      for (const node of page.nodes ?? []) {
        if (node.nodeKey) {
          info.set(node.nodeKey, {
            clientVersion: node.clientVersion ?? "",
            os: node.os ?? "",
            problems: node.problems ?? [],
            updateAvailable: node.updateAvailable,
            approved: node.approved,
          });
        }
      }

      pageToken = page.nextPageToken || undefined;
    } while (pageToken);

    return info;
  }

  const api: NodeApi = {
    list: async () => {
      const [{ nodes }, clientInfo] = await Promise.all([
        transport.request<{ nodes: RawMachine[] }>({
          method: "GET",
          path: "v1/node",
          apiKey,
        }),
        capabilities.nodeClientInfoSupported
          ? fetchClientInfo().catch(() => new Map<string, ClientInfo>())
          : Promise.resolve(new Map<string, ClientInfo>()),
      ]);

      return nodes.map((raw) => {
        const node = normalize(raw);
        const info = clientInfo.get(node.nodeKey);
        if (!info) return node;
        return {
          ...node,
          clientVersion: info.clientVersion || node.clientVersion,
          os: info.os || node.os,
          problems: info.problems,
          updateAvailable: info.updateAvailable,
          approved: info.approved,
        };
      });
    },
    get: async (id) => {
      const { node } = await transport.request<{ node: RawMachine }>({
        method: "GET",
        path: `v1/node/${id}`,
        apiKey,
      });
      return normalize(node);
    },
    approve: async (id, approved = true) => {
      await transport.request({
        method: "PUT",
        path: `headscale/v0/nodes/${id}/approval`,
        apiKey,
        body: { approved },
      });
    },
    delete: async (id) => {
      await transport.request({ method: "DELETE", path: `v1/node/${id}`, apiKey });
    },
    register: async (user, key) => {
      // Headscale's node registration endpoint expects the key as both the
      // query string and body input. Pre 0.29 also expects the raw ID, 0.29+
      // expects the full `hskey-authreq-<id>` pattern.
      const registerKey = capabilities.registerKeyIncludesAuthReqPrefix
        ? key
        : key.replace(/^hskey-authreq-/, "");

      const qp = new URLSearchParams();
      qp.append("user", user);
      qp.append("key", registerKey);

      const { node } = await transport.request<{ node: RawMachine }>({
        method: "POST",
        path: `v1/node/register?${qp.toString()}`,
        apiKey,
        body: { user, key: registerKey },
      });

      return normalize(node);
    },
    approveRoutes: async (id, routes) => {
      await transport.request({
        method: "POST",
        path: `v1/node/${id}/approve_routes`,
        apiKey,
        body: { routes },
      });
    },
    listPendingRoutes: async () => {
      try {
        const { routes } = await transport.request<{ routes: PendingRoute[] }>({
          method: "GET",
          path: "v1/node/routes/pending",
          apiKey,
        });
        return routes;
      } catch (error) {
        if (isDataWithApiError(error) && error.data.statusCode === 404) {
          return [];
        }
        throw error;
      }
    },
    expire: async (id) => {
      await transport.request({ method: "POST", path: `v1/node/${id}/expire`, apiKey });
    },
    rename: async (id, newName) => {
      await transport.request({
        method: "POST",
        path: `v1/node/${id}/rename/${encodeURIComponent(newName)}`,
        apiKey,
      });
    },
    setTags: async (id, tags) => {
      await transport.request({
        method: "POST",
        path: `v1/node/${id}/tags`,
        apiKey,
        body: { tags },
      });
    },
    toggleExpiry: async (nodeId, disableExpiry) => {
      const expiry = new Date(Date.now() + KEY_EXPIRY_DAYS * 86_400_000).toISOString();
      const query = disableExpiry ? "disableExpiry=true" : `expiry=${encodeURIComponent(expiry)}`;

      await transport.request({
        method: "POST",
        path: `v1/node/${nodeId}/expire?${query}`,
        apiKey,
      });
    },
  };

  if (!capabilities.nodeOwnerIsImmutable) {
    api.reassignUser = async (id, user) => {
      await transport.request({
        method: "POST",
        path: `v1/node/${id}/user`,
        apiKey,
        body: { user },
      });
    };
  }

  return api;
}
