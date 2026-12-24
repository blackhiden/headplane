import { useFetcher } from "react-router";

import Button from "~/components/button";
import { Dialog, DialogActions, DialogDescription, DialogTitle } from "~/components/dialog";
import type { PendingRoute } from "~/types";

export interface PendingRoutesProps {
  routes: PendingRoute[];
  onDismiss: (key: string) => void;
}

export default function PendingRoutes({ routes, onDismiss }: PendingRoutesProps) {
  const fetcher = useFetcher<{ ok?: boolean; error?: string }>();
  const current = routes[0];
  const isPending = fetcher.state !== "idle";
  const error = fetcher.data?.error;

  function dismiss() {
    if (current) {
      onDismiss(`${current.nodeId}:${current.route}`);
    }
  }

  function submit(intent: "accept" | "reject") {
    if (!current) {
      return;
    }

    fetcher.submit(
      { intent, node_id: current.nodeId, route: current.route },
      { method: "post", action: "/api/routes" },
    );
  }

  return (
    <Dialog
      open={Boolean(current)}
      onOpenChange={(open) => {
        if (!open && !isPending) {
          dismiss();
        }
      }}
    >
      {current && (
        <>
          <div className="flex flex-col gap-1">
            <DialogTitle>Incoming route advertisement</DialogTitle>
            <DialogDescription>
              A machine is advertising a route. Review it and accept or reject it.
              {routes.length > 1 ? ` (${routes.length} pending)` : ""}
            </DialogDescription>
          </div>

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">Route</dt>
            <dd className="font-mono text-xs break-all">{current.route}</dd>
            <dt className="text-muted">Type</dt>
            <dd>{current.isExit ? "Exit node" : "Subnet route"}</dd>
            <dt className="text-muted">Machine</dt>
            <dd className="font-medium">{current.givenName || current.nodeName || "Unknown"}</dd>
            <dt className="text-muted">Hostname</dt>
            <dd>{current.nodeName || "Unknown"}</dd>
            <dt className="text-muted">Owner</dt>
            <dd>{current.userName || "Unknown"}</dd>
            <dt className="text-muted">Node ID</dt>
            <dd className="font-mono text-xs">{current.nodeId}</dd>
          </dl>

          {error && <p className="text-bad text-sm">{error}</p>}

          <DialogActions>
            <Button type="button" variant="light" onClick={dismiss} disabled={isPending}>
              Later
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => submit("reject")}
              disabled={isPending}
            >
              Reject
            </Button>
            <Button
              type="button"
              variant="heavy"
              onClick={() => submit("accept")}
              disabled={isPending}
              pending={isPending}
            >
              Accept
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
