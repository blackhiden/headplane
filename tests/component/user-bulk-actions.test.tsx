import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test, vi } from "vitest";

import BulkActions, { type BulkUserTarget } from "~/routes/users/components/bulk-actions";

function renderBulk(users: BulkUserTarget[], onClear = vi.fn()) {
  let form: FormData | undefined;
  const router = createMemoryRouter([
    {
      path: "/",
      element: <BulkActions onClear={onClear} selectedUsers={users} writable />,
      action: async ({ request }) => {
        form = await request.formData();
        return { ok: true };
      },
    },
  ]);

  render(<RouterProvider router={router} />);

  return { onClear, form: () => form };
}

test("bulk disable submits batch_disable for the selected users", async () => {
  const { form, onClear } = renderBulk([
    { id: "1", name: "alice", machineCount: 1, disabled: false },
    { id: "2", name: "bob", machineCount: 0, disabled: false },
  ]);

  await userEvent.click(screen.getByRole("button", { name: "Disable" }));
  await screen.findByRole("alertdialog");
  await userEvent.click(screen.getByRole("button", { name: "Confirm" }));

  await waitFor(() => expect(form()?.get("intent")).toBe("batch_disable"));
  expect(form()?.get("user_ids")).toBe("1,2");
  await waitFor(() => expect(onClear).toHaveBeenCalled());
});

test("bulk enable submits batch_enable and delete waits for machines to go", async () => {
  const { form } = renderBulk([{ id: "3", name: "carol", machineCount: 1, disabled: true }]);

  expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Disable" })).toBeDisabled();

  await userEvent.click(screen.getByRole("button", { name: "Enable" }));
  await screen.findByRole("alertdialog");
  await userEvent.click(screen.getByRole("button", { name: "Confirm" }));

  await waitFor(() => expect(form()?.get("intent")).toBe("batch_enable"));
  expect(form()?.get("user_ids")).toBe("3");
});
