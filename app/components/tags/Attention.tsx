import Chip from "../chip";
import Tooltip from "../tooltip";

export function NeedsUpdateTag() {
  return (
    <Tooltip content="A newer stable Tailscale client is available for this machine.">
      <Chip text="Needs update" variant="warn" />
    </Tooltip>
  );
}

export function UnapprovedTag() {
  return (
    <Tooltip content="This device is waiting for an administrator to approve it before it can join the tailnet.">
      <Chip text="Unapproved" variant="bad" />
    </Tooltip>
  );
}

export function ProblemsTag({ problems }: { problems: string[] }) {
  return (
    <Tooltip content={`This machine fails Headscale health checks: ${problems.join(", ")}.`}>
      <Chip text="Problems" variant="bad" />
    </Tooltip>
  );
}
