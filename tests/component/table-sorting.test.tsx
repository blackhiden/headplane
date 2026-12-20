import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentType, ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test } from "vitest";

import MachinesOverview from "~/routes/machines/overview";
import UsersOverview, { type UnlinkedHeadscaleUser } from "~/routes/users/overview";
import type { Machine, User } from "~/types";
import type { PopulatedNode } from "~/utils/node-info";

const MachinesPage = MachinesOverview as unknown as ComponentType<{ loaderData: unknown }>;
const UsersPage = UsersOverview as unknown as ComponentType<{ loaderData: unknown }>;

function renderPage(element: ReactNode, path: string) {
  const router = createMemoryRouter([{ path, element }], { initialEntries: [path] });
  return render(<RouterProvider router={router} />);
}

function makeNode(overrides: Partial<PopulatedNode>): PopulatedNode {
  return {
    id: "1",
    machineKey: "mk",
    nodeKey: "nk",
    discoKey: "dk",
    ipAddresses: ["100.64.0.1"],
    name: "host",
    lastSeen: "2026-01-01T00:00:00Z",
    expiry: null,
    createdAt: "2026-01-01T00:00:00Z",
    registerMethod: "REGISTER_METHOD_AUTH_KEY",
    tags: [],
    givenName: "display",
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

const users: User[] = [
  {
    id: "user-1",
    name: "alice",
    createdAt: "2026-01-01T00:00:00Z",
    displayName: "Amy Owner",
  },
  {
    id: "user-2",
    name: "bob",
    createdAt: "2026-01-01T00:00:00Z",
  },
];

function machinesData(
  nodes: PopulatedNode[],
  annotations: Record<string, { groups: string[]; note: string | null }> = {},
) {
  return {
    access: {},
    annotations,
    existingGroups: [],
    existingTags: [],
    latestVersion: undefined,
    policyTags: [],
    magic: undefined,
    nodes: nodes as Machine[],
    populatedNodes: nodes,
    preAuth: false,
    publicServer: "https://example.com",
    server: "https://example.com",
    supportsNodeOwnerChange: true,
    supportsDisablingKeyExpiry: true,
    users,
    writable: true,
  };
}

test("machines table shows owner display name before machine name and sorts its columns", async () => {
  const nodes = [
    makeNode({ id: "1", givenName: "zebra", user: users[0] }),
    makeNode({ id: "2", givenName: "apple", user: users[1] }),
  ];
  const annotations = {
    "1": { groups: ["beta"], note: "a" },
    "2": { groups: ["alpha"], note: "b" },
  };

  renderPage(<MachinesPage loaderData={machinesData(nodes, annotations)} />, "/machines");

  const headers = screen.getAllByRole("columnheader").map((th) => th.textContent?.trim());
  expect(headers.indexOf("Display Name")).toBeLessThan(headers.indexOf("Name"));

  const rows = () => screen.getAllByRole("row").filter((row) => row.closest("tbody"));
  const cells = () => rows()[0]!.querySelectorAll("td");

  // Default sort is by Name (givenName), and the owner falls back to username.
  expect(rows()[0]).toHaveTextContent("apple");
  expect(cells()[1]).toHaveTextContent("bob");
  expect(cells()[2]).toHaveTextContent("apple");

  await userEvent.click(screen.getByRole("button", { name: "Display Name" }));
  expect(rows()[0]).toHaveTextContent("zebra");
  expect(cells()[1]).toHaveTextContent("Amy Owner");
  expect(cells()[1]).toHaveTextContent("alice");

  await userEvent.click(screen.getByRole("button", { name: "Display Name" }));
  expect(rows()[0]).toHaveTextContent("apple");

  await userEvent.click(screen.getByRole("button", { name: "Name" }));
  expect(rows()[0]).toHaveTextContent("apple");

  await userEvent.click(screen.getByRole("button", { name: "Name" }));
  expect(rows()[0]).toHaveTextContent("zebra");

  await userEvent.click(screen.getByRole("button", { name: "Groups" }));
  expect(rows()[0]).toHaveTextContent("apple");

  await userEvent.click(screen.getByRole("button", { name: "Note" }));
  expect(rows()[0]).toHaveTextContent("zebra");
});

function unlinkedUser(overrides: Partial<UnlinkedHeadscaleUser>): UnlinkedHeadscaleUser {
  return {
    id: "1",
    name: "user",
    createdAt: "2026-01-01T00:00:00Z",
    machines: [],
    groups: [],
    ...overrides,
  };
}

test("unlinked Headscale users table sorts by user, created date, status, groups, and note", async () => {
  const users = [
    unlinkedUser({
      id: "1",
      name: "zoe",
      displayName: "Zoe",
      createdAt: "2026-01-01T00:00:00Z",
      machines: [makeNode({ online: false, lastSeen: "2025-12-01T00:00:00Z" })],
      annotation: { groups: ["alpha"], note: "first" },
    }),
    unlinkedUser({
      id: "2",
      name: "amy",
      displayName: "Amy",
      createdAt: "2026-01-03T00:00:00Z",
      machines: [makeNode({ online: true, lastSeen: "2026-01-03T00:00:00Z" })],
      annotation: { groups: ["beta"], note: "second" },
    }),
  ];

  renderPage(
    <UsersPage
      loaderData={{
        writable: true,
        canEditGroups: true,
        existingGroups: [],
        policyGroups: [],
        policyHasComments: false,
        currentUserId: undefined,
        isOwner: true,
        oidc: undefined,
        magic: undefined,
        apiError: undefined,
        headplaneUsers: [],
        unlinkedHeadscaleUsers: users,
        headscaleUsersForLink: [],
      }}
    />,
    "/users",
  );

  const rows = () => screen.getAllByRole("row").filter((row) => row.closest("tbody"));

  expect(rows()[0]).toHaveTextContent("Amy");

  for (const header of ["Created At", "Status", "Groups", "Note"]) {
    const button = screen.getByRole("button", { name: header });
    await userEvent.click(button);
    expect(rows()[0]).toHaveTextContent("Zoe");
    await userEvent.click(button);
    expect(rows()[0]).toHaveTextContent("Amy");
  }
});
