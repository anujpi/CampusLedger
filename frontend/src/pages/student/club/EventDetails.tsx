import { LoadError } from "@/components/LoadError";
import { useLoad } from "@/hooks/useLoad";
import { Dialog } from "@/components/Dialog";
import { SkeletonRows } from "@/components/Skeletons";
import { formatDateTime, formatINR } from "@/lib/format";
import { isEnded, type ClubEvent } from "./shared";

interface Details {
  revenueCollected: number | null;
  paidRegistrations: number | null;
  pendingRegistrations: number | null;
}

interface Attendee {
  eventMemberId: number;
  userName: string;
  email: string | null;
  paymentDone: boolean | null;
  teamName: string | null;
  teamDetails: string | null;
}

export function EventDetails({ clubId, event, isLeader, onClose, onCancel, onEdit, onDelete }: {
  clubId: number;
  event: ClubEvent;
  isLeader: boolean;
  onClose: () => void;
  onCancel: () => void;
  onEdit: (hasRegistrations: boolean) => void;
  onDelete: () => void;
}) {
  const url = isLeader ? `/api/event/${clubId}/${event.id}` : null;
  const details = useLoad<Details>(url);
  const attendees = useLoad<Attendee[]>(url && `${url}/members`);
  const failed = details.error ? details : attendees;
  const registered = event.myEventMemberId != null;
  const canCancel = registered && !isEnded(event) && (!event.paid || !event.myPaymentDone);

  const facts: [string, string][] = [
    ["When", event.dueAt ? formatDateTime(event.dueAt) : "Date to be announced"],
    ["Where", event.venue || "Venue to be announced"],
    ["Price", event.paid ? formatINR(event.amount) : "Free"],
    ["Entry", event.solo === false ? `Teams of ${event.teamSize}` : "Individual"],
  ];
  if (registered) facts.push(["You", event.paid && !event.myPaymentDone ? "Registered, payment pending" : event.paid ? "Registered and paid" : "Registered"]);

  return (
    <Dialog open onClose={onClose} title={event.name} size="lg">
      {event.description && <p className="whitespace-pre-line break-words">{event.description}</p>}
      <dl className="text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-border py-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {canCancel && (
        <button type="button" className="btn btn-secondary self-start" onClick={onCancel}>
          Cancel registration
        </button>
      )}

      {isLeader && (
        <section aria-label="Registrations" className="flex flex-col gap-3">
          <h3>Registrations</h3>
          {failed.error && <LoadError message={failed.error} onRetry={failed.reload} />}
          {!details.data || !attendees.data ? (
            !failed.error && <SkeletonRows rows={2} />
          ) : (
            <>
              {attendees.data.length === 0 ? (
                <p className="text-sm text-muted-foreground">No one has registered yet.</p>
              ) : (
                <ul className="divide-y divide-border rounded-md border border-border text-sm">
                  {attendees.data.map((a) => (
                    <li key={a.eventMemberId} className="flex flex-wrap items-start justify-between gap-x-4 px-3 py-2">
                      <div className="min-w-0 break-words">
                        <p className="font-semibold">{a.userName}</p>
                        {a.email && <p className="text-muted-foreground">{a.email}</p>}
                        {a.teamName && <p>Team {a.teamName}</p>}
                        {a.teamDetails && <p className="whitespace-pre-line text-muted-foreground">{a.teamDetails}</p>}
                      </div>
                      {event.paid && (
                        <span className={a.paymentDone ? "font-semibold text-paid" : "font-semibold text-pending"}>
                          {a.paymentDone ? "Paid" : "Payment pending"}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {event.paid && (
                <p className="ledger-total flex items-baseline justify-between gap-4 py-2">
                  <span>
                    Collected, {details.data.paidRegistrations ?? 0} paid and {details.data.pendingRegistrations ?? 0} pending
                  </span>
                  <span className="font-display text-xl">{formatINR(details.data.revenueCollected ?? 0)}</span>
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {!isEnded(event) && (
                  <button type="button" className="btn btn-secondary" onClick={() => onEdit(!!attendees.data?.length)}>
                    Edit event
                  </button>
                )}
                {attendees.data.length === 0 ? (
                  <button type="button" className="btn btn-danger" onClick={onDelete}>
                    Delete event
                  </button>
                ) : (
                  <p className="self-center text-sm text-muted-foreground">An event with registrations cannot be deleted.</p>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </Dialog>
  );
}
