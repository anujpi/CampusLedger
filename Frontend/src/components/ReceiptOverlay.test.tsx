import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ReceiptOverlay, type ReceiptData } from "./ReceiptOverlay";

const base: ReceiptData = {
  transactionId: "TXN-AB12CD34",
  feeTitle: "Tuition",
  semester: 3,
  amount: 25000,
  paymentMode: "CARD",
  paidAt: "2026-03-05",
  wasDelayed: false,
};

describe("ReceiptOverlay", () => {
  it("shows the receipt details", () => {
    render(<ReceiptOverlay data={base} onClose={() => {}} />);
    expect(screen.getByText("TXN-AB12CD34")).toBeInTheDocument();
    expect(screen.getByText("₹25,000")).toBeInTheDocument();
    expect(screen.getByText("Semester")).toBeInTheDocument();
    expect(screen.queryByText("DELAYED PAYMENT")).not.toBeInTheDocument();
  });

  it("omits the semester for event payments and flags delayed ones", () => {
    render(<ReceiptOverlay data={{ ...base, semester: null, wasDelayed: true }} onClose={() => {}} />);
    expect(screen.queryByText("Semester")).not.toBeInTheDocument();
    expect(screen.getByText("DELAYED PAYMENT")).toBeInTheDocument();
  });

  it("calls onClose", () => {
    const onClose = vi.fn();
    render(<ReceiptOverlay data={base} onClose={onClose} />);
    fireEvent.click(screen.getByText("Close"));
    expect(onClose).toHaveBeenCalled();
  });
});
