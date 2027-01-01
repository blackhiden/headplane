import type { JSX } from "react";

import cn from "~/utils/cn";
import {
  ATTENTION_FILTERS,
  ATTENTION_MATCH,
  type AttentionFilter,
  type PopulatedNode,
} from "~/utils/node-info";

const LABELS: Record<AttentionFilter, string> = {
  "needs-update": "Needs update",
  "expiring-soon": "Expiring soon",
  unapproved: "Unapproved",
  problems: "Has problems",
};

const TONES: Record<AttentionFilter, string> = {
  "needs-update": "text-warn",
  "expiring-soon": "text-warn",
  unapproved: "text-bad",
  problems: "text-bad",
};

interface AttentionSummaryProps {
  nodes: PopulatedNode[];
  latestVersion?: string;
  active: AttentionFilter | null;
  onSelect: (filter: AttentionFilter | null) => void;
}

export default function AttentionSummary({
  nodes,
  latestVersion,
  active,
  onSelect,
}: AttentionSummaryProps): JSX.Element {
  const counts = {
    "needs-update": nodes.filter((node) => ATTENTION_MATCH["needs-update"](node, latestVersion))
      .length,
    "expiring-soon": nodes.filter((node) => ATTENTION_MATCH["expiring-soon"](node)).length,
    unapproved: nodes.filter((node) => ATTENTION_MATCH["unapproved"](node)).length,
    problems: nodes.filter((node) => ATTENTION_MATCH["problems"](node)).length,
  } satisfies Record<AttentionFilter, number>;

  return (
    <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {ATTENTION_FILTERS.map((filter) => {
        const count = counts[filter];
        const isActive = active === filter;
        return (
          <button
            aria-pressed={isActive}
            className={cn(
              "rounded-lg border px-3 py-2 text-left transition-colors",
              isActive
                ? "border-accent/40 bg-accent-subtle"
                : "border-line bg-surface hover:border-line-strong",
            )}
            key={filter}
            onClick={() => onSelect(isActive ? null : filter)}
            type="button"
          >
            <span className="text-muted block text-xs">{LABELS[filter]}</span>
            <span
              className={cn(
                "block text-lg font-semibold tabular-nums",
                count > 0 ? TONES[filter] : "text-faint",
              )}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
