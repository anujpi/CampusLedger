import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { LoadError } from "@/components/LoadError";
import { useLoad } from "@/hooks/useLoad";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { PaymentDialog, type PayMode } from "@/components/PaymentDialog";
import { Receipt, type ReceiptData } from "@/components/Receipt";
import { SemesterTabs } from "@/components/SemesterTabs";
import { SkeletonRows } from "@/components/Skeletons";
import { StatusBadge } from "@/components/StatusBadge";
import { useNotificationContext } from "@/context/NotificationContext";
import { api } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/format";
import { PaymentReceiptFor, type Payment } from "./PaymentHistory";

/** Matches the backend StudentFeeDTO. DELAYED is a legacy status meaning paid late. */
export interface Fee {
  id: number;
  feeRequest: { id: number; title: string; description: string | null; semester: number };
  dueDate: string;
  amount: number;
  feeStatus: "PENDING" | "PAID" | "DELAYED";
  paidAt: string | null;
}

export function DueDate({ fee, prefix }: { fee: Fee; prefix?: string }) {
  // en-CA formats as yyyy-mm-dd in local time, the same shape as dueDate
  const overdue = fee.feeStatus === "PENDING" && fee.dueDate < new Date().toLocaleDateString("en-CA");
  return overdue ? (
    <span className="font-semibold text-late">Overdue, was due {formatDate(fee.dueDate)}</span>
  ) : (
    <span>{prefix}{formatDate(fee.dueDate)}</span>
  );
}

/** Pay one fee, then show the server's receipt. `onChanged` asks the page to fetch again. */
export function FeePayment({ fee, onChanged, onClose }: { fee: Fee; onChanged: () => void; onClose: () => void }) {
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const paid = useRef(false);

  const pay = async (paymentMode: PayMode) => {
    try {
      const result = await api<ReceiptData>("/api/student/pay", { method: "POST", body: { studentFeeId: fee.id, paymentMode } });
      paid.current = true;
      setReceipt(result);
      toast.success("Payment recorded");
    } finally {
      // also after a failure: "already paid" means the list is out of date
      onChanged();
    }
  };

  if (receipt) {
    return (
      <Receipt
        data={receipt}
        celebrate
        onClose={() => {
          onClose();
          // the Pay button that opened this is gone now
          setTimeout(() => document.getElementById("main")?.focus());
        }}
      />
    );
  }
  return (
    <PaymentDialog
      open
      title={fee.feeRequest.title}
      amount={fee.amount}
      onPay={pay}
      // the dialog closes itself after paying, but the receipt still has to be shown
      onClose={() => !paid.current && onClose()}
    />
  );
}

// the two records share no id, so only an unambiguous match counts
function paymentFor(fee: Fee, payments: Payment[]) {
  const matches = payments.filter(
    (p) =>
      p.semester === fee.feeRequest.semester &&
      p.feeTitle === fee.feeRequest.title &&
      p.amount === fee.amount &&
      p.paidAt === fee.paidAt,
  );
  return matches.length === 1 ? matches[0] : null;
}

// the earliest semester with something to pay, else the latest one paid for
function usefulSemester(pending: Fee[], payments: Payment[]) {
  if (pending.length) return Math.min(...pending.map((f) => f.feeRequest.semester));
  return Math.max(1, ...payments.map((p) => p.semester ?? 1));
}

export default function MyFees() {
  const { latestNotification } = useNotificationContext();
  // /api/student/fees lists only unpaid fees; a whole semester has its own endpoint
  const pending = useLoad<Fee[]>("/api/student/fees", latestNotification?.id);
  const history = useLoad<Payment[]>("/api/student/payment-history");
  const [semester, setSemester] = useState<number | null>(null);
  const fees = useLoad<Fee[]>(`/api/student/fees/semester/${semester ?? 1}`, latestNotification?.id);
  const [paying, setPaying] = useState<Fee | null>(null);
  const [receipt, setReceipt] = useState<Payment | null>(null);

  // chosen once, so paying the last pending fee does not jump to another tab
  useEffect(() => {
    if ((pending.data || pending.error) && (history.data || history.error)) {
      setSemester((s) => s ?? usefulSemester(pending.data ?? [], history.data ?? []));
    }
  }, [pending.data, pending.error, history.data, history.error]);

  const active = semester ?? 1;
  const rows = [...(fees.data ?? [])].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const due = rows.filter((f) => f.feeStatus === "PENDING").reduce((acc, f) => acc + f.amount * 100, 0) / 100;

  const reload = () => {
    pending.reload();
    fees.reload();
    history.reload();
  };

  return (
    <>
      <PageHeader title="Fees" description="Fees raised for you, by semester. Payments here are simulated, so no real money moves." />

      {(fees.error || history.error) && (
        <div className="mb-4">
          <LoadError message={fees.error || history.error} onRetry={reload} />
        </div>
      )}

      {semester !== null && <SemesterTabs active={active} onChange={setSemester} />}
      {!fees.data || semester === null ? (
        !fees.error && <SkeletonRows />
      ) : (
        <>
          {rows.length === 0 ? (
            <div className="panel">
              <EmptyState
                title={`No fees for semester ${active}`}
                description="Fees appear here when the office raises them. Choose another semester to see its fees."
              />
            </div>
          ) : (
            <div className="panel">
              <table className="ledger">
                <thead>
                  <tr>
                    <th scope="col">Fee</th>
                    <th scope="col">Due date</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="num">Amount</th>
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((fee) => {
                    const payment = fee.feeStatus === "PENDING" ? null : paymentFor(fee, history.data ?? []);
                    return (
                      <tr key={fee.id}>
                        <td>
                          <div className="min-w-0">
                            <p className="break-words font-semibold">{fee.feeRequest.title}</p>
                            {fee.feeRequest.description && (
                              <p className="break-words text-xs text-muted-foreground">{fee.feeRequest.description}</p>
                            )}
                          </div>
                        </td>
                        <td data-label="Due date"><DueDate fee={fee} /></td>
                        <td data-label="Status"><StatusBadge status={fee.feeStatus} /></td>
                        <td data-label="Amount" className="num font-semibold">{formatINR(fee.amount)}</td>
                        <td>
                          <div className="flex w-full justify-end">
                            {fee.feeStatus === "PENDING" ? (
                              <button type="button" className="btn btn-primary btn-sm" onClick={() => setPaying(fee)}>
                                Pay {formatINR(fee.amount)}
                              </button>
                            ) : payment ? (
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReceipt(payment)}>
                                Receipt
                              </button>
                            ) : (
                              history.data && <Link to="/student/payments" className="btn btn-ghost btn-sm">See in Payments</Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="ledger-total flex items-baseline justify-between gap-4 px-4 py-3">
                <span>Due this semester</span>
                <span className="font-display text-2xl">{formatINR(due)}</span>
              </div>
            </div>
          )}
        </>
      )}

      {paying && <FeePayment fee={paying} onChanged={reload} onClose={() => setPaying(null)} />}
      {receipt && <PaymentReceiptFor payment={receipt} onClose={() => setReceipt(null)} />}
    </>
  );
}
