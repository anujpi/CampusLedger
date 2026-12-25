import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { LoadError } from "@/components/LoadError";
import { useLoad } from "@/hooks/useLoad";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonRows } from "@/components/Skeletons";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
import { EventDetails } from "./EventDetails";
import { EventForm } from "./EventForm";
import { EventPayment, type Due } from "./EventPayment";
import { TeamForm } from "./TeamForm";
import { byDate, isEnded, type ClubEvent } from "./shared";

type Open =
  | { kind: "details" | "team" | "cancel" | "delete"; id: number }
  | { kind: "edit"; id: number; priceLocked: boolean }
  | { kind: "create" }
  | { kind: "pay"; due: Due };

export function ClubEvents({ clubId, isLeader }: { clubId: number; isLeader: boolean }) {
  const { data: events, error, reload } = useLoad<ClubEvent[]>(`/api/event/club/${clubId}`);
  const [open, setOpen] = useState<Open | null>(null);
  const [registering, setRegistering] = useState<number | null>(null);
  const busy = useRef(false);
  const top = useRef<HTMLDivElement>(null);
  const close = () => setOpen(null);
  const current = open && "id" in open ? events?.find((e) => e.id === open.id) : undefined;

  // a dialog's opener can vanish with the change it made; do not drop focus on the page
  const acted = useRef(false);
  useEffect(() => {
    if (open) acted.current = true;
    else if (acted.current && document.activeElement === document.body) top.current?.focus({ preventScroll: true });
  }, [open, events]);

  const register = async (event: ClubEvent, team?: { teamName: string; teamDetails: string }) => {
    const res = await api<{ paymentRequired: boolean; eventMemberId: number; amount: number }>(`/api/event/accept/${clubId}`, {
      method: "POST",
      body: { eventId: event.id, ...team },
    });
    await reload();
    if (res.paymentRequired) {
      setOpen({ kind: "pay", due: { eventMemberId: res.eventMemberId, title: event.name, amount: res.amount } });
    } else {
      toast.success(`Registered for ${event.name}`);
      close();
    }
  };

  const registerSolo = async (event: ClubEvent) => {
    if (busy.current) return;
    busy.current = true;
    // the Register button goes away on success
    acted.current = true;
    setRegistering(event.id);
    try {
      await register(event);
    } catch (e) {
      toast.error(errorMessage(e));
      await reload();
    }
    busy.current = false;
    setRegistering(null);
  };

  if (error && !events) return <LoadError message={error} onRetry={reload} />;
  if (!events) return <SkeletonRows rows={3} />;

  const { upcoming, past } = byDate(events);

  const row = (event: ClubEvent) => {
    const ended = isEnded(event);
    const registered = event.myEventMemberId != null;
    const pending = registered && event.paid && !event.myPaymentDone;
    return (
      <li key={event.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <div className="min-w-0 flex-1 basis-56">
          <h3 className="break-words text-lg">
            <button type="button" className="min-h-[44px] text-left underline-offset-4 hover:underline" onClick={() => setOpen({ kind: "details", id: event.id })}>
              {event.name}
            </button>
          </h3>
          <p className="text-sm text-muted-foreground">{event.dueAt ? formatDateTime(event.dueAt) : "Date to be announced"}</p>
          {event.venue && <p className="break-words text-sm text-muted-foreground">{event.venue}</p>}
          {isLeader && event.paid && event.totalRevenue != null && (
            <p className="text-sm text-muted-foreground">Collected {formatINR(event.totalRevenue)}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="font-display text-lg font-semibold tabular-nums">{event.paid ? formatINR(event.amount) : "Free"}</span>
          {pending && (
            <span className="rounded-full bg-pending-bg px-2.5 py-0.5 text-xs font-semibold text-pending">Payment pending</span>
          )}
          {registered && !pending && (
            <span className="rounded-full bg-paid-bg px-2.5 py-0.5 text-xs font-semibold text-paid">{event.paid ? "Paid" : "Registered"}</span>
          )}
          {ended && <span className="text-sm text-muted-foreground">Ended</span>}
          {!ended && pending && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setOpen({ kind: "pay", due: { eventMemberId: event.myEventMemberId!, title: event.name, amount: event.amount } })}
            >
              Pay {formatINR(event.amount)}
              <span className="sr-only"> for {event.name}</span>
            </button>
          )}
          {!ended && !registered && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              aria-disabled={registering === event.id}
              onClick={() => (event.solo === false ? setOpen({ kind: "team", id: event.id }) : registerSolo(event))}
            >
              {registering === event.id ? "Registering…" : "Register"}
              <span className="sr-only"> for {event.name}</span>
            </button>
          )}
        </div>
      </li>
    );
  };

  return (
    <div ref={top} tabIndex={-1} className="flex flex-col gap-4 focus:outline-none">
      {error && <LoadError message={error} onRetry={reload} />}
      {isLeader && (
        <button type="button" className="btn btn-primary self-start" onClick={() => setOpen({ kind: "create" })}>
          Create event
        </button>
      )}
      {events.length === 0 && (
        <div className="panel">
          <EmptyState
            title="No events yet"
            description={isLeader ? "Events you create appear here for students to register." : "Events appear here when the club's leaders publish them."}
          />
        </div>
      )}
      {upcoming.length > 0 && <ul aria-label="Upcoming events" className="panel divide-y divide-border">{upcoming.map(row)}</ul>}
      {past.length > 0 && (
        <section>
          <h2 className="mb-2 mt-2 text-xl">Past events</h2>
          <ul className="panel divide-y divide-border">{past.map(row)}</ul>
        </section>
      )}

      {open?.kind === "create" && <EventForm clubId={clubId} onSaved={reload} onClose={close} />}
      {open?.kind === "pay" && <EventPayment due={open.due} onPaid={reload} onClose={close} />}
      {current && open?.kind === "details" && (
        <EventDetails
          clubId={clubId}
          event={current}
          isLeader={isLeader}
          onClose={close}
          onCancel={() => setOpen({ kind: "cancel", id: current.id })}
          onEdit={(priceLocked) => setOpen({ kind: "edit", id: current.id, priceLocked })}
          onDelete={() => setOpen({ kind: "delete", id: current.id })}
        />
      )}
      {current && open?.kind === "edit" && (
        <EventForm clubId={clubId} event={current} priceLocked={open.priceLocked} onSaved={reload} onClose={close} />
      )}
      {current && open?.kind === "team" && <TeamForm event={current} onSubmit={(team) => register(current, team)} onClose={close} />}
      {current && open?.kind === "cancel" && (
        <ConfirmDialog
          open
          danger
          onClose={close}
          title="Cancel your registration?"
          description={`You will be taken off the list for ${current.name}.`}
          confirmLabel="Cancel registration"
          onConfirm={async () => {
            await api(`/api/event/registration?eventId=${current.id}&clubId=${clubId}`, { method: "DELETE" });
            await reload();
            toast.success("Registration cancelled");
          }}
        />
      )}
      {current && open?.kind === "delete" && (
        <ConfirmDialog
          open
          danger
          onClose={close}
          title="Delete this event?"
          description={`${current.name} will be removed for everyone. This cannot be undone.`}
          confirmLabel="Delete event"
          onConfirm={async () => {
            await api(`/api/event/request?eventId=${current.id}&clubId=${clubId}`, { method: "DELETE" });
            await reload();
            toast.success("Event deleted");
          }}
        />
      )}
    </div>
  );
}
