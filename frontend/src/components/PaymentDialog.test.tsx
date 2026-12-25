import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { PaymentDialog } from "./PaymentDialog";

const props = { open: true, title: "Tuition", amount: 25000 };

describe("PaymentDialog", () => {
  it("pays once with the chosen method, stays put while paying, then closes", async () => {
    let finish = () => {};
    const onPay = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const onClose = vi.fn();
    render(<PaymentDialog {...props} onPay={onPay} onClose={onClose} />);

    fireEvent.click(screen.getByLabelText("Net banking"));
    const form = screen.getByRole("button", { name: "Pay ₹25,000" }).closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    expect(onPay).toHaveBeenCalledTimes(1);
    expect(onPay).toHaveBeenCalledWith("NET_BANKING");
    expect(onClose).not.toHaveBeenCalled();
    finish();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("shows the server's message and lets the student retry", async () => {
    const onPay = vi.fn().mockRejectedValue(new Error("Fee already paid"));
    const onClose = vi.fn();
    render(<PaymentDialog {...props} onPay={onPay} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Pay ₹25,000" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Fee already paid");
    expect(screen.getByRole("button", { name: "Pay ₹25,000" })).toBeEnabled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
