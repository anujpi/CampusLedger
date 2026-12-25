import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { LoadError } from "@/components/LoadError";
import { Alert } from "@/components/Alert";
import { ChatView } from "@/components/ChatView";
import { Dialog } from "@/components/Dialog";
import { EmptyState } from "@/components/EmptyState";
import { Field } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { SkeletonRows } from "@/components/Skeletons";
import { StatusBadge } from "@/components/StatusBadge";
import { isFinished, lastActivity, useChat, useTicketList, type Ticket } from "@/hooks/useChat";
import { useTitle } from "@/hooks/useTitle";
import { api, errorMessage, fieldErrorsOf } from "@/lib/api";
import { formatDate } from "@/lib/format";

const filters = [
  { id: "all", label: "All", match: () => true },
  { id: "open", label: "Open", match: (t: Ticket) => !isFinished(t) },
  { id: "finished", label: "Finished", match: isFinished },
];

function NewTicket({ onClose, onCreated }: { onClose: () => void; onCreated: (id: number) => Promise<void> }) {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const running = useRef(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    setFields({});
    try {
      const ticket = await api<Ticket>("/api/student/chatbox", { method: "POST", body: { subject, firstMessage: message } });
      toast.success("Ticket opened");
      await onCreated(ticket.id);
    } catch (err) {
      const invalid = fieldErrorsOf(err);
      setFields(invalid);
      if (!invalid.subject && !invalid.firstMessage) setError(errorMessage(err, "The ticket was not opened. Try again."));
      running.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={() => !running.current && onClose()} title="New ticket" description="The office will take it and reply here.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Subject" error={fields.subject}>
          <input className="input" required maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <Field label="Message" hint="What happened, and what you need." error={fields.firstMessage}>
          <textarea className="input" required rows={5} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>Open ticket</button>
        </div>
      </form>
    </Dialog>
  );
}

function TicketRows({ tickets, focusId }: { tickets: Ticket[]; focusId: number | null }) {
  const focus = useRef<HTMLAnchorElement>(null);
  // coming back from a thread, land on the row that was open
  useEffect(() => focus.current?.focus(), []);

  return (
    <ul className="panel divide-y divide-border">
      {tickets.map((t) => (
        <li key={t.id}>
          <Link
            ref={t.id === focusId ? focus : undefined}
            to={`?ticket=${t.id}`}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted"
          >
            <span className="min-w-0 flex-1 basis-48 font-semibold [overflow-wrap:anywhere]">{t.subject}</span>
            <StatusBadge status={t.status} />
            <span className="text-sm tabular-nums text-muted-foreground sm:w-48 sm:text-right">
              Last message {formatDate(lastActivity(t))}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function MyTickets() {
  const [params, setParams] = useSearchParams();
  const { tickets, error, refresh } = useTicketList("/api/student/chatbox");
  const [version, setVersion] = useState(0);
  const [filter, setFilter] = useState("all");
  const opened = useRef<number | null>(null);
  const openId = params.has("ticket") ? Number(params.get("ticket")) : null;
  if (openId !== null) opened.current = openId;
  // the thread view has no PageHeader to set it
  useTitle(openId === null ? "Tickets" : "Ticket");

  useChat((chatBoxId) => {
    refresh();
    // a reply on another ticket only moves its row
    if (chatBoxId === undefined || chatBoxId === openId) setVersion((v) => v + 1);
  });

  const loadFailed = error && (
    <LoadError message={error} onRetry={refresh} />
  );

  if (openId !== null) {
    const ticket = tickets?.find((t) => t.id === openId);
    return (
      <div className="max-w-3xl space-y-4">
        <Link to="/student/tickets" className="inline-flex min-h-[44px] items-center font-semibold text-info underline">
          Back to tickets
        </Link>
        {loadFailed}
        {ticket ? (
          <ChatView key={ticket.id} ticket={ticket} version={version} onChanged={refresh} headingLevel="h1" />
        ) : tickets ? (
          <p className="panel px-4 py-5 text-muted-foreground">Ticket not found. This ticket is not one of yours. Go back to see your tickets.</p>
        ) : (
          !error && <SkeletonRows rows={4} />
        )}
      </div>
    );
  }

  const newTicket = () => setParams({ new: "1" });
  const shown = tickets?.filter(filters.find((f) => f.id === filter)!.match);

  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader
        title="Tickets"
        description="Ask the office for help and follow the replies."
        actions={<button type="button" className="btn btn-primary" onClick={newTicket}>New ticket</button>}
      />
      {loadFailed}
      {!tickets && !error && <SkeletonRows rows={4} />}
      {tickets?.length === 0 && (
        <div className="panel">
          <EmptyState title="No tickets yet" description="Questions you send to the office, and the replies, will appear here." />
        </div>
      )}
      {!!tickets?.length && (
        <>
          <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                className={`btn btn-sm ${filter === f.id ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setFilter(f.id)}
              >
                {f.label} ({tickets.filter(f.match).length})
              </button>
            ))}
          </div>
          {shown!.length ? (
            <TicketRows tickets={shown!} focusId={opened.current} />
          ) : (
            <p className="panel p-4 text-muted-foreground">
              {filter === "open" ? "Nothing is open. Use New ticket if you need help." : "Closed and resolved tickets will appear here."}
            </p>
          )}
        </>
      )}
      {params.has("new") && (
        <NewTicket
          onClose={() => setParams({}, { replace: true })}
          onCreated={async (id) => {
            await refresh();
            setParams({ ticket: String(id) }, { replace: true });
          }}
        />
      )}
    </div>
  );
}
