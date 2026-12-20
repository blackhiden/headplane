import { Trash2, UserCheck, UserX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useFetcher } from "react-router";

import Button from "~/components/button";
import Callout from "~/components/callout";
import Dialog, { DialogPanel } from "~/components/dialog";
import Text from "~/components/text";
import Title from "~/components/title";
import type { ActionResult } from "~/utils/form";

export interface BulkUserTarget {
  id: string;
  name: string;
  machineCount: number;
  disabled: boolean;
}

interface BulkActionsProps {
  selectedUsers: BulkUserTarget[];
  onClear: () => void;
  writable: boolean;
}

type Modal = "delete" | "disable" | "enable" | null;
type Intent = "batch_delete" | "batch_disable" | "batch_enable";

export default function BulkActions({ selectedUsers, onClear, writable }: BulkActionsProps) {
  const fetcher = useFetcher<ActionResult>();
  const [modal, setModal] = useState<Modal>(null);

  const count = selectedUsers.length;
  const userIds = selectedUsers.map((user) => user.id).join(",");
  const anyHasMachines = selectedUsers.some((user) => user.machineCount > 0);
  const allDisabled = selectedUsers.every((user) => user.disabled);
  const noneDisabled = selectedUsers.every((user) => !user.disabled);
  const error = fetcher.data && !fetcher.data.ok ? fetcher.data.errors.form : null;
  const pending = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.data?.ok) {
      setModal(null);
      onClear();
    }
  }, [fetcher.data, onClear]);

  if (count === 0) {
    return null;
  }

  function submit(intent: Intent) {
    const form = new FormData();
    form.set("intent", intent);
    form.set("user_ids", userIds);
    fetcher.submit(form, { method: "POST" });
  }

  const noun = count === 1 ? "user" : "users";

  return (
    <>
      <div className="border-accent/20 bg-accent-subtle mb-4 flex flex-wrap items-center gap-3 rounded-lg border px-4 py-2">
        <p className="text-accent text-sm font-medium">
          {count} {noun} selected
        </p>
        <div className="flex items-center gap-2">
          <Button
            disabled={!writable || allDisabled}
            onClick={() => setModal("disable")}
            variant="light"
          >
            <UserX className="h-4 w-4" />
            Disable
          </Button>
          <Button
            disabled={!writable || noneDisabled}
            onClick={() => setModal("enable")}
            variant="light"
          >
            <UserCheck className="h-4 w-4" />
            Enable
          </Button>
          <Button
            disabled={!writable || anyHasMachines}
            onClick={() => setModal("delete")}
            variant="danger"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        </div>
        <button
          className="text-muted hover:text-fg ml-auto flex items-center gap-1 text-sm font-medium"
          onClick={onClear}
          type="button"
        >
          Clear selection
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <Dialog
        isOpen={modal === "delete"}
        onOpenChange={(open) => {
          if (!open && pending) return;
          setModal(open ? "delete" : null);
        }}
      >
        <DialogPanel
          isDisabled={pending || anyHasMachines}
          isPending={pending}
          onSubmit={(event) => {
            event.preventDefault();
            submit("batch_delete");
          }}
          variant="destructive"
        >
          <Title>
            Delete {count} {noun}
          </Title>
          <Text>
            Deleted users can&apos;t be recovered. OIDC users are recreated when they sign in again.
            Linked Headplane accounts are unlinked.
          </Text>
          {anyHasMachines && (
            <Callout variant="warning">
              Some selected users still own machines. Remove the machines or change their owner
              first.
            </Callout>
          )}
          {error && <Callout variant="error">{error}</Callout>}
        </DialogPanel>
      </Dialog>

      <Dialog
        isOpen={modal === "disable"}
        onOpenChange={(open) => {
          if (!open && pending) return;
          setModal(open ? "disable" : null);
        }}
      >
        <DialogPanel
          isDisabled={pending}
          isPending={pending}
          onSubmit={(event) => {
            event.preventDefault();
            submit("batch_disable");
          }}
          variant="destructive"
        >
          <Title>
            Disable {count} {noun}
          </Title>
          <Text>
            Disabled users can&apos;t sign in or register new machines, and every machine they own
            is expired. Their accounts stay in place and can be enabled again later.
          </Text>
          {error && <Callout variant="error">{error}</Callout>}
        </DialogPanel>
      </Dialog>

      <Dialog
        isOpen={modal === "enable"}
        onOpenChange={(open) => {
          if (!open && pending) return;
          setModal(open ? "enable" : null);
        }}
      >
        <DialogPanel
          isDisabled={pending}
          isPending={pending}
          onSubmit={(event) => {
            event.preventDefault();
            submit("batch_enable");
          }}
        >
          <Title>
            Enable {count} {noun}
          </Title>
          <Text>
            Enabled users can sign in and register machines again. Machines that expired while the
            user was disabled stay disconnected until they authenticate again.
          </Text>
          {error && <Callout variant="error">{error}</Callout>}
        </DialogPanel>
      </Dialog>
    </>
  );
}
