import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import StatusCircle from "~/components/status-circle";

describe("StatusCircle", () => {
  test("renders online state", () => {
    render(<StatusCircle isOnline={true} />);
    const dot = screen.getByRole("img");
    expect(dot).toBeInTheDocument();
    expect(dot).toHaveAttribute("aria-label", "Online");
  });

  test("renders offline state", () => {
    render(<StatusCircle isOnline={false} />);
    const dot = screen.getByRole("img");
    expect(dot).toBeInTheDocument();
    expect(dot).toHaveAttribute("aria-label", "Offline");
  });

  test("renders expired state", () => {
    render(<StatusCircle isExpired={true} isOnline={false} />);
    const dot = screen.getByRole("img");
    expect(dot).toHaveAttribute("aria-label", "Expired");
  });

  test("applies custom className", () => {
    render(<StatusCircle isOnline={true} className="custom-class" />);
    const dot = screen.getByRole("img");
    expect(dot.getAttribute("class")).toContain("custom-class");
  });
});
