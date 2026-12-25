import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Alert } from "@/components/Alert";
import { Field } from "@/components/Field";
import type { useClubChat } from "./useClubChat";

const MAX = 2000;

export function ClubChat({ chat, myId }: { chat: ReturnType<typeof useClubChat>; myId?: number }) {
  const { messages, connected, send } = chat;
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);

  useLayoutEffect(() => {
    const el = log.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const content = draft.trim();
    if (!content || !send(content)) return;
    atBottom.current = true;
    setDraft("");
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    submit();
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Messages are not saved. You see what is sent while this page is open.</p>
      {!connected && <Alert tone="warning">Chat is not connected. Trying again. If this stays, reload the page.</Alert>}
      <div
        ref={log}
        role="log"
        aria-label="Club chat"
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className="panel flex h-[42dvh] min-h-[16rem] flex-col gap-3 overflow-y-auto p-4"
      >
        {messages.length === 0 && <p className="m-auto text-center text-sm text-muted-foreground">Nothing has been said since you opened this page.</p>}
        {messages.map((m) => {
          if (m.isSystem) {
            return (
              <p key={m.key} className="break-words text-center text-sm text-muted-foreground">
                {m.content}
              </p>
            );
          }
          const mine = m.senderId === myId;
          return (
            <div key={m.key} className={`max-w-[85%] ${mine ? "self-end text-right" : "self-start"}`}>
              <p className="text-xs text-muted-foreground">
                <span className="font-semibold">{mine ? "You" : m.senderName}</span>{" "}
                <time dateTime={m.at.toISOString()}>{m.at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</time>
              </p>
              <p className={`inline-block whitespace-pre-wrap rounded-lg px-3 py-2 text-left [overflow-wrap:anywhere] ${mine ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                {m.content}
              </p>
            </div>
          );
        })}
      </div>
      <form onSubmit={submit} className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Field label="Message" hint={draft.length > MAX - 200 ? `${MAX - draft.length} characters left` : undefined}>
            <textarea className="input resize-none" rows={2} maxLength={MAX} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown} />
          </Field>
        </div>
        <button type="submit" className="btn btn-primary" disabled={!connected || !draft.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
