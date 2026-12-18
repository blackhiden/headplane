import { Pencil } from "lucide-react";
import { useState } from "react";

import Avatar from "~/components/avatar";
import Chip from "~/components/chip";
import MetadataDialog from "~/components/metadata-dialog";
import { GroupChips, NotePreview } from "~/components/metadata-display";
import { TableCell } from "~/components/table";
import type { Role } from "~/server/web/roles";
import cn from "~/utils/cn";
import { formatTimeDelta } from "~/utils/time";

import type { HeadplaneUserData } from "../overview";
import MachinesSeen from "./machines-seen";
import MenuOptions from "./menu";

interface HeadplaneUserRowProps {
  user: HeadplaneUserData;
  headscaleUsers: { id: string; name: string; claimed: boolean }[];
  isSelf?: boolean;
  isOwner?: boolean;
  writable?: boolean;
  canEditGroups?: boolean;
  existingGroups?: string[];
  policyGroups?: string[];
  policyHasComments?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (headscaleUserId: string) => void;
}

export default function HeadplaneUserRow({
  user,
  headscaleUsers,
  isSelf,
  isOwner,
  writable,
  canEditGroups,
  existingGroups,
  policyGroups,
  policyHasComments,
  isSelected,
  onToggleSelect,
}: HeadplaneUserRowProps) {
  const [metadataOpen, setMetadataOpen] = useState(false);
  const displayName = user.linkedHeadscaleUser?.displayName || user.name || user.email || user.sub;
  const displayUsername =
    user.linkedHeadscaleUser?.displayName &&
    user.linkedHeadscaleUser.displayName !== user.linkedHeadscaleUser.name
      ? user.linkedHeadscaleUser.name
      : undefined;
  const displayEmail = user.linkedHeadscaleUser?.email ?? user.email;
  const headscaleUserId = user.linkedHeadscaleUser?.id;
  const metadataUserId = user.headscaleUserId ?? headscaleUserId;
  const canEditMetadata = writable === true && metadataUserId !== undefined;

  return (
    <tr className="group">
      <TableCell className="w-10 pr-0">
        {headscaleUserId && (
          <input
            aria-label={`Select ${displayName}`}
            checked={isSelected ?? false}
            className="border-line-strong text-accent focus:ring-accent/40 dark:bg-surface h-4 w-4 cursor-pointer rounded"
            onChange={() => onToggleSelect?.(headscaleUserId)}
            type="checkbox"
          />
        )}
      </TableCell>
      <TableCell>
        <div className="flex items-start gap-3">
          <Avatar name={displayName} src={user.profilePicUrl} />
          <div className="min-w-0">
            <p className="font-medium">{displayName}</p>
            <div className="text-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              {displayUsername && <span>{displayUsername}</span>}
              {displayEmail && <span>{displayEmail}</span>}
              {user.groups.map((group) => (
                <span className="font-mono" key={group}>
                  {group}
                </span>
              ))}
              {!user.headscaleUserId && <Chip text="Not linked" variant="warn" />}
              {user.linkedHeadscaleUser?.disabled && <Chip text="Disabled" variant="warn" />}
            </div>
          </div>
        </div>
      </TableCell>
      <TableCell className={cn(user.role === "member" && "text-muted")}>
        {mapRoleToName(user.role)}
      </TableCell>
      <TableCell className="text-muted whitespace-nowrap">
        {user.lastLoginAt ? (
          <span suppressHydrationWarning title={new Date(user.lastLoginAt).toLocaleString()}>
            {formatTimeDelta(new Date(user.lastLoginAt))}
          </span>
        ) : (
          "Never"
        )}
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
        <MenuOptions
          canEditGroups={canEditGroups}
          currentLink={user.headscaleUserId ?? undefined}
          headscaleUsers={headscaleUsers}
          isOwner={isOwner}
          isSelf={isSelf}
          onEditMetadata={canEditMetadata ? () => setMetadataOpen(true) : undefined}
          policyGroups={policyGroups}
          policyHasComments={policyHasComments}
          user={user}
        />
        {canEditMetadata && metadataOpen && metadataUserId !== undefined && (
          <MetadataDialog
            existingGroups={existingGroups}
            groups={user.annotation?.groups ?? []}
            id={metadataUserId}
            idField="headscale_user_id"
            isOpen={metadataOpen}
            note={user.annotation?.note ?? null}
            onOpenChange={setMetadataOpen}
            title={`Groups and note for ${displayName}`}
          />
        )}
      </TableCell>
    </tr>
  );
}

function mapRoleToName(role: Role) {
  switch (role) {
    case "owner":
      return "Owner";
    case "admin":
      return "Admin";
    case "network_admin":
      return "Network Admin";
    case "it_admin":
      return "IT Admin";
    case "auditor":
      return "Auditor";
    case "viewer":
      return "Viewer";
    case "member":
      return "Member";
    default:
      return "Unknown";
  }
}
