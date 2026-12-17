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
