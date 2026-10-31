import { useEffect, useRef } from "react";
import type { Client } from "@stomp/stompjs";
import { createStompClient } from "@/lib/stomp";

interface MessageDTO {
  id: string;
  sender: string;
  senderRole: string;
  context: string;
  sentAt?: string;
  sendAT?: string;
  createdAt?: string;
}

export function useChat(onMessage: (msg: MessageDTO) => void) {
  const clientRef = useRef<Client | null>(null);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  useEffect(() => {
    // Spring scopes /user/queue/messages to this user
    const client = createStompClient((c) =>
      c.subscribe("/user/queue/messages", (frame) => onMessageRef.current(JSON.parse(frame.body) as MessageDTO))
    );
    clientRef.current = client;
    return () => {
      client?.deactivate();
    };
  }, []);

  return clientRef;
}
