import { useState } from "react";
import { Link } from "react-router-dom";
import { LoadError } from "@/components/LoadError";
import { useLoad } from "@/hooks/useLoad";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { SkeletonRows } from "@/components/Skeletons";
import { formatDateTime, formatINR } from "@/lib/format";
import { EventPayment, type Due } from "./club/EventPayment";
import { byDate, isEnded } from "./club/shared";

/** Matches the backend MyEventResponse. */
export interface MyEvent {
  eventMemberId: number;
  eventId: number;
  eventName: string;
  clubName: string;
  clubId: number;
  dueAt: string | null;
  venue: string | null;
  paymentRequired: boolean;
  paymentDone: boolean;
  amount: number | null;
}

const unpaid = (e: MyEvent) => e.paymentRequired && !e.paymentDone;

export default function StudentEvents() {
  const { data, error, reload } = useLoad<MyEvent[]>("/api/event/my");
  const [due, setDue] = useState<Due | null>(null);

  const row = (e: MyEvent) => (
    <li key={e.eventMemberId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <h3 className="break-words text-lg">{e.eventName}</h3>
        <p className="text-sm text-muted-foreground">{e.dueAt ? formatDateTime(e.dueAt) : "Date to be announced"}</p>
        {e.venue && <p className="break-words text-sm text-muted-foreground">{e.venue}</p>}
        <Link to={`/student/clubs/${e.clubId}`} className="inline-flex min-h-[44px] items-center break-words text-sm font-semibold text-info underline underline-offset-4">
          {e.clubName}
        </Link>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${unpaid(e) ? "bg-pending-bg text-pending" : "bg-paid-bg text-paid"}`}
        >
          {unpaid(e) ? (isEnded(e) ? "Not paid" : "Payment pending") : e.paymentRequired ? "Paid" : "Registered"}
        </span>
        {unpaid(e) && !isEnded(e) && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setDue({ eventMemberId: e.eventMemberId, title: e.eventName, amount: e.amount ?? 0 })}>
            Pay {formatINR(e.amount)}
            <span className="sr-only"> for {e.eventName}</span>
          </button>
        )}
      </div>
    </li>
  );

  const { upcoming, past } = byDate(data ?? []);

  return (
    <>
      <PageHeader title="Events" description="Events you have registered for." />
      {error && (
        <div className="mb-4">
          <LoadError message={error} onRetry={reload} />
        </div>
      )}
      {!data ? (
        !error && <SkeletonRows rows={3} />
      ) : data.length === 0 ? (
        <div className="panel">
          <EmptyState
            title="No registrations yet"
            description="Events you register for appear here. Open a club to see what is coming up."
            action={<Link to="/student/clubs" className="btn btn-primary">Browse clubs</Link>}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {upcoming.length > 0 && (
            <section>
              <h2 className="mb-2 text-xl">Upcoming</h2>
              <ul className="panel divide-y divide-border">{upcoming.map(row)}</ul>
            </section>
          )}
          {past.length > 0 && (
            <section>
              <h2 className="mb-2 text-xl">Past</h2>
              <ul className="panel divide-y divide-border">{past.map(row)}</ul>
            </section>
          )}
        </div>
      )}
      {due && <EventPayment due={due} onPaid={reload} onClose={() => setDue(null)} />}
    </>
  );
}
