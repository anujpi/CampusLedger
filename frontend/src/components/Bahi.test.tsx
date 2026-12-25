import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Bahi, type BahiPose } from "./Bahi";

const poses: BahiPose[] = [
  "idle", "wave", "happy", "love", "giggle", "sleep", "yawn",
  "confused", "dizzy", "shy", "peek", "count", "party", "walk",
];

describe("Bahi", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it.each(poses)("draws %s", (pose) => {
    const { container } = render(<Bahi pose={pose} />);
    expect(container.querySelectorAll(".bahi-f").length).toBeGreaterThanOrEqual(2);
    expect(container.innerHTML).not.toMatch(/NaN|undefined/);
  });

  it("is hidden from assistive tech unless labelled", () => {
    const { container, rerender } = render(<Bahi />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    rerender(<Bahi label="Bahi waves" />);
    expect(screen.getByRole("img", { name: "Bahi waves" })).toBeInTheDocument();
  });

  it("giggles on a tap, gets dizzy on four, then settles", () => {
    render(<Bahi interactive />);
    const bahi = screen.getByRole("button", { name: "Poke Bahi" });
    fireEvent.click(bahi);
    expect(bahi).toHaveAttribute("data-pose", "giggle");
    for (let i = 0; i < 3; i++) fireEvent.click(bahi);
    expect(bahi).toHaveAttribute("data-pose", "dizzy");
    act(() => vi.advanceTimersByTime(3000));
    expect(bahi).toHaveAttribute("data-pose", "idle");
  });

  it("loves a long press, sleeps when ignored and wakes on a key", () => {
    render(<Bahi interactive />);
    const bahi = screen.getByRole("button");
    fireEvent.pointerDown(bahi);
    act(() => vi.advanceTimersByTime(500));
    fireEvent.pointerUp(bahi);
    fireEvent.click(bahi, { detail: 1 });
    expect(bahi).toHaveAttribute("data-pose", "love");
    act(() => vi.advanceTimersByTime(30_000));
    expect(bahi).toHaveAttribute("data-pose", "sleep");
    fireEvent.keyDown(window, { key: "a" });
    expect(bahi).toHaveAttribute("data-pose", "idle");
  });

  it("lets the pose prop win and leaves no timers behind", () => {
    const { unmount } = render(<Bahi interactive pose="party" />);
    fireEvent.click(screen.getByRole("button"));
    fireEvent.pointerDown(screen.getByRole("button"));
    expect(screen.getByRole("button")).toHaveAttribute("data-pose", "party");
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
