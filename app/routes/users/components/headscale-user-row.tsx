import { Pencil } from "lucide-react";
import { useState } from "react";

import Avatar from "~/components/avatar";
import Chip from "~/components/chip";
import MetadataDialog from "~/components/metadata-dialog";
import { GroupChips, NotePreview } from "~/components/metadata-display";
import { TableCell } from "~/components/table";
import { formatTimeDelta } from "~/utils/time";

import type { UnlinkedHeadscaleUser } from "../overview";
import HeadscaleUserMenu from "./headscale-user-menu";
import MachinesSeen from "./machines-seen";

interface HeadscaleUserRowProps {
  user: UnlinkedHeadscaleUser;
  writable?: boolean;
  canEditGroups?: boolean;
  existingGroups?: string[];
  policyGroups?: string[];
  policyHasComments?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
}

export default function HeadscaleUserRow({
  user,
  writable,
  canEditGroups,
  existingGroups,
  policyGroups,
  policyHasComments,
  isSelected,
  onToggleSelect,
}: HeadscaleUserRowProps) {
  const [metadataOpen, setMetadataOpen] = useState(false);
  const canEditMetadata = writable === true;
  const displayName = user.displayName || user.name;
  const displayUsername =
    user.displayName && user.displayName !== user.name ? user.name : undefined;

  return (
    <tr className="group">
      <TableCell className="w-10 pr-0">
        <input
          aria-label={`Select ${displayName}`}
          checked={isSelected ?? false}
          className="border-line-strong text-accent focus:ring-accent/40 dark:bg-surface h-4 w-4 cursor-pointer rounded"
          onChange={() => onToggleSelect?.(user.id)}
          type="checkbox"
        />
      </TableCell>
      <TableCell>
        <div className="flex items-start gap-3">
          <Avatar name={displayName} src={user.profilePicUrl} />
          <div className="min-w-0">
            <p className="font-medium">{displayName}</p>
            <div className="text-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              {displayUsername && <span>{displayUsername}</span>}
              {user.email && <span>{user.email}</span>}
              {user.disabled && <Chip text="Disabled" variant="warn" />}
              {user.groups.map((group) => (
                <span className="font-mono" key={group}>
                  {group}
                </span>
              ))}
            </div>
          </div>
        </div>
      </TableCell>
      <TableCell className="text-muted whitespace-nowrap">
        <span suppressHydrationWarning title={new Date(user.createdAt).toLocaleString()}>
          {formatTimeDelta(new Date(user.createdAt))}
        </span>
      </TableCell>
      <TableCell className="whitespace-nowrap">
        <MachinesSeen machines={user.machines} />
      </TableCell>
      <TableCell>
        {canEditMetadata ? (
          <button
            aria-label={`Edit groups for ${displayName}`}
            className="group/edit flex max-w-full items-start gap-1 rounded text-left"
            onClick={() => setMetadataOpen(true)}
            type="button"
          >
            <GroupChips groups={user.annotation?.groups ?? []} />
            <Pencil className="text-faint group-hover/edit:text-fg mt-0.5 size-3 shrink-0" />
          </button>
        ) : (
          <GroupChips groups={user.annotation?.groups ?? []} />
        )}
      </TableCell>
      <TableCell>
        {canEditMetadata ? (
          <button
            aria-label={`Edit note for ${displayName}`}
            className="group/edit flex max-w-full items-start gap-1 rounded text-left"
            onClick={() => setMetadataOpen(true)}
            type="button"
          >
            <NotePreview note={user.annotation?.note ?? null} isEditable />
            <Pencil className="text-faint group-hover/edit:text-fg mt-0.5 size-3 shrink-0" />
          </button>
        ) : (
          <NotePreview note={user.annotation?.note ?? null} />
        )}
      </TableCell>
      <TableCell className="w-12 text-right align-middle">
        {writable ? (
          <>
            <HeadscaleUserMenu
              canEditGroups={canEditGroups}
              existingGroups={existingGroups}
              onEditMetadata={canEditMetadata ? () => setMetadataOpen(true) : undefined}
              policyGroups={policyGroups}
              policyHasComments={policyHasComments}
              user={user}
            />
            {canEditMetadata && metadataOpen && (
              <MetadataDialog
                existingGroups={existingGroups}
                groups={user.annotation?.groups ?? []}
                id={user.id}
                idField="headscale_user_id"
                isOpen={metadataOpen}
                note={user.annotation?.note ?? null}
                onOpenChange={setMetadataOpen}
                title={`Groups and note for ${displayName}`}
              />
            )}
          </>
        ) : null}
      </TableCell>
    </tr>
  );
}
