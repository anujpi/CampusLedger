import { useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { errorMessage } from "@/lib/api";
import { formatINR } from "@/lib/format";

export type PayMode = "UPI" | "CARD" | "NET_BANKING";

export interface PaymentDialogProps {
  open: boolean;
  title: string;
  amount: number;
  /** Throw to keep the dialog open and show the message. The dialog calls onClose when it resolves. */
  onPay: (mode: PayMode) => Promise<void>;
  onClose: () => void;
}

const methods: [PayMode, string][] = [
  ["UPI", "UPI"],
  ["CARD", "Card"],
  ["NET_BANKING", "Net banking"],
];

// No card, UPI ID or bank inputs on purpose: nobody should be able to type real details into a demo.
export function PaymentDialog(props: PaymentDialogProps) {
  return props.open ? <Payment {...props} /> : null;
}

function Payment({ title, amount, onPay, onClose }: PaymentDialogProps) {
  const [mode, setMode] = useState<PayMode>("UPI");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const paying = useRef(false);

  const close = () => {
    if (!paying.current) onClose();
  };

  const pay = async (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (paying.current) return;
    paying.current = true;
    setBusy(true);
    setError("");
    try {
      await onPay(mode);
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Payment did not go through. Try again."));
      setBusy(false);
    } finally {
      paying.current = false;
    }
  };

  return (
    <Dialog open onClose={close} title={title} size="sm">
      <Alert tone="info">Demo payment. No real money moves.</Alert>
      <form onSubmit={pay} className="flex flex-col gap-4">
        <fieldset disabled={busy}>
          <legend className="mb-1 text-sm font-semibold">Payment method</legend>
          <div className="divide-y divide-border rounded-md border border-border">
            {methods.map(([value, label]) => (
              <label key={value} className="flex min-h-[44px] cursor-pointer items-center gap-3 px-3">
                <input type="radio" name="payment-method" value={value} checked={mode === value} onChange={() => setMode(value)} className="h-4 w-4" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        {error && <Alert tone="error">{error}</Alert>}
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>
          {busy ? "Paying…" : `Pay ${formatINR(amount)}`}
        </button>
      </form>
    </Dialog>
  );
}
