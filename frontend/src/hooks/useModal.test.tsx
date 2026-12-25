import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Dialog } from "@/components/Dialog";

const tapBackdrop = () => {
  const dialog = screen.getByRole("dialog");
  fireEvent.pointerDown(dialog);
  fireEvent.click(dialog);
};

describe("a tap on the backdrop", () => {
  it("closes a dialog with nothing to type, not one with a form to type in", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Dialog open onClose={onClose} title="New ticket">
        <form><textarea /></form>
      </Dialog>,
    );
    tapBackdrop();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);

    rerender(
      <Dialog open onClose={onClose} title="Pay">
        <form><input type="radio" /></form>
      </Dialog>,
    );
    tapBackdrop();
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
