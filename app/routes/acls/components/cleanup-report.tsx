import Button from "~/components/button";
import EmptyState from "~/components/empty-state";
import Link from "~/components/link";
import type { CleanupNode, CleanupReport as CleanupReportData } from "~/utils/cleanup";

interface CleanupReportProps {
  report: CleanupReportData;
  onOpenTags: () => void;
}

function NodeLinks({ nodes }: { nodes: CleanupNode[] }) {
  return (
    <span className="flex flex-wrap gap-x-2 gap-y-1">
      {nodes.map((node) => (
        <Link key={node.id} styled to={`/machines/${node.id}`}>
          {node.name}
        </Link>
      ))}
    </span>
  );
}

export default function CleanupReport({ report, onOpenTags }: CleanupReportProps) {
  if (!report.hasFindings) {
    return (
      <EmptyState
        description="Every tag is declared and owned, every group is referenced, and every machine has an expiry."
        title="No cleanup items found"
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-muted text-sm">
          Read-only report of policy and machine cleanup opportunities.
        </p>
        <Button onClick={onOpenTags} variant="light">
          Open Tags &amp; Groups
        </Button>
      </div>

      {report.undeclaredTags.length > 0 ? (
        <section>
          <h3 className="mb-2 font-semibold">Machines using undeclared tags</h3>
          <ul className="flex flex-col gap-2 text-sm">
            {report.undeclaredTags.map((entry) => (
              <li className="flex flex-wrap items-center gap-2" key={entry.tag}>
                <code className="font-mono">{entry.tag}</code>
                <NodeLinks nodes={entry.nodes} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {report.tagsWithoutOwner.length > 0 ? (
        <section>
          <h3 className="mb-2 font-semibold">Tags with no owner</h3>
          <ul className="flex flex-wrap gap-2 text-sm">
            {report.tagsWithoutOwner.map((tag) => (
              <li key={tag}>
                <code className="font-mono">{tag}</code>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {report.unusedGroups.length > 0 ? (
        <section>
          <h3 className="mb-2 font-semibold">Unused groups</h3>
          <ul className="flex flex-wrap gap-2 text-sm">
            {report.unusedGroups.map((group) => (
              <li key={group}>
                <code className="font-mono">{group}</code>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {report.nodesWithoutExpiry.length > 0 ? (
        <section>
          <h3 className="mb-2 font-semibold">Machines with no expiry</h3>
          <div className="text-sm">
            <NodeLinks nodes={report.nodesWithoutExpiry} />
          </div>
        </section>
      ) : null}
    </div>
  );
}
