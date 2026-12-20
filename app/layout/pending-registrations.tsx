import { useEffect, useMemo, useState } from "react";
import { useFetcher } from "react-router";

import Button from "~/components/button";
import { Dialog, DialogActions, DialogDescription, DialogTitle } from "~/components/dialog";
import Select from "~/components/select";
import type { PendingRegistration, User } from "~/types";
import { getUserDisplayName, sortUsersByDisplayName } from "~/utils/user";

export interface PendingRegistrationsProps {
  registrations: PendingRegistration[];
  users: User[];
}

export default function PendingRegistrations({ registrations, users }: PendingRegistrationsProps) {
  const fetcher = useFetcher<{ ok?: boolean; error?: string }>();
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [selectedUser, setSelectedUser] = useState("");

  const pending = useMemo(
    () => registrations.filter((registration) => !dismissed.has(registration.authId)),
    [registrations, dismissed],
  );
  const current = pending[0];

  // Reset the owner selection when the request being shown changes.
  useEffect(() => {
    setSelectedUser("");
  }, [current?.authId]);

  const isPending = fetcher.state !== "idle";
  const error = fetcher.data?.error;

  const userItems = sortUsersByDisplayName(users).map((user) => ({
    value: user.name,
    label: getUserDisplayName(user),
  }));

  function dismiss() {
    if (current) {
      setDismissed((prev) => new Set(prev).add(current.authId));
    }
  }

  function submit(intent: "accept" | "reject") {
    if (!current) {
      return;
    }

    fetcher.submit(
      {
        intent,
        auth_id: current.authId,
        ...(intent === "accept" ? { user: selectedUser } : {}),
      },
      { method: "post", action: "/api/registrations" },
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
            <DialogTitle>Incoming authentication</DialogTitle>
            <DialogDescription>
              A device is waiting to join the tailnet. Choose an owner and accept or reject it.
              {pending.length > 1 ? ` (${pending.length} pending)` : ""}
            </DialogDescription>
          </div>

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">Hostname</dt>
            <dd className="font-medium">{current.hostname || "Unknown"}</dd>
            <dt className="text-muted">OS</dt>
            <dd>{current.os || "Unknown"}</dd>
            <dt className="text-muted">Requested tags</dt>
            <dd>{current.requestedTags.length > 0 ? current.requestedTags.join(", ") : "None"}</dd>
            <dt className="text-muted">Machine key</dt>
            <dd className="font-mono text-xs break-all">{current.machineKey}</dd>
            <dt className="text-muted">Node key</dt>
            <dd className="font-mono text-xs break-all">{current.nodeKey}</dd>
            <dt className="text-muted">Expires</dt>
            <dd>{new Date(current.expiresAt).toLocaleString()}</dd>
          </dl>

          <Select
            items={userItems}
            label="Owner"
            placeholder="Select a user"
            value={selectedUser}
            onValueChange={(value) => setSelectedUser(value ?? "")}
            disabled={isPending}
            required
          />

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
              disabled={isPending || !selectedUser}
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
