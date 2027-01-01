import type { JSX } from "react";

import { countOperatingSystems, countTailscaleVersions } from "~/utils/machine-overview";
import { needsUpdate, type PopulatedNode } from "~/utils/node-info";

interface SoftwareOverviewProps {
  nodes: PopulatedNode[];
  latestVersion?: string;
}

export default function SoftwareOverview({
  nodes,
  latestVersion,
}: SoftwareOverviewProps): JSX.Element | null {
  const versions = countTailscaleVersions(nodes);
  const operatingSystems = countOperatingSystems(nodes);
  const hasVersionInfo = versions.some((entry) => entry.label !== "Unknown");
  const hasOSInfo = operatingSystems.some((entry) => entry.label !== "Unknown");

  if (!hasVersionInfo && !hasOSInfo) {
    return null;
  }

  const behind = nodes.filter((node) => needsUpdate(node, latestVersion)).length;
  const hasUpdateInfo =
    latestVersion !== undefined || nodes.some((node) => node.updateAvailable !== undefined);

  return (
    <div className="border-line bg-surface mb-4 grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
      {hasVersionInfo ? (
        <div>
          <h2 className="text-muted mb-2 text-xs font-bold uppercase">Tailscale versions</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {versions.map((entry) => (
              <li className="flex items-center justify-between gap-3" key={entry.label}>
                <span className="font-mono">{entry.label}</span>
                <span className="text-muted tabular-nums">{entry.count}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : undefined}
      {hasOSInfo ? (
        <div>
          <h2 className="text-muted mb-2 text-xs font-bold uppercase">Operating systems</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {operatingSystems.map((entry) => (
              <li className="flex items-center justify-between gap-3" key={entry.label}>
                <span>{entry.label}</span>
                <span className="text-muted tabular-nums">{entry.count}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : undefined}
      {hasUpdateInfo ? (
        <p className="text-muted text-sm sm:col-span-2">
          {latestVersion ? `Latest Tailscale version: ${latestVersion}. ` : ""}
          {behind === 0
            ? "No machines are flagged as behind the latest Tailscale version."
            : `${behind} of ${nodes.length} machines ${behind === 1 ? "is" : "are"} behind the latest Tailscale version.`}
        </p>
      ) : undefined}
    </div>
  );
}
