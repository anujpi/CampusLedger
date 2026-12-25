import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { api } from "@/lib/api";
import Dashboard from "./Dashboard";

vi.mock("@/lib/api", async (actual) => ({ ...(await actual<typeof import("@/lib/api")>()), api: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { fullName: "Sahil Gupta" } }) }));
vi.mock("@/context/NotificationContext", () => ({ useNotificationContext: () => ({ latestNotification: null }) }));

const fee = {
  id: 7,
  feeRequest: { id: 1, title: "Tuition fee", description: "", semester: 3 },
  dueDate: "2099-01-10",
  amount: 25000,
  feeStatus: "PENDING",
  paidAt: null,
};

const event = { eventMemberId: 9, eventId: 2, eventName: "Line follower", clubName: "Robotics", clubId: 1, dueAt: "2099-01-01T10:00:00", venue: null, paymentRequired: true, paymentDone: false, amount: 150 };
const show = () => render(<MemoryRouter><Dashboard /></MemoryRouter>);

describe("Dashboard", () => {
  it("adds unpaid event fees that have not ended to the total", async () => {
    const others = [
      { ...event, eventMemberId: 10, eventName: "Ended", dueAt: "2000-01-01T10:00:00" },
      { ...event, eventMemberId: 11, eventName: "Settled", paymentDone: true },
      { ...event, eventMemberId: 12, eventName: "Free", paymentRequired: false, amount: 0 },
    ];
    vi.mocked(api).mockImplementation(async (path: string) =>
      path === "/api/student/fees" ? [fee] : path === "/api/event/my" ? [event, ...others] : [],
    );
    show();

    expect(await screen.findByText("₹25,150")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pay ₹150 for Line follower" })).toBeInTheDocument();
    expect(screen.queryByText(/^(Ended|Settled|Free)$/)).not.toBeInTheDocument();
  });

  it("shows no total and no 'nothing to pay' when a load failed", async () => {
    vi.mocked(api).mockImplementation(async (path: string) => {
      if (path === "/api/event/my") throw new Error("Events did not load");
      return [];
    });
    show();

    expect(await screen.findByText("Events did not load")).toBeInTheDocument();
    expect(screen.queryByText("Total due")).not.toBeInTheDocument();
    expect(screen.queryByText(/nothing to pay/i)).not.toBeInTheDocument();
  });

  it("pays through the server and shows its transaction id", async () => {
    vi.mocked(api).mockImplementation(async (path: string) => {
      if (path === "/api/student/fees") return [fee];
      if (path === "/api/student/pay") {
        return { transactionId: "TXN-FROM-SERVER", feeTitle: "Tuition fee", semester: 3, amount: 25000, paymentMode: "UPI", paidAt: "2026-12-25", wasDelayed: false };
      }
      return [];
    });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    fireEvent.click(await screen.findByRole("button", { name: "Pay ₹25,000" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.submit(dialog.querySelector("form")!);

    expect(await screen.findByText("TXN-FROM-SERVER")).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith("/api/student/pay", { method: "POST", body: { studentFeeId: 7, paymentMode: "UPI" } });
  });
});
