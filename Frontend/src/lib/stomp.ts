import { Client, type IFrame } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { WS_URL } from "./config";
import { getToken } from "./api";

const MIN_DELAY = 1000;
const MAX_DELAY = 30000;

/**
 * STOMP client authenticated with the JWT. Reconnects with exponential backoff.
 * Returns null when logged out. The caller must call client.deactivate() on cleanup.
 */
export function createStompClient(
  onConnect: (client: Client) => void,
  onError?: (frame: IFrame) => void
): Client | null {
  const token = getToken();
  if (!token) return null;

  const client: Client = new Client({
    webSocketFactory: () => new SockJS(WS_URL),
    connectHeaders: { Authorization: `Bearer ${token}` },
    reconnectDelay: MIN_DELAY,
    onConnect: () => {
      client.reconnectDelay = MIN_DELAY;
      onConnect(client);
    },
    onStompError: onError,
    onWebSocketClose: () => {
      client.reconnectDelay = Math.min(client.reconnectDelay * 2, MAX_DELAY);
    },
  });
  client.activate();
  return client;
}
