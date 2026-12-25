import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { LoadError } from "@/components/LoadError";
import { Alert } from "@/components/Alert";
import { ChatView } from "@/components/ChatView";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { SkeletonRows } from "@/components/Skeletons";
import { StatusBadge } from "@/components/StatusBadge";
import { isFinished, lastActivity, useChat, useTicketList, type Ticket } from "@/hooks/useChat";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";

export default function AdminTickets() {
  const [params, setParams] = useSearchParams();
  const waiting = useTicketList("/api/admin/chatbox/open");
  const mine = useTicketList("/api/admin/chatbox/mine");
  const [version, setVersion] = useState(0);
  const [taking, setTaking] = useState<number | null>(null);
  const [takeError, setTakeError] = useState("");
  const running = useRef(false);

  const queue = params.get("queue") === "mine" ? "mine" : "waiting";
  const openId = params.has("ticket") ? Number(params.get("ticket")) : null;
  const list = queue === "mine" ? mine : waiting;
  const myTicket = mine.tickets?.find((t) => t.id === openId);
  const ticket = myTicket ?? waiting.tickets?.find((t) => t.id === openId);
  const loaded = !!waiting.tickets && !!mine.tickets;
  const loadError = waiting.error || mine.error;

  // "Back to tickets" on a phone: land on the row that was open
  const opened = useRef<number | null>(null);
  useEffect(() => {
    if (openId === null && opened.current !== null) document.getElementById(`ticket-${opened.current}`)?.focus();
    opened.current = openId;
  }, [openId]);

  const refresh = async () => {
    await Promise.all([waiting.refresh(), mine.refresh()]);
  };

  useChat((chatBoxId) => {
    refresh();
    // a reply on another ticket only moves its row
    if (chatBoxId === undefined || chatBoxId === openId) setVersion((v) => v + 1);
  });

  const take = async (id: number) => {
    if (running.current) return;
    running.current = true;
    setTaking(id);
    setTakeError("");
    try {
      await api(`/api/admin/chatbox/${id}/take`, { method: "PATCH" });
      await refresh();
      toast.success("Ticket taken");
      setParams({ queue: "mine", ticket: String(id) });
    } catch (e) {
      const beaten = e instanceof ApiError && e.status === 409;
      setTakeError(beaten ? "Another admin took that ticket first. The queue is up to date now." : errorMessage(e, "The ticket was not taken. Try again."));
      await refresh();
      if (beaten) setParams({});
    } finally {
      running.current = false;
      setTaking(null);
    }
  };

  const takeButton = (t: Ticket, primary?: boolean) => (
    <button
      type="button"
      className={`btn btn-sm ${primary ? "btn-primary" : "btn-secondary"}`}
      onClick={() => take(t.id)}
      disabled={taking !== null}
      aria-label={`Take ticket: ${t.subject}`}
    >
      Take ticket
    </button>
  );

  return (
    <div className="space-y-4">
      {/* on a phone the open thread is the page */}
      <div className={openId !== null ? "max-lg:sr-only" : undefined}>
        <PageHeader title="Tickets" description="Take a waiting ticket, reply, and resolve it when the student has what they need." />
      </div>

      {takeError && <Alert tone="error">{takeError}</Alert>}
      {loadError && (
        <LoadError message={loadError} onRetry={refresh} />
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className={`space-y-3 ${openId !== null ? "max-lg:hidden" : ""}`}>
          <nav aria-label="Queues" className="flex flex-wrap gap-2">
            {[
              { id: "waiting", label: "Waiting", tickets: waiting.tickets },
              { id: "mine", label: "Mine", tickets: mine.tickets },
            ].map((q) => (
              <Link
                key={q.id}
                to={`?queue=${q.id}${openId !== null ? `&ticket=${openId}` : ""}`}
                aria-current={queue === q.id ? "page" : undefined}
                className={`btn btn-sm ${queue === q.id ? "btn-primary hover:opacity-90" : "btn-secondary hover:bg-muted"}`}
              >
                {q.label}
                {q.tickets && ` (${q.tickets.filter((t) => !isFinished(t)).length})`}
              </Link>
            ))}
          </nav>

          {!list.tickets && !list.error && <SkeletonRows rows={4} />}
          {list.tickets?.length === 0 && (
            <div className="panel">
              <EmptyState
                title={queue === "mine" ? "You have no tickets" : "Nothing is waiting"}
                description={queue === "mine" ? "Tickets you take will appear here." : "New tickets from students will appear here."}
              />
            </div>
          )}
          {!!list.tickets?.length && (
            <ul className="panel divide-y divide-border">
              {list.tickets.map((t) => (
                <li key={t.id} className={`flex flex-wrap items-center gap-x-3 px-4 py-3 ${t.id === openId ? "bg-muted" : ""}`}>
                  <Link
                    id={`ticket-${t.id}`}
                    to={`?queue=${queue}&ticket=${t.id}`}
                    aria-current={t.id === openId ? "true" : undefined}
                    className="min-h-[44px] min-w-0 flex-1 basis-40 hover:underline"
                  >
                    <span className="block font-semibold [overflow-wrap:anywhere]">{t.subject}</span>
                    <span className="block text-sm text-muted-foreground [overflow-wrap:anywhere]">{t.studentName}</span>
                    <span className="block text-xs tabular-nums text-muted-foreground">
                      {queue === "mine" ? "Last message" : "Opened"} {formatDate(queue === "mine" ? lastActivity(t) : t.createdAt)}
                    </span>
                  </Link>
                  {queue === "mine" ? <StatusBadge status={t.status} /> : takeButton(t)}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={`flex min-w-0 flex-col gap-3 ${openId === null ? "max-lg:hidden" : ""}`}>
          {openId === null ? (
            <p className="panel p-4 text-muted-foreground">Choose a ticket to read its messages.</p>
          ) : (
            <>
              <Link to={`?queue=${queue}`} className="inline-flex min-h-[44px] items-center font-semibold text-info underline lg:hidden">
                Back to tickets
              </Link>
              {ticket ? (
                <ChatView
                  key={ticket.id}
                  ticket={ticket}
                  version={version}
                  onChanged={refresh}
                  isAdmin
                  mine={!!myTicket}
                  takeAction={
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm text-muted-foreground">Take this ticket to reply.</p>
                      {takeButton(ticket, true)}
                    </div>
                  }
                />
              ) : loaded ? (
                <p className="panel p-4 text-muted-foreground">This ticket is not in your queues. Another admin may be handling it.</p>
              ) : (
                !loadError && <SkeletonRows rows={4} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
