import { Printer } from "lucide-react";
import { Bahi } from "@/components/Bahi";
import { Dialog } from "@/components/Dialog";
import { formatDate, formatINR } from "@/lib/format";

/** Matches the backend PaymentReceipt. `semester` is null for event payments. */
export interface ReceiptData {
  transactionId: string;
  feeTitle: string;
  semester: number | null;
  amount: number;
  paymentMode: string;
  paidAt: string;
  wasDelayed: boolean;
}

export interface ReceiptProps {
  data: ReceiptData;
  onClose: () => void;
  /** True for a payment made just now. */
  celebrate?: boolean;
}

const modes: Record<string, string> = { UPI: "UPI", CARD: "Card", NET_BANKING: "Net banking", CASH: "Cash" };

export function Receipt({ data, onClose, celebrate }: ReceiptProps) {
  const rows: [string, string][] = [
    ["Transaction ID", data.transactionId],
    ["Paid for", data.feeTitle],
    ...(data.semester != null ? [["Semester", String(data.semester)] as [string, string]] : []),
    ["Method", modes[data.paymentMode] ?? data.paymentMode],
    ["Date", formatDate(data.paidAt)],
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      title="Demo payment receipt"
      description="CampusLedger. This payment was simulated and no money moved."
      size="sm"
      className="receipt-dialog"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer aria-hidden className="h-4 w-4" />
            Print
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      {celebrate && (
        <div className="no-print flex justify-center">
          <Bahi pose="happy" size={80} />
        </div>
      )}
      <dl className="text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-border py-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-right font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
        <div className="ledger-total mt-3 flex items-baseline justify-between gap-4 py-2">
          <dt>Amount</dt>
          <dd className="font-display text-2xl">{formatINR(data.amount)}</dd>
        </div>
      </dl>
      {data.wasDelayed && <p className="text-sm font-semibold text-late">Paid after the due date.</p>}
    </Dialog>
  );
}
