import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Receipt, type ReceiptData } from "./Receipt";

const base: ReceiptData = {
  transactionId: "TXN-AB12CD34",
  feeTitle: "Tuition",
  semester: 3,
  amount: 25000,
  paymentMode: "NET_BANKING",
  paidAt: "2026-03-05",
  wasDelayed: false,
};

describe("Receipt", () => {
  it("shows the receipt and says the payment was simulated", () => {
    render(<Receipt data={base} onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Demo payment receipt" })).toBeInTheDocument();
    expect(screen.getByText("TXN-AB12CD34")).toBeInTheDocument();
    expect(screen.getByText("₹25,000")).toBeInTheDocument();
    expect(screen.getByText("Net banking")).toBeInTheDocument();
    expect(screen.getByText("Semester")).toBeInTheDocument();
    expect(screen.getByText(/no money moved/)).toBeInTheDocument();
    expect(screen.queryByText("Paid after the due date.")).not.toBeInTheDocument();
  });

  it("omits the semester for event payments and flags delayed ones", () => {
    render(<Receipt data={{ ...base, semester: null, wasDelayed: true }} onClose={() => {}} />);
    expect(screen.queryByText("Semester")).not.toBeInTheDocument();
    expect(screen.getByText("Paid after the due date.")).toBeInTheDocument();
  });

  it("closes on the button and on Escape", () => {
    const onClose = vi.fn();
    render(<Receipt data={base} onClose={onClose} />);
    fireEvent.click(screen.getByText("Close"));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
