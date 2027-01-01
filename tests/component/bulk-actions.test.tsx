import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test } from "vitest";

import BulkActions from "~/routes/machines/components/bulk-actions";

test("bulk delete submits a batch_delete intent for the selected machines", async () => {
  const router = createMemoryRouter([
    {
      path: "/",
      element: <BulkActions onClear={() => {}} selectedIds={["node-1", "node-2"]} writable />,
    },
  ]);
  render(<RouterProvider router={router} />);

  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  const form = dialog.querySelector("form");
  expect(form).not.toBeNull();
  expect(form!.elements.namedItem("intent")).toHaveProperty("value", "batch_delete");
  expect(form!.elements.namedItem("node_ids")).toHaveProperty("value", "node-1,node-2");
});

test("bulk approve submits a batch_approve intent for the selected machines", async () => {
  const router = createMemoryRouter([
    {
      path: "/",
      element: (
        <BulkActions
          canApprove
          canApproveRoutes={false}
          onClear={() => {}}
          selectedIds={["node-1", "node-2"]}
          writable
        />
      ),
    },
  ]);
  render(<RouterProvider router={router} />);

  await userEvent.click(screen.getByRole("button", { name: "Approve" }));
  const dialog = await screen.findByRole("alertdialog");
  const form = dialog.querySelector("form");
  expect(form).not.toBeNull();
  expect(form!.elements.namedItem("intent")).toHaveProperty("value", "batch_approve");
  expect(form!.elements.namedItem("node_ids")).toHaveProperty("value", "node-1,node-2");
});

test("bulk approve routes submits a batch_approve_routes intent", async () => {
  const router = createMemoryRouter([
    {
      path: "/",
      element: (
        <BulkActions
          canApprove={false}
          canApproveRoutes
          onClear={() => {}}
          selectedIds={["node-1"]}
          writable
        />
      ),
    },
  ]);
  render(<RouterProvider router={router} />);

  await userEvent.click(screen.getByRole("button", { name: "Approve routes" }));
  const dialog = await screen.findByRole("alertdialog");
  const form = dialog.querySelector("form");
  expect(form).not.toBeNull();
  expect(form!.elements.namedItem("intent")).toHaveProperty("value", "batch_approve_routes");
  expect(form!.elements.namedItem("node_ids")).toHaveProperty("value", "node-1");
});
