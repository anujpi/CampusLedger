import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LoadError } from "@/components/LoadError";
import { useLoad } from "@/hooks/useLoad";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { EmptyState } from "@/components/EmptyState";
import { Field } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { Receipt } from "@/components/Receipt";
import { SkeletonRows } from "@/components/Skeletons";
import { api, errorMessage, fieldErrorsOf } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/format";

/** Matches the backend PaymentHistoryDTO. `semester` is null for event payments. */
export interface Payment {
  transactionId: string;
  feeTitle: string;
  semester: number | null;
  amount: number;
  paymentMode: string;
  paidAt: string;
  isDelayed: boolean;
}

const modes: Record<string, string> = { UPI: "UPI", CARD: "Card", NET_BANKING: "Net banking", CASH: "Cash" };

export function PaymentReceiptFor({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  return <Receipt data={{ ...payment, wasDelayed: payment.isDelayed }} onClose={onClose} />;
}

function ReportProblem({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const [subject, setSubject] = useState(`Problem with payment ${payment.transactionId}`);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const sending = useRef(false);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    setFields({});
    try {
      await api("/api/student/chatbox", { method: "POST", body: { subject, firstMessage: message } });
      toast.success("Ticket opened. The office will reply under Tickets.");
      onClose();
    } catch (err) {
      setFields(fieldErrorsOf(err));
      setError(errorMessage(err, "The ticket was not opened. Try again."));
      setBusy(false);
      sending.current = false;
    }
  };

  return (
    <Dialog open onClose={onClose} title="Report a problem" description={`${payment.feeTitle}, ${formatINR(payment.amount)}`}>
      <form onSubmit={send} className="flex flex-col gap-4">
        <Field label="Subject" error={fields.subject}>
          <input className="input" required maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <Field label="What went wrong?" error={fields.firstMessage}>
          <textarea className="input" required maxLength={2000} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
        <button type="submit" className="btn btn-primary self-end" disabled={busy}>
          {busy ? "Opening…" : "Open ticket"}
        </button>
      </form>
    </Dialog>
  );
}

/** Payments as ledger rows, each with its receipt. `total` adds up exactly the rows shown. */
export function PaymentTable({ payments, total, limit }: { payments: Payment[]; total?: boolean; limit?: number }) {
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [problem, setProblem] = useState<Payment | null>(null);
  const rows = newestFirst(payments).slice(0, limit);
  const sum = Math.round(rows.reduce((acc, p) => acc + p.amount * 100, 0)) / 100;

  return (
    <>
      <div className="panel">
        <table className="ledger">
          <thead>
            <tr>
              <th scope="col">Paid for</th>
              <th scope="col">Date</th>
              <th scope="col">Method</th>
              <th scope="col" className="num">Amount</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.transactionId}>
                <td>
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{p.feeTitle}</p>
                    <p className="break-all text-xs text-muted-foreground">
                      {p.semester ? `Semester ${p.semester}` : "Event"}, {p.transactionId}
                    </p>
                  </div>
                </td>
                <td data-label="Date" className="whitespace-nowrap">
                  <div>
                    {formatDate(p.paidAt)}
                    {p.isDelayed && <p className="text-xs font-semibold text-late">Paid late</p>}
                  </div>
                </td>
                <td data-label="Method">{modes[p.paymentMode] ?? p.paymentMode}</td>
                <td data-label="Amount" className="num font-semibold">{formatINR(p.amount)}</td>
                <td>
                  <div className="flex w-full flex-wrap justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProblem(p)}>
                      Report a problem
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReceipt(p)}>
                      Receipt
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {total && (
          <div className="ledger-total flex items-baseline justify-between gap-4 px-4 py-3">
            <span>Total paid</span>
            <span className="font-display text-2xl">{formatINR(sum)}</span>
          </div>
        )}
      </div>
      {receipt && <PaymentReceiptFor payment={receipt} onClose={() => setReceipt(null)} />}
      {problem && <ReportProblem payment={problem} onClose={() => setProblem(null)} />}
    </>
  );
}

/** Newest first. The server sends dates without times, so same-day rows go latest saved first. */
const newestFirst = (payments: Payment[]) => [...payments].reverse().sort((a, b) => b.paidAt.localeCompare(a.paidAt));

export default function PaymentHistory() {
  const { data, error, reload } = useLoad<Payment[]>("/api/student/payment-history");
  const [search, setSearch] = useState("");
  const [semester, setSemester] = useState("");

  const all = data ?? [];
  const semesters = [...new Set(all.flatMap((p) => p.semester ?? []))].sort((a, b) => a - b);
  const q = search.trim().toLowerCase();
  const shown = all.filter(
    (p) =>
      (!semester || String(p.semester) === semester) &&
      (p.feeTitle.toLowerCase().includes(q) || p.transactionId.toLowerCase().includes(q)),
  );

  return (
    <>
      <PageHeader title="Payments" description="Everything you have paid, for fees and club events. Payments here are simulated, so no real money moves." />

      {error && (
        <div className="mb-4">
          <LoadError message={error} onRetry={reload} />
        </div>
      )}

      {!data ? (
        !error && <SkeletonRows />
      ) : all.length === 0 ? (
        <div className="panel">
          <EmptyState title="No payments yet" description="Receipts appear here after you pay a fee or for an event." />
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-4">
            <div className="min-w-[min(14rem,100%)] flex-1">
              <Field label="Search by name or transaction ID">
                <input type="search" className="input" value={search} onChange={(e) => setSearch(e.target.value)} />
              </Field>
            </div>
            <div className="w-full sm:w-48">
              <Field label="Semester">
                <select className="input" value={semester} onChange={(e) => setSemester(e.target.value)}>
                  <option value="">All payments</option>
                  {semesters.map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
          {shown.length === 0 ? (
            <p role="status" className="panel px-4 py-8 text-center text-muted-foreground">
              No payments match. Clear the search or choose all payments.
            </p>
          ) : (
            <PaymentTable payments={shown} total />
          )}
        </>
      )}
    </>
  );
}
