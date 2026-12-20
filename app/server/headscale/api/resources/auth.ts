import type { Machine, PendingRegistration } from "~/types";

import type { Capabilities } from "../capabilities";
import { isDataWithApiError } from "../error-client";
import type { Transport } from "../transport";

export interface AuthApi {
  /**
   * Approve a pending Headscale authentication request.
   * Used by the Headplane agent to auto-approve its own registration.
   */
  approve(authId: string): Promise<void>;
  /**
   * List interactive node registrations waiting for an administrator.
   * Returns an empty list on Headscale versions without the endpoint.
   */
  listPending(): Promise<PendingRegistration[]>;
  /** Register a pending node under the given user. */
  register(user: string, authId: string): Promise<Machine>;
  /** Reject a pending authentication request. */
  reject(authId: string): Promise<void>;
}

export function makeAuthApi(
  transport: Transport,
  _capabilities: Capabilities,
  apiKey: string,
): AuthApi {
  return {
    approve: async (authId) => {
      await transport.request({
        method: "POST",
        path: "v1/auth/approve",
        apiKey,
        body: { authId },
      });
    },
    listPending: async () => {
      try {
        const { registrations } = await transport.request<{
          registrations: PendingRegistration[];
        }>({
          method: "GET",
          path: "v1/auth/pending",
          apiKey,
        });
        return registrations;
      } catch (error) {
        if (isDataWithApiError(error) && error.data.statusCode === 404) {
          return [];
        }
        throw error;
      }
    },
    register: async (user, authId) => {
      const { node } = await transport.request<{ node: Machine }>({
        method: "POST",
        path: "v1/auth/register",
        apiKey,
        body: { user, authId },
      });
      return node;
    },
    reject: async (authId) => {
      await transport.request({
        method: "POST",
        path: "v1/auth/reject",
        apiKey,
        body: { authId },
      });
    },
  };
}
