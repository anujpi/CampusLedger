import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { LoadError } from "@/components/LoadError";
import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SkeletonRows } from "@/components/Skeletons";
import { StatusBadge } from "@/components/StatusBadge";
import { isFinished, type Ticket } from "@/hooks/useChat";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";

interface Message {
  id: number;
  sender: string;
  senderRole: string;
  context: string;
  sendAT: string;
}

interface ChatViewProps {
  ticket: Ticket;
  /** Bump to reload the thread. */
  version: number;
  /** The ticket changed on the server (sent, closed, refused): reload the lists. */
  onChanged: () => Promise<void>;
  isAdmin?: boolean;
  /** Admin only: the ticket is in this admin's queue. */
  mine?: boolean;
  /** Admin only: shown in place of the composer while nobody has taken the ticket. */
  takeAction?: ReactNode;
  headingLevel?: "h1" | "h2";
}

// the thread only ever grows, so merging by id makes late and repeated responses harmless
function merge(current: Message[], incoming: Message[]) {
  const byId = new Map([...current, ...incoming].map((m) => [m.id, m]));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

const time = (value: string) => new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

/** One ticket's thread. Give it `key={ticket.id}` so no state crosses tickets. */
export function ChatView({ ticket, version, onChanged, isAdmin, mine, takeAction, headingLevel: Heading = "h2" }: ChatViewProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>();
  const [loadError, setLoadError] = useState("");
  const [sendError, setSendError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const sendingRef = useRef(false);
  const atBottom = useRef(true);
  const acted = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const finishedNote = useRef<HTMLParagraphElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const finished = isFinished(ticket);
  const canWrite = !finished && (!isAdmin || mine);

  const load = useCallback(async () => {
    try {
      const data = await api<Message[]>(`/api/chatbox/${ticket.id}/thread`);
      setMessages((current) => merge(current ?? [], data));
      setLoadError("");
    } catch (e) {
      setLoadError(errorMessage(e, "Could not load the messages."));
    }
  }, [ticket.id]);

  useEffect(() => {
    load();
  }, [load, version]);

  useEffect(() => heading.current?.focus(), []);

  // the button that finished the ticket is gone, so give focus a home
  useEffect(() => {
    if (finished && !confirming && acted.current) finishedNote.current?.focus();
  }, [finished, confirming]);

  // follow new messages only if the reader has not scrolled up
  useLayoutEffect(() => {
    if (atBottom.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages]);

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (sendingRef.current || !draft.trim()) return;
    sendingRef.current = true;
    setSending(true);
    setSendError("");
    try {
      const sent = await api<Message>(`/api/chatbox/${ticket.id}/message`, { method: "POST", body: { context: draft } });
      atBottom.current = true;
      setMessages((current) => merge(current ?? [], [sent]));
      setDraft("");
    } catch (err) {
      setSendError(errorMessage(err, "The message was not sent. Try again."));
    } finally {
      sendingRef.current = false;
      setSending(false);
      composer.current?.focus();
      onChanged();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    send();
  };

  const finish = async () => {
    const path = isAdmin ? `/api/admin/chatbox/${ticket.id}/resolve` : `/api/student/chatbox/${ticket.id}/close`;
    try {
      await api(path, { method: "POST" });
      acted.current = true;
      toast.success(isAdmin ? "Ticket resolved" : "Ticket closed");
    } finally {
      await onChanged();
    }
  };

  let lastDay = "";

  return (
    <section className="panel flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4">
        <div className="min-w-0 flex-1 basis-48">
          <Heading ref={heading} tabIndex={-1} className="break-words text-xl [overflow-wrap:anywhere] focus:outline-none">
            {ticket.subject}
          </Heading>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <StatusBadge status={ticket.status} />
            {isAdmin ? <span>From {ticket.studentName}</span> : <span>{ticket.adminName ? `With ${ticket.adminName}` : "Waiting for the office"}</span>}
          </p>
        </div>
        {!finished && (!isAdmin || mine) && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirming(true)}>
            {isAdmin ? "Resolve ticket" : "Close ticket"}
          </button>
        )}
      </div>

      <div
        ref={log}
        role="log"
        aria-label="Messages"
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className="max-h-[55dvh] min-h-[10rem] space-y-3 overflow-y-auto p-4"
      >
        {!messages && !loadError && <SkeletonRows rows={3} />}
        {messages?.length === 0 && <p className="text-sm text-muted-foreground">No messages yet.</p>}
        {messages?.map((m) => {
          const own = m.senderRole === user?.role;
          const day = formatDate(m.sendAT);
          const newDay = day !== lastDay;
          lastDay = day;
          return (
            <div key={m.id}>
              {newDay && <p className="mb-3 border-b border-border pb-1 text-center text-xs font-semibold text-muted-foreground">{day}</p>}
              <div className={`flex flex-col ${own ? "items-end" : "items-start"}`}>
                <p className="flex max-w-full flex-wrap gap-x-2 text-xs text-muted-foreground">
                  <span className="min-w-0 break-words font-semibold">{m.sender}</span>
                  <time dateTime={m.sendAT}>{time(m.sendAT)}</time>
                </p>
                <p
                  className={`mt-1 max-w-[min(65ch,85%)] whitespace-pre-wrap rounded-lg border px-3 py-2 [overflow-wrap:anywhere] ${
                    own ? "border-transparent bg-muted" : "border-border bg-card"
                  }`}
                >
                  {m.context}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-3 border-t border-border p-4">
        {loadError && (
          <LoadError message={loadError} onRetry={load} />
        )}
        {sendError && <Alert tone="error">{sendError}</Alert>}
        {finished && (
          <p ref={finishedNote} tabIndex={-1} className="text-sm text-muted-foreground focus:outline-none">
            This ticket is {ticket.status.toLowerCase()}.{" "}
            {isAdmin ? (
              "The student can open a new one from Tickets if they need more help."
            ) : (
              <>
                For anything else,{" "}
                <Link to="/student/tickets?new=1" className="font-semibold text-info underline">open a new ticket</Link>.
              </>
            )}
          </p>
        )}
        {!finished && isAdmin && !mine && takeAction}
        {canWrite && (
          <form onSubmit={send} className="flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1 basis-56">
              <span className="mb-1 block text-sm font-semibold">Your message</span>
              <textarea
                ref={composer}
                className="input block resize-y"
                rows={2}
                maxLength={2000}
                value={draft}
                readOnly={sending}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
                aria-describedby="composer-hint"
              />
            </label>
            <button type="submit" className="btn btn-primary" disabled={sending || !draft.trim()}>
              {sending ? "Sending" : "Send"}
            </button>
            <p id="composer-hint" className="w-full text-xs text-muted-foreground">
              Enter sends. Shift and Enter makes a new line.
            </p>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={isAdmin ? "Resolve this ticket?" : "Close this ticket?"}
        description={isAdmin ? "Neither you nor the student can send more messages on it." : "You will not be able to send more messages on it."}
        confirmLabel={isAdmin ? "Resolve ticket" : "Close ticket"}
        onConfirm={finish}
      />
    </section>
  );
}
