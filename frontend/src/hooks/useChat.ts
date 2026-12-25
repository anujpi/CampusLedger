import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { createStompClient } from "@/lib/stomp";

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export interface Ticket {
  id: number;
  subject: string;
  status: TicketStatus;
  studentName: string;
  adminName: string | null;
  lastMessageAt: string | null;
  createdAt: string;
}

export const isFinished = (t: { status: TicketStatus }) => t.status === "RESOLVED" || t.status === "CLOSED";

export const lastActivity = (t: Ticket) => t.lastMessageAt ?? t.createdAt;

/** Unfinished first, then the most recent activity. */
export const byQueueOrder = (a: Ticket, b: Ticket) =>
  Number(isFinished(a)) - Number(isFinished(b)) || lastActivity(b).localeCompare(lastActivity(a));

export function useTicketList(path: string) {
  const [tickets, setTickets] = useState<Ticket[]>();
  const [error, setError] = useState("");
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const call = ++latest.current;
    try {
      const data = await api<Ticket[]>(path);
      if (call !== latest.current) return;
      setTickets([...data].sort(byQueueOrder));
      setError("");
    } catch (e) {
      if (call === latest.current) setError(errorMessage(e, "Could not load tickets."));
    }
  }, [path]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { tickets, error, refresh };
}

/**
 * Calls `onChange` when tickets may have changed. A reply on /user/queue/messages passes its ticket id
 * (`chatBoxId`). The id is undefined when unknown: an older server, a (re)connect, since replies sent
 * while offline are not replayed, or the window regaining focus, since taking, closing and resolving
 * are not pushed.
 */
export function useChat(onChange: (chatBoxId?: number) => void) {
  const latest = useRef(onChange);
  latest.current = onChange;

  useEffect(() => {
    const notify = () => latest.current();
    // Spring scopes /user/queue/messages to this user
    const client = createStompClient((c) => {
      c.subscribe("/user/queue/messages", (frame) => latest.current(JSON.parse(frame.body).chatBoxId));
      notify();
    });
    window.addEventListener("focus", notify);
    return () => {
      window.removeEventListener("focus", notify);
      client?.deactivate();
    };
  }, []);
}
