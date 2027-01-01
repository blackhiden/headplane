import { ClipboardCopy } from "lucide-react";
import { useMemo, useState } from "react";
import { data } from "react-router";

import Attribute from "~/components/attribute";
import Button from "~/components/button";
import Link from "~/components/link";
import MetadataDialog from "~/components/metadata-dialog";
import PageHeader from "~/components/page-header";
import Section, { SettingList } from "~/components/section";
import StatusCircle from "~/components/status-circle";
import {
  agentsContext,
  annotationsContext,
  authContext,
  headscaleConfigContext,
  headscaleContext,
  headscaleLiveStoreContext,
  requestApiContext,
} from "~/server/context";
import { nodesResource, usersResource } from "~/server/headscale/live-store";
import { latestTailscaleVersion } from "~/server/tailscale-release";
import { Capabilities } from "~/server/web/roles";
import { resolveHeadscaleUser, resolveMachineAnnotation } from "~/utils/annotations";
import { copyToClipboard } from "~/utils/copy";
import { getOSInfo, getTSVersion } from "~/utils/host-info";
import { formatMachineDiagnostics } from "~/utils/machine-diagnostics";
import { extractTagOwnerTags, isNoExpiry, mapNodes, sortAssignableTags } from "~/utils/node-info";
import toast, { toastClientAction } from "~/utils/toast";
import { getUserDisplayName, isTaggedDevicesUser } from "~/utils/user";

import type { Route } from "./+types/machine";
import { mapTagsToComponents, uiTagsForNode } from "./components/machine-row";
import MenuOptions from "./components/menu";
import Routes from "./dialogs/routes";
import { machineAction } from "./machine-actions";

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const agentsFeature = context.get(agentsContext);
  const auth = context.get(authContext);
  const getRequestApi = context.get(requestApiContext);
  const headscale = context.get(headscaleContext);
  const headscaleConfig = context.get(headscaleConfigContext);
  const headscaleLiveStore = context.get(headscaleLiveStoreContext);

  if (!params.id) {
    throw new Error("No machine ID provided");
  }

  if (params.id.endsWith(".ico")) {
    throw data(null, { status: 204 });
  }

  const principal = await auth.requireCapability(request, Capabilities.read_machines);
  const magic = headscaleConfig.getMagicDNSBaseDomain();

  const { api } = await getRequestApi(request);
  const [nodesSnap, usersSnap] = await Promise.all([
    headscaleLiveStore.get(nodesResource, api),
    headscaleLiveStore.get(usersResource, api),
  ]);
  const nodes = nodesSnap.data;
  const users = usersSnap.data;
  const node = nodes.find((node) => node.id === params.id);
  if (node == null) {
    throw data(null, { status: 404 });
  }

  const agents = agentsFeature.state === "enabled" ? agentsFeature.value : undefined;
  const [lookup, policyResult] = await Promise.allSettled([
    agents?.lookup([node.nodeKey]),
    api.policy.get(),
  ]);
  const stats = lookup.status === "fulfilled" ? lookup.value : undefined;
  const tags = [...node.tags].toSorted();
  const supportsNodeOwnerChange = !headscale.capabilities.nodeOwnerIsImmutable;
  const supportsDisablingKeyExpiry = headscale.capabilities.keyExpiryCanBeDisabled;
  const agentSync = agents?.lastSync();
  const latestVersion = agents ? latestTailscaleVersion() : undefined;
  const policy = policyResult.status === "fulfilled" ? policyResult.value.policy : undefined;
  const annotationService = context.get(annotationsContext);
  const owner = node.user && !isTaggedDevicesUser(node.user) ? node.user : undefined;
  const [machineAnnotation, ownerAnnotation, existingGroups] = await Promise.all([
    annotationService.get("machine", node.id),
    owner ? annotationService.get("headscale_user", owner.id) : Promise.resolve(undefined),
    annotationService.listGroups(),
  ]);
  const annotation = resolveMachineAnnotation(machineAnnotation, ownerAnnotation?.groups);
  const latestOwner = owner ? users.find((user) => user.id === owner.id) : undefined;
  const resolvedOwner = node.user && resolveHeadscaleUser(node.user, latestOwner, ownerAnnotation);
  const resolvedNode =
    resolvedOwner && resolvedOwner !== node.user ? { ...node, user: resolvedOwner } : node;
  const [enhancedNode] = mapNodes([resolvedNode], stats);

  return {
    access: auth.nodeAccess(principal, node),
    agent: agentSync
      ? {
          syncedAt: agentSync.syncedAt?.toISOString() ?? null,
          nodeCount: agentSync.nodeCount,
          nodeKey: agents?.agentNodeKey(),
        }
      : undefined,
    annotation,
    existingGroups,
    existingTags: sortAssignableTags(nodes, policy),
    // `undefined` keeps the tag dialog from flagging every tag as undeclared.
    policyTags: extractTagOwnerTags(policy),
    latestVersion,
    magic,
    node: enhancedNode,
    stats: stats?.[enhancedNode.nodeKey],
    supportsNodeOwnerChange: supportsNodeOwnerChange,
    supportsDisablingKeyExpiry: supportsDisablingKeyExpiry,
    tags,
    users,
  };
}

export const action = machineAction;

export const clientAction = toastClientAction;

export default function Page({
  loaderData: {
    access,
    annotation,
    existingGroups,
    node,
    tags,
    users,
    magic,
    agent,
    stats,
    existingTags,
    policyTags,
    latestVersion,
    supportsNodeOwnerChange,
    supportsDisablingKeyExpiry,
  },
}: Route.ComponentProps) {
  const [showRouting, setShowRouting] = useState(false);
  const [showMetadata, setShowMetadata] = useState(false);

  const uiTags = useMemo(() => {
    const tags = uiTagsForNode(node, agent?.nodeKey === node.nodeKey, latestVersion);
    return tags;
  }, [node, agent, latestVersion]);

  async function copyDiagnostics() {
    const copied = await copyToClipboard(formatMachineDiagnostics(node, stats));
    toast(
      copied
        ? "Diagnostic summary copied to clipboard"
        : "Copy failed. Please copy the diagnostic summary manually.",
    );
  }

  const { subnetApprovedRoutes, subnetWaitingRoutes, exitRoutes, exitApproved } =
    node.customRouting;
  const exitStatus =
    exitRoutes.length === 0 ? "Not advertised" : exitApproved ? "Approved" : "Waiting for approval";

  return (
    <div className="max-w-5xl">
      <nav aria-label="Breadcrumb" className="text-muted mb-3 text-sm">
        <Link className="hover:text-fg" to="/machines">
          Machines
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-fg">{node.givenName}</span>
      </nav>
      <PageHeader
        actions={
          <>
            <Button onClick={copyDiagnostics}>
              <ClipboardCopy className="size-4" />
              Copy diagnostics
            </Button>
            <MenuOptions
              access={access}
              existingTags={existingTags}
              policyTags={policyTags}
              isFullButton
              magic={magic}
              node={node}
              onEditMetadata={access === "full" ? () => setShowMetadata(true) : undefined}
              users={users}
              supportsNodeOwnerChange={supportsNodeOwnerChange}
              supportsDisablingKeyExpiry={supportsDisablingKeyExpiry}
            />
          </>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            {node.user && !(isTaggedDevicesUser(node.user) && tags.length) ? (
              <span>{getUserDisplayName(node.user)}</span>
            ) : undefined}
            {tags.map((tag) => (
              <span className="font-mono" key={tag}>
                {tag}
              </span>
            ))}
            {mapTagsToComponents(node, uiTags)}
          </span>
        }
        title={
          <span className="flex items-center gap-2">
            <StatusCircle isExpired={node.expired} isOnline={node.online && !node.expired} />
            {node.givenName}
          </span>
        }
      />
      {access === "full" && showMetadata && (
        <MetadataDialog
          existingGroups={existingGroups}
          groups={annotation?.groups ?? []}
          id={node.id}
          idField="node_id"
          isOpen={showMetadata}
          note={annotation?.note ?? null}
          onOpenChange={setShowMetadata}
          title={`Groups and note for ${node.givenName}`}
        />
      )}
      <Routes isOpen={showRouting} node={node} setIsOpen={setShowRouting} />
      <Section
        action={
          access === "full" ? (
            <Button onClick={() => setShowRouting(true)}>Edit routes</Button>
          ) : undefined
        }
        description={
          <>
            Expose subnets or route all traffic through this machine.{" "}
            <Link external styled to="https://tailscale.com/kb/1019/subnets">
              Docs
            </Link>
          </>
        }
        title="Routing"
      >
        <SettingList>
          <Attribute
            isMono={subnetApprovedRoutes.length > 0}
            name="Subnet routes"
            tooltip="Traffic to these routes is sent through this machine."
            value={subnetApprovedRoutes.length > 0 ? subnetApprovedRoutes.join("\n") : "None"}
          />
          {subnetWaitingRoutes.length > 0 ? (
            <Attribute
              isMono
              name="Waiting for approval"
              tooltip="This machine advertises these routes, but they must be approved before traffic is sent to them."
              value={subnetWaitingRoutes.join("\n")}
            />
          ) : undefined}
          <Attribute
            name="Exit node"
            tooltip="Whether this machine can route all internet traffic for your tailnet."
            value={exitStatus}
          />
        </SettingList>
      </Section>
      <Section description="Who owns this machine and what it runs." title="Machine">
        <SettingList>
          <Attribute name="Owner" value={node.user ? getUserDisplayName(node.user) : "Tag-owned"} />
          <Attribute name="Machine name" value={node.givenName} />
          <Attribute
            name="Groups"
            value={
              annotation && annotation.groups.length > 0 ? annotation.groups.join(", ") : "None"
            }
          />
          <Attribute name="Note" value={annotation?.note ?? "None"} />
          <Attribute
            name="OS hostname"
            tooltip="Published by the machine's operating system and used as the default machine name."
            value={node.name}
          />
          {node.hostInfo ? (
            <>
              <Attribute name="OS" value={getOSInfo(node.hostInfo)} />
              <Attribute isMono name="Tailscale version" value={getTSVersion(node.hostInfo)} />
            </>
          ) : undefined}
          <Attribute name="Created" value={new Date(node.createdAt).toLocaleString()} />
          <Attribute
            name="Last seen"
            value={node.online ? "Connected" : new Date(node.lastSeen).toLocaleString()}
          />
          <Attribute
            name="Key expiry"
            value={!isNoExpiry(node.expiry) ? new Date(node.expiry!).toLocaleString() : "Never"}
          />
          {node.problems && node.problems.length > 0 ? (
            <Attribute
              isMono
              name="Problems"
              tooltip="Headscale health checks this machine fails."
              value={node.problems.join("\n")}
            />
          ) : undefined}
          <Attribute
            isMono
            name="ID"
            tooltip="Used to refer to this machine in the Headscale API."
            value={node.id}
          />
          <Attribute
            isCopyable
            isMono
            name="Node key"
            tooltip="Public key which uniquely identifies this machine."
            value={node.nodeKey}
          />
        </SettingList>
      </Section>
      <Section description="How other machines in your tailnet reach this one." title="Addresses">
        <SettingList>
          <Attribute
            isCopyable
            isMono
            name="Tailscale IPv4"
            tooltip="This machine's IPv4 address within your tailnet."
            value={getIpv4Address(node.ipAddresses)}
          />
          <Attribute
            isCopyable
            isMono
            name="Tailscale IPv6"
            tooltip="This machine's IPv6 address within your tailnet. IPv6 works inside the tailnet even if your ISP does not support it."
            value={getIpv6Address(node.ipAddresses)}
          />
          <Attribute
            isCopyable
            isMono
            name="Short domain"
            tooltip="Machines in your tailnet can reach this one by this name."
            value={node.givenName}
          />
          {magic ? (
            <Attribute
              isCopyable
              isMono
              name="Full domain"
              tooltip="The fully qualified MagicDNS name for this machine."
              value={`${node.givenName}.${magic}`}
            />
          ) : undefined}
        </SettingList>
      </Section>
      {stats ? (
        <Section
          description="What the machine reported about its network. Useful when debugging connections."
          title="Connectivity"
        >
          <SettingList>
            {stats.Endpoints ? (
              <Attribute isMono name="Endpoints" value={stats.Endpoints.join("\n")} />
            ) : undefined}
            <Attribute
              name="Varies"
              tooltip="Whether the machine is behind a difficult NAT that changes its IP address depending on the destination."
              value={stats.NetInfo?.MappingVariesByDestIP ? "Yes" : "No"}
            />
            <Attribute
              name="Hairpinning"
              tooltip="Whether the machine needs to traverse NATs with hairpinning."
              value={stats.NetInfo?.HairPinning ? "Yes" : "No"}
            />
            <Attribute name="IPv6" value={stats.NetInfo?.WorkingIPv6 ? "Yes" : "No"} />
            <Attribute name="UDP" value={stats.NetInfo?.WorkingUDP ? "Yes" : "No"} />
            <Attribute name="UPnP" value={stats.NetInfo?.UPnP ? "Yes" : "No"} />
            <Attribute name="PCP" value={stats.NetInfo?.PCP ? "Yes" : "No"} />
            <Attribute name="NAT-PMP" value={stats.NetInfo?.PMP ? "Yes" : "No"} />
          </SettingList>
        </Section>
      ) : undefined}
    </div>
  );
}

function getIpv4Address(addresses: string[]) {
  for (const address of addresses) {
    if (address.startsWith("100.")) {
      // Return the first CGNAT address
      return address;
    }
  }

  return "—";
}

function getIpv6Address(addresses: string[]) {
  for (const address of addresses) {
    if (address.startsWith("fd")) {
      // Return the first IPv6 address
      return address;
    }
  }

  return "—";
}
