import { X } from "lucide-react";
import type { JSX } from "react";

import FilterDropdown from "~/components/filter-dropdown";
import type { User } from "~/types/User";
import cn from "~/utils/cn";
import { formatOS } from "~/utils/host-info";
import type { PopulatedNode } from "~/utils/node-info";
import { getUserDisplayName } from "~/utils/user";

import { useMachineFilterParams } from "../hooks/use-machine-filter-params";

const STATUS_OPTIONS = [
  { value: "online", label: "Online" },
  { value: "offline", label: "Offline" },
  { value: "expired", label: "Expired" },
] as const;

const ROUTE_OPTIONS = [
  { value: "exit-node", label: "Exit node" },
  { value: "subnet", label: "Subnet router" },
] as const;

const EXPIRY_OPTIONS = [
  { value: "expired", label: "Expired" },
  { value: "expiring", label: "Expiring" },
  { value: "never", label: "No expiry" },
] as const;

const ATTENTION_OPTIONS = [
  { value: "needs-update", label: "Needs update" },
  { value: "expiring-soon", label: "Expiring soon" },
  { value: "unapproved", label: "Unapproved" },
  { value: "problems", label: "Has problems" },
] as const;

interface MachineFiltersProps {
  users: User[];
  populatedNodes: PopulatedNode[];
  groups: string[];
}

export function MachineFilters({
  users,
  populatedNodes,
  groups,
}: MachineFiltersProps): JSX.Element {
  const {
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
  } = useMachineFilterParams();

  const tagOwnedExists = populatedNodes.some((n) => !n.user);
  const userOptions = [
    ...(tagOwnedExists ? [{ value: "tag-owned", label: "Tag-owned" }] : []),
    ...users.map((u) => ({ value: u.name, label: getUserDisplayName(u) })),
  ];

  const untaggedExists = populatedNodes.some((n) => n.tags.length === 0);
  const tags = [...new Set(populatedNodes.flatMap((n) => n.tags))].filter(Boolean).sort();
  const tagOptions = tags.map((tag) => ({ value: tag, label: tag }));
  if (untaggedExists && tags.length > 0) {
    tagOptions.unshift({ value: "untagged", label: "(no tag)" });
  }

  const osOptions = Array.from(new Set(populatedNodes.map((n) => formatOS(n.hostInfo?.OS))))
    .sort()
    .map((os) => ({ value: os, label: os }));

  return (
    <>
      {userOptions.length > 0 && (
        <FilterDropdown
          label="User"
          onChange={(v) => setParam("user", v)}
          options={userOptions}
          value={filterUser}
        />
      )}
      {groups.length > 0 && (
        <FilterDropdown
          label="Group"
          onChange={(v) => setParam("group", v)}
          options={groups.map((group) => ({ value: group, label: group }))}
          value={filterGroup}
        />
      )}
      {tagOptions.length > 0 && (
        <FilterDropdown
          label="Tag"
          onChange={(v) => setParam("tag", v)}
          options={tagOptions}
          value={filterTag}
        />
      )}
      <FilterDropdown
        label="Status"
        onChange={(v) => setParam("status", v)}
        options={STATUS_OPTIONS}
        value={filterStatus}
      />
      <FilterDropdown
        label="Route"
        onChange={(v) => setParam("route", v)}
        options={ROUTE_OPTIONS}
        value={filterRoute}
      />
      {osOptions.length > 0 && (
        <FilterDropdown
          label="OS"
          onChange={(v) => setParam("os", v)}
          options={osOptions}
          value={filterOS}
        />
      )}
      <FilterDropdown
        label="Expiry"
        onChange={(v) => setParam("expiry", v)}
        options={EXPIRY_OPTIONS}
        value={filterExpiry}
      />
      <FilterDropdown
        label="Attention"
        onChange={(v) => setParam("attention", v)}
        options={ATTENTION_OPTIONS}
        value={filterAttention}
      />
      {hasActiveFilters && (
        <button
          className={cn(
            "flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium",
            "border border-line",
            "text-muted",
            "hover:border-line-strong",
          )}
          onClick={clearFilters}
          type="button"
        >
          Clear filters
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </>
  );
}
