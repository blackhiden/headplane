import { render, screen } from "@testing-library/react";
import type React from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, test } from "vitest";

import ActionDialog from "~/components/action-dialog";
import Button from "~/components/button";
import { Dialog, DialogActions, DialogClose, DialogTitle } from "~/components/dialog";

// Dialogs render through a router portal, and `ActionDialog` submits with
// react-router's fetcher form, so every dialog in a test needs a data router.
function renderInRouter(element: React.ReactElement) {
  const router = createMemoryRouter([{ path: "/", element }], {
    initialEntries: ["/"],
  });

  return render(<RouterProvider router={router} />);
}

describe("Dialog", () => {
  test("keeps every child inside the card", async () => {
    // Regression test: dialogs that passed more than one child treated the
    // first one as a trigger, dropped the actions, and rendered the rest on
    // the bare overlay instead of a card.
    renderInRouter(
      <Dialog open>
        <DialogTitle>Routes for bergema</DialogTitle>
        <p>This machine doesn&apos;t advertise any routes.</p>
        <DialogActions>
          <DialogClose render={<Button>Done</Button>} />
        </DialogActions>
      </Dialog>,
    );

    const card = await screen.findByRole("alertdialog");
    expect(card).toContainElement(screen.getByText("Routes for bergema"));
    expect(card).toContainElement(screen.getByText("This machine doesn't advertise any routes."));
    expect(card).toContainElement(screen.getByRole("button", { name: "Done" }));
  });
});

describe("ActionDialog", () => {
  test("renders its form inside the dialog card", async () => {
    renderInRouter(
      <ActionDialog
        description="The user signs in later."
        intent="create"
        open
        submitLabel="Create user"
        title="Create a Headscale user"
      >
        <input aria-label="Username" name="name" />
      </ActionDialog>,
    );

    const card = await screen.findByRole("alertdialog");
    expect(card).toContainElement(screen.getByText("Create a Headscale user"));
    expect(card).toContainElement(screen.getByRole("textbox", { name: "Username" }));
    expect(card).toContainElement(screen.getByRole("button", { name: "Create user" }));
    expect(card).toContainElement(screen.getByRole("button", { name: "Cancel" }));
  });
});
