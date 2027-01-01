import { useSearchParams } from "react-router";

import type { AttentionFilter } from "~/utils/node-info";

export interface MachineFilterParams {
  filterUser: string | null;
  filterTag: string | null;
  filterGroup: string | null;
  filterStatus: "online" | "offline" | "expired" | null;
  filterRoute: "exit-node" | "subnet" | null;
  filterOS: string | null;
  filterExpiry: "expired" | "expiring" | "never" | null;
  filterAttention: AttentionFilter | null;
  hasActiveFilters: boolean;
  setParam: (key: string, value: string | null) => void;
  clearFilters: () => void;
}

export function useMachineFilterParams(): MachineFilterParams {
  const [searchParams, setSearchParams] = useSearchParams();

  const filterUser = searchParams.get("user");
  const filterTag = searchParams.get("tag");
  const filterGroup = searchParams.get("group");
  const filterStatus = searchParams.get("status") as MachineFilterParams["filterStatus"];
  const filterRoute = searchParams.get("route") as MachineFilterParams["filterRoute"];
  const filterOS = searchParams.get("os");
  const filterExpiry = searchParams.get("expiry") as MachineFilterParams["filterExpiry"];
  const filterAttention = searchParams.get("attention") as MachineFilterParams["filterAttention"];

  const hasActiveFilters =
    filterUser !== null ||
    filterTag !== null ||
    filterGroup !== null ||
    filterStatus !== null ||
    filterRoute !== null ||
    filterOS !== null ||
    filterExpiry !== null ||
    filterAttention !== null;

  // Read from the window, since the router doesn't see `q` change while typing.
  const setParam = (key: string, value: string | null) => {
    setSearchParams(() => {
      const next = new URLSearchParams(window.location.search);
      if (value === null) next.delete(key);
      else next.set(key, value);
      return next;
    });
  };

  const clearFilters = () => {
    setSearchParams(() => {
      const next = new URLSearchParams();
      const q = new URLSearchParams(window.location.search).get("q");
      if (q) next.set("q", q);
      return next;
    });
  };

  return {
    filterUser,
    filterTag,
    filterGroup,
    filterStatus,
    filterRoute,
    filterOS,
    filterExpiry,
    filterAttention,
    hasActiveFilters,
    setParam,
    clearFilters,
  };
}
