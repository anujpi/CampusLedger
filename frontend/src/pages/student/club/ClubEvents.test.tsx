import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ClubEvents } from "./ClubEvents";
import { TeamForm } from "./TeamForm";
import type { ClubEvent } from "./shared";

afterEach(() => vi.unstubAllGlobals());

describe("TeamForm", () => {
  it("marks blank fields and does not submit", () => {
    const onSubmit = vi.fn();
    render(<TeamForm event={{ name: "Relay" } as ClubEvent} onSubmit={onSubmit} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Team name"), { target: { value: "  " } });
    fireEvent.click(screen.getByRole("button", { name: "Register team" }));

    expect(screen.getByText("Enter a team name.")).toBeInTheDocument();
    expect(screen.getByText("Enter the names of your team members.")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("ClubEvents", () => {
  it("shows a registered but unpaid student that payment is pending, not that they are confirmed", async () => {
    const event = { id: 1, name: "Line follower", dueAt: "2999-01-01T10:00:00", paid: true, amount: 150, myEventMemberId: 7, myPaymentDone: false };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([event]))));
    render(<ClubEvents clubId={1} isLeader={false} />);

    expect(await screen.findByText("Payment pending")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pay ₹150 for Line follower" })).toBeEnabled();
    expect(screen.queryByText(/registered|confirmed|^paid$/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^register/i })).not.toBeInTheDocument();
  });
});
