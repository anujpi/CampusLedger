import { useEffect, useRef, useState } from "react";
import type { Client } from "@stomp/stompjs";
import { createStompClient } from "@/lib/stomp";

export interface ChatMessage {
  key: number;
  senderName: string;
  senderId: number | null;
  content: string;
  isSystem: boolean;
  at: Date;
}

/** Live club chat. Lives in the page so switching tabs does not lose what arrived. */
export function useClubChat(clubId: number, enabled: boolean) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [connected, setConnected] = useState(false);
  const client = useRef<Client | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let key = 0;
    const stomp = createStompClient((c) => {
      c.subscribe(`/topic/club/${clubId}/chat`, (frame) => {
        const m = JSON.parse(frame.body);
        setMessages((prev) => [
          ...prev,
          { key: key++, senderName: m.senderName, senderId: m.senderId ?? null, content: m.content, isSystem: !!m.isSystem, at: new Date() },
        ]);
      });
      setConnected(true);
    });
    if (!stomp) return;
    const onClose = stomp.onWebSocketClose;
    stomp.onWebSocketClose = (e) => {
      onClose(e);
      setConnected(false);
    };
    client.current = stomp;
    return () => {
      client.current = null;
      setConnected(false);
      void stomp.deactivate();
    };
  }, [clubId, enabled]);

  /** False when there is no connection, so the caller keeps the draft. */
  const send = (content: string) => {
    if (!client.current?.connected) return false;
    client.current.publish({ destination: `/app/club/${clubId}/chat`, body: JSON.stringify({ content }) });
    return true;
  };

  return { messages, connected, send };
}
