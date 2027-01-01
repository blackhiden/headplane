import { RotateCcw } from "lucide-react";
import { Suspense, lazy, useState } from "react";
import { useFetcher } from "react-router";

import Button from "~/components/button";
import EmptyState from "~/components/empty-state";
import type { ActionResult } from "~/utils/form";

import type { PolicyHistoryView } from "../acl-loader";

const LazyDiffer = lazy(() => import("./cm.client").then((m) => ({ default: m.Differ })));

interface PolicyHistoryProps {
  entries: PolicyHistoryView[];
  currentPolicy: string;
  disabled: boolean;
}

export default function PolicyHistory({ entries, currentPolicy, disabled }: PolicyHistoryProps) {
  const fetcher = useFetcher<ActionResult>();
  const [previewId, setPreviewId] = useState<string | null>(null);
  const preview = entries.find((entry) => entry.id === previewId);

  if (entries.length === 0) {
    return (
      <EmptyState
        description="Every policy saved from Headplane is kept here so you can compare or restore it later."
        title="No policy history yet"
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      {fetcher.data?.ok === false ? (
        <p className="bg-bad-subtle text-bad rounded-lg p-3 text-sm">{fetcher.data.errors.form}</p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-muted text-left text-xs uppercase">
            <tr>
              <th className="pb-2">Saved</th>
              <th className="pb-2">Note</th>
              <th className="pb-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-line divide-y">
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td className="py-2 pr-4 whitespace-nowrap">
                  {new Date(entry.createdAt).toLocaleString()}
                </td>
                <td className="py-2 pr-4">{entry.note ?? <span className="text-faint">—</span>}</td>
                <td className="py-2">
                  <div className="flex gap-2">
                    <Button
                      onClick={() => setPreviewId(previewId === entry.id ? null : entry.id)}
                      variant="light"
                    >
                      Compare
                    </Button>
                    <Button
                      disabled={
                        disabled || fetcher.state !== "idle" || entry.policy === currentPolicy
                      }
                      onClick={() => {
                        fetcher.submit({ intent: "restore", id: entry.id }, { method: "POST" });
                      }}
                      variant="light"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Restore
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {preview ? (
        <div>
          <p className="text-muted mb-2 text-sm">
            Comparing {new Date(preview.createdAt).toLocaleString()} with the current policy
          </p>
          <div className="border-line overflow-hidden rounded-md border">
            <Suspense fallback={<div className="p-4 text-sm">Loading diff…</div>}>
              <LazyDiffer left={preview.policy} right={currentPolicy} />
            </Suspense>
          </div>
        </div>
      ) : null}
    </div>
  );
}
