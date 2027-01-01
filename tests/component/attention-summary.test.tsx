import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import AttentionSummary from "~/routes/machines/components/attention-summary";
import type { PopulatedNode } from "~/utils/node-info";

function makeNode(overrides: Partial<PopulatedNode> = {}): PopulatedNode {
  return {
    id: "1",
    machineKey: "machine:test",
    nodeKey: "nodekey:test",
    discoKey: "disco:test",
    ipAddresses: [],
    name: "node",
    givenName: "node",
    lastSeen: "",
    expiry: null,
    createdAt: "",
    registerMethod: "REGISTER_METHOD_AUTH_KEY",
    tags: [],
    online: true,
    approvedRoutes: [],
    availableRoutes: [],
    subnetRoutes: [],
    routes: [],
    expired: false,
    customRouting: {
      exitRoutes: [],
      exitApproved: false,
      subnetApprovedRoutes: [],
      subnetWaitingRoutes: [],
    },
    ...overrides,
  };
}

describe("AttentionSummary", () => {
  test("counts machines that need attention and selects the clicked filter", async () => {
    const onSelect = vi.fn();
    render(
      <AttentionSummary
        active={null}
        nodes={[
          makeNode({ updateAvailable: true }),
          makeNode({ approved: false }),
          makeNode({ problems: ["node_name_invalid"] }),
        ]}
        onSelect={onSelect}
      />,
    );

    const needsUpdate = screen.getByRole("button", { name: /needs update/i });
    expect(needsUpdate).toHaveTextContent("1");
    expect(screen.getByRole("button", { name: /unapproved/i })).toHaveTextContent("1");
    expect(screen.getByRole("button", { name: /has problems/i })).toHaveTextContent("1");
    expect(screen.getByRole("button", { name: /expiring soon/i })).toHaveTextContent("0");

    await userEvent.click(needsUpdate);
    expect(onSelect).toHaveBeenCalledWith("needs-update");
  });

  test("clears the filter when the active card is clicked again", async () => {
    const onSelect = vi.fn();
    render(
      <AttentionSummary
        active="needs-update"
        nodes={[makeNode({ updateAvailable: true })]}
        onSelect={onSelect}
      />,
    );

    const needsUpdate = screen.getByRole("button", { name: /needs update/i });
    expect(needsUpdate).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(needsUpdate);
    expect(onSelect).toHaveBeenCalledWith(null);
  });
});
