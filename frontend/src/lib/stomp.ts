import { Client, ReconnectionTimeMode, type IFrame } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { WS_URL } from "./config";
import { getToken } from "./api";

const MIN_DELAY = 1000;
const MAX_DELAY = 30000;
const MAX_REFUSALS = 3;

/**
 * STOMP client authenticated with the JWT. Reconnects with exponential backoff after a dropped
 * connection, but gives up when the server refuses: a rejected CONNECT at once, a repeatedly
 * rejected subscription after a few tries.
 * Returns null when logged out. The caller must call client.deactivate() on cleanup.
 */
export function createStompClient(
  onConnect: (client: Client) => void,
  onError?: (frame: IFrame) => void
): Client | null {
  const token = getToken();
  if (!token) return null;

  let connected = false;
  let refusals = 0;
  const client: Client = new Client({
    webSocketFactory: () => new SockJS(WS_URL),
    connectHeaders: { Authorization: `Bearer ${token}` },
    reconnectDelay: MIN_DELAY,
    // the library doubles the delay per failed attempt and resets it once connected
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    maxReconnectDelay: MAX_DELAY,
    onConnect: () => {
      connected = true;
      onConnect(client);
    },
    onStompError: (frame) => {
      onError?.(frame);
      if (!connected || ++refusals >= MAX_REFUSALS) client.deactivate();
    },
    onWebSocketClose: () => {
      connected = false;
    },
  });
  client.activate();
  return client;
}
