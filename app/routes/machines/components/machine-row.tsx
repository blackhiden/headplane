import { ArrowUp, ChevronDown, Copy, Pencil } from "lucide-react";
import { useMemo, useState } from "react";

import Chip from "~/components/chip";
import Link from "~/components/link";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/menu";
import MetadataDialog from "~/components/metadata-dialog";
import { GroupChips, NotePreview } from "~/components/metadata-display";
import StatusCircle from "~/components/status-circle";
import { NeedsUpdateTag, ProblemsTag, UnapprovedTag } from "~/components/tags/Attention";
import { ExitNodeTag } from "~/components/tags/ExitNode";
import { ExpiryTag } from "~/components/tags/Expiry";
import { HeadplaneAgentTag } from "~/components/tags/HeadplaneAgent";
import { SubnetTag } from "~/components/tags/Subnet";
import { TailscaleSSHTag } from "~/components/tags/TailscaleSSH";
import Tooltip from "~/components/tooltip";
import type { NodeAccess } from "~/server/web/auth";
import type { User } from "~/types";
import type { ResourceAnnotation } from "~/utils/annotations";
import cn from "~/utils/cn";
import { copyToClipboard } from "~/utils/copy";
import * as hinfo from "~/utils/host-info";
import { isExpiringSoon, isNoExpiry, needsUpdate, type PopulatedNode } from "~/utils/node-info";
import { formatTimeDelta } from "~/utils/time";
import toast from "~/utils/toast";
import { getUserDisplayNameOrUsername, isTaggedDevicesUser } from "~/utils/user";

import MenuOptions from "./menu";

interface Props {
  node: PopulatedNode;
  users: User[];
  isAgent?: boolean;
  latestVersion?: string;
  magic?: string;
  access: NodeAccess;
  annotation?: ResourceAnnotation;
  existingGroups?: string[];
  existingTags?: string[];
  policyTags?: string[];
  supportsNodeOwnerChange: boolean;
  supportsDisablingKeyExpiry: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
}

export default function MachineRow({
  node,
  users,
  isAgent,
  latestVersion,
  magic,
  access,
  annotation,
  existingGroups,
  existingTags,
  policyTags,
  supportsNodeOwnerChange,
  supportsDisablingKeyExpiry,
  isSelected,
  onToggleSelect,
}: Props) {
  const [metadataOpen, setMetadataOpen] = useState(false);
  const canEditMetadata = access === "full";
  const uiTags = useMemo(
    () => uiTagsForNode(node, isAgent, latestVersion),
    [node, isAgent, latestVersion],
  );

  const ipOptions = useMemo(() => {
    if (magic) {
      return [...node.ipAddresses, `${node.givenName}.${magic}`];
    }

    return node.ipAddresses;
  }, [magic, node.ipAddresses]);

  return (
    <tr className="group hover:bg-subtle" key={node.id}>
      {onToggleSelect ? (
        <td className="py-2 pl-2">
          <input
            aria-label={`Select ${node.givenName}`}
            checked={isSelected ?? false}
            className="border-line-strong text-accent focus:ring-accent/40 dark:bg-surface h-4 w-4 cursor-pointer rounded"
            onChange={() => onToggleSelect(node.id)}
            type="checkbox"
          />
        </td>
      ) : undefined}
      <td className="py-2 pl-2">
        <p className="leading-snug">
          {node.user ? getUserDisplayNameOrUsername(node.user) : "Tag-owned"}
        </p>
        {node.user && !isTaggedDevicesUser(node.user) && (
          <span className="text-muted mt-0.5 block font-mono text-xs">{node.user.name}</span>
        )}
      </td>
      <td className="py-2 focus-within:ring-3">
        <Link className={cn("group/link h-full focus:outline-hidden")} to={`/machines/${node.id}`}>
          <p className={cn("font-semibold leading-snug", "group-hover/link:text-accent")}>
            {node.givenName}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {mapTagsToComponents(node, uiTags)}
            {node.tags?.map((tag) => (
              <Chip key={tag} text={tag} />
            ))}
          </div>
        </Link>
      </td>
      <td className="py-2">
        <div className="flex items-center gap-x-1">
          {node.ipAddresses[0]}
          <Menu>
            <MenuTrigger
              aria-label={`Copy addresses for ${node.givenName}`}
              className="hover:bg-subtle rounded-full bg-transparent p-1"
            >
              <ChevronDown className="h-4 w-4" />
            </MenuTrigger>
            <MenuContent align="end">
              {ipOptions.map((ip) => (
                <MenuItem
                  key={ip}
                  onClick={async () => {
                    const isCopied = await copyToClipboard(ip);
                    toast(
                      isCopied
                        ? "Copied IP address to clipboard"
                        : "Copy failed. Please copy the address manually.",
                    );
                  }}
                >
                  <div
                    className={cn("flex items-center justify-between", "text-sm w-full gap-x-6")}
                  >
                    {ip}
                    <Copy className="h-3 w-3" />
                  </div>
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </div>
      </td>
      {/* We pass undefined when agents are not enabled */}
      {isAgent !== undefined ? (
        <td className="py-2">
          {node.hostInfo !== undefined ? (
            <>
              <p className="flex items-center gap-x-1 leading-snug">
                {hinfo.getTSVersion(node.hostInfo)}
                {needsUpdate(node, latestVersion) ? (
                  <Tooltip
                    content={
                      latestVersion
                        ? `Tailscale ${latestVersion} is available.`
                        : "A newer Tailscale client is available."
                    }
                  >
                    <span className="bg-warn-subtle text-warn inline-flex size-4 items-center justify-center rounded-full">
                      <ArrowUp
                        aria-label="Update available"
                        className="size-3"
                        strokeWidth={2.75}
                      />
                    </span>
                  </Tooltip>
                ) : undefined}
              </p>
              <p className="max-w-48 truncate text-sm opacity-50">
                {hinfo.getOSInfo(node.hostInfo)}
              </p>
            </>
          ) : (
            <p className="text-sm opacity-50">Unknown</p>
          )}
        </td>
      ) : undefined}
      <td className="py-2">
        {canEditMetadata ? (
          <button
            aria-label={`Edit groups for ${node.givenName}`}
            className="group/edit flex max-w-full items-start gap-1 rounded text-left"
            onClick={() => setMetadataOpen(true)}
            type="button"
          >
            <GroupChips groups={annotation?.groups ?? []} />
            <Pencil className="text-faint group-hover/edit:text-fg mt-0.5 size-3 shrink-0" />
          </button>
        ) : (
          <GroupChips groups={annotation?.groups ?? []} />
        )}
      </td>
      <td className="py-2">
        {canEditMetadata ? (
          <button
            aria-label={`Edit note for ${node.givenName}`}
            className="group/edit flex max-w-full items-start gap-1 rounded text-left"
            onClick={() => setMetadataOpen(true)}
            type="button"
          >
            <NotePreview note={annotation?.note ?? null} isEditable />
            <Pencil className="text-faint group-hover/edit:text-fg mt-0.5 size-3 shrink-0" />
          </button>
        ) : (
          <NotePreview note={annotation?.note ?? null} />
        )}
      </td>
      <td className="py-2">
        <div className="flex items-start gap-x-1">
          <StatusCircle
            className="mt-1.5"
            isExpired={node.expired}
            isOnline={node.online && !node.expired}
          />
          <div>
            <p className={cn("text-sm", "text-muted")} suppressHydrationWarning>
              {node.online && !node.expired
                ? "Connected"
                : new Date(node.lastSeen).toLocaleString()}
            </p>
            {!(node.online && !node.expired) && (
              <p className="text-xs opacity-50" suppressHydrationWarning>
                {formatTimeDelta(new Date(node.lastSeen))}
              </p>
            )}
          </div>
        </div>
      </td>
      <td className="py-2 pr-0.5">
        <MenuOptions
          existingTags={existingTags}
          policyTags={policyTags}
          access={access}
          magic={magic}
          node={node}
          onEditMetadata={canEditMetadata ? () => setMetadataOpen(true) : undefined}
          users={users}
          supportsNodeOwnerChange={supportsNodeOwnerChange}
          supportsDisablingKeyExpiry={supportsDisablingKeyExpiry}
        />
        {canEditMetadata && metadataOpen && (
          <MetadataDialog
            existingGroups={existingGroups}
            groups={annotation?.groups ?? []}
            id={node.id}
            idField="node_id"
            isOpen={metadataOpen}
            note={annotation?.note ?? null}
            onOpenChange={setMetadataOpen}
            title={`Groups and note for ${node.givenName}`}
          />
        )}
      </td>
    </tr>
  );
}

export function uiTagsForNode(node: PopulatedNode, isAgent?: boolean, latestVersion?: string) {
  const uiTags: string[] = [];
  if (node.expired) {
    uiTags.push("expired");
  }

  if (!node.expired && isNoExpiry(node.expiry)) {
    uiTags.push("no-expiry");
  }

  if (isExpiringSoon(node)) {
    uiTags.push("expiring-soon");
  }

  if (needsUpdate(node, latestVersion)) {
    uiTags.push("needs-update");
  }

  if (node.approved === false) {
    uiTags.push("unapproved");
  }

  if ((node.problems?.length ?? 0) > 0) {
    uiTags.push("problems");
  }

  if (node.customRouting.exitRoutes.length > 0) {
    if (node.customRouting.exitApproved) {
      uiTags.push("exit-approved");
    } else {
      uiTags.push("exit-waiting");
    }
  }

  if (node.customRouting.subnetWaitingRoutes.length > 0) {
    uiTags.push("subnet-waiting");
  } else if (node.customRouting.subnetApprovedRoutes.length > 0) {
    uiTags.push("subnet-approved");
  }

  if (node.hostInfo?.sshHostKeys && node.hostInfo?.sshHostKeys.length > 0) {
    uiTags.push("tailscale-ssh");
  }

  if (isAgent === true) {
    uiTags.push("headplane-agent");
  }

  return uiTags;
}

export function mapTagsToComponents(node: PopulatedNode, uiTags: string[]) {
  return uiTags.map((tag) => {
    switch (tag) {
      case "exit-approved":
      case "exit-waiting": {
        return <ExitNodeTag isEnabled={tag === "exit-approved"} key={tag} />;
      }

      case "subnet-approved":
      case "subnet-waiting": {
        return <SubnetTag isEnabled={tag === "subnet-approved"} key={tag} />;
      }

      case "expired":
      case "no-expiry": {
        return <ExpiryTag expiry={node.expiry ?? undefined} key={tag} variant={tag} />;
      }

      case "expiring-soon": {
        return <ExpiryTag expiry={node.expiry ?? undefined} key={tag} variant="expiring" />;
      }

      case "needs-update": {
        return <NeedsUpdateTag key={tag} />;
      }

      case "unapproved": {
        return <UnapprovedTag key={tag} />;
      }

      case "problems": {
        return <ProblemsTag key={tag} problems={node.problems ?? []} />;
      }

      case "tailscale-ssh": {
        return <TailscaleSSHTag key={tag} />;
      }

      case "headplane-agent": {
        return <HeadplaneAgentTag key={tag} />;
      }

      default: {
        return null;
      }
    }
  });
}
