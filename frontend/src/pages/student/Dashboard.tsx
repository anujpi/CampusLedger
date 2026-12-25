import { useState } from "react";
import { Link } from "react-router-dom";
import { LoadError } from "@/components/LoadError";
import { useLoad } from "@/hooks/useLoad";
import { useTitle } from "@/hooks/useTitle";
import { Bahi } from "@/components/Bahi";
import { SkeletonRows } from "@/components/Skeletons";
import { useNotificationContext } from "@/context/NotificationContext";
import { useAuth } from "@/lib/auth";
import { formatDateTime, formatINR } from "@/lib/format";
import { EventPayment, type Due } from "./club/EventPayment";
import { isEnded } from "./club/shared";
import type { MyEvent } from "./Events";
import { DueDate, FeePayment, type Fee } from "./MyFees";
import { PaymentTable, type Payment } from "./PaymentHistory";

export default function StudentDashboard() {
  const { user } = useAuth();
  const { latestNotification } = useNotificationContext();
  const fees = useLoad<Fee[]>("/api/student/fees", latestNotification?.id);
  const events = useLoad<MyEvent[]>("/api/event/my");
  const history = useLoad<Payment[]>("/api/student/payment-history");
  const [paying, setPaying] = useState<Fee | null>(null);
  const [eventDue, setEventDue] = useState<Due | null>(null);
  useTitle("Home");

  const pending = (fees.data ?? [])
    .filter((f) => f.feeStatus === "PENDING")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const unpaidEvents = (events.data ?? []).filter((e) => e.paymentRequired && !e.paymentDone && !!e.amount && !isEnded(e));
  const total = Math.round([...pending, ...unpaidEvents].reduce((acc, d) => acc + (d.amount ?? 0) * 100, 0)) / 100;
  const count = pending.length + unpaidEvents.length;
  // a total or "nothing to pay" is only true when both lists loaded
  const complete = !!fees.data && !!events.data && !fees.error && !events.error;
  const loading = (!fees.data && !fees.error) || (!events.data && !events.error);
  const overdue = pending.some((f) => f.dueDate < new Date().toLocaleDateString("en-CA"));

  return (
    <>
      <header className="mb-4 flex min-h-[64px] items-center gap-3">
        {complete && !overdue && <Bahi interactive size={64} pose={count ? "idle" : "happy"} />}
        <h1 className="min-w-0 break-words text-2xl md:text-3xl">Hello, {user?.fullName.split(" ")[0] ?? "there"}</h1>
      </header>

      {(fees.error || events.error) && (
        <div className="mb-4 space-y-2">
          {fees.error && <LoadError message={fees.error} onRetry={fees.reload} />}
          {events.error && <LoadError message={events.error} onRetry={events.reload} />}
        </div>
      )}
      {loading ? (
        <SkeletonRows rows={3} />
      ) : (
        (complete || count > 0) && (
          <section aria-label="Payments due" className="panel">
            {complete && (
              <h2 className="ledger-total mx-4 mt-3 flex flex-wrap items-baseline justify-between gap-x-4 py-3">
                <span className="text-lg">Total due</span>
                <span className="text-4xl tabular-nums">{formatINR(total)}</span>
              </h2>
            )}
            {count === 0 ? (
              <p className="px-4 py-5 text-muted-foreground">
                Nothing to pay. New fees show up here when the office raises them.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {pending.map((fee) => (
                  <li key={fee.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="break-words font-semibold">{fee.feeRequest.title}</p>
                      <p className="text-sm text-muted-foreground">
                        Semester {fee.feeRequest.semester}. <DueDate fee={fee} prefix="Due " />
                      </p>
                    </div>
                    <button type="button" className="btn btn-primary w-full sm:w-auto sm:min-w-[9rem]" onClick={() => setPaying(fee)}>
                      Pay {formatINR(fee.amount)}
                    </button>
                  </li>
                ))}
                {unpaidEvents.map((e) => (
                  <li key={`event-${e.eventMemberId}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="break-words font-semibold">{e.eventName}</p>
                      <p className="break-words text-sm text-muted-foreground">
                        {e.clubName} event. {e.dueAt ? formatDateTime(e.dueAt) : "Date to be announced"}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary w-full sm:w-auto sm:min-w-[9rem]"
                      onClick={() => setEventDue({ eventMemberId: e.eventMemberId, title: e.eventName, amount: e.amount ?? 0 })}
                    >
                      Pay {formatINR(e.amount)}
                      <span className="sr-only"> for {e.eventName}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      )}

      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl">Recent payments</h2>
          <Link to="/student/payments" className="inline-flex min-h-[44px] items-center font-semibold text-info underline">
            All payments
          </Link>
        </div>
        {history.error && <LoadError message={history.error} onRetry={history.reload} />}
        {!history.data ? (
          !history.error && <SkeletonRows rows={2} />
        ) : history.data.length === 0 ? (
          <p className="panel px-4 py-5 text-muted-foreground">No payments yet. Receipts appear here after you pay.</p>
        ) : (
          <PaymentTable payments={history.data} limit={3} />
        )}
      </section>

      <p className="mt-8 text-sm text-muted-foreground">
        Something else wrong?{" "}
        <Link to="/student/tickets?new=1" className="inline-flex min-h-[44px] items-center font-semibold text-info underline">
          New ticket
        </Link>
      </p>

      {eventDue && (
        <EventPayment
          due={eventDue}
          onClose={() => setEventDue(null)}
          onPaid={() => {
            events.reload();
            history.reload();
          }}
        />
      )}
      {paying && (
        <FeePayment
          fee={paying}
          onClose={() => setPaying(null)}
          onChanged={() => {
            fees.reload();
            history.reload();
          }}
        />
      )}
    </>
  );
}
