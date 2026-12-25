import { describe, it, expect, vi } from "vitest";
import { ReconnectionTimeMode } from "@stomp/stompjs";
import { setToken } from "./api";
import { createStompClient } from "./stomp";

const socket = vi.hoisted(() => ({ readyState: 1, send: vi.fn(), close: vi.fn()}));
vi.mock("sockjs-client", () => ({ default: vi.fn(function () { return socket; }) }));

describe("createStompClient", () => {
  it("sends the token on CONNECT and backs off exponentially", async () => {
    setToken("abc");
    const client = createStompClient(() => {})!;
    await vi.waitFor(() => expect(socket.send).toHaveBeenCalled());

    expect(String(socket.send.mock.calls[0][0])).toContain("\nAuthorization:Bearer abc\n");
    expect(client.reconnectTimeMode).toBe(ReconnectionTimeMode.EXPONENTIAL);
    expect(client.maxReconnectDelay).toBe(30000);

    client.deactivate();
    setToken(null);
  });
});
