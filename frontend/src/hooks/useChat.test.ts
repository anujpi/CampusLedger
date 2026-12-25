import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useChat } from "./useChat";

const frames: ((frame: { body: string }) => void)[] = [];
vi.mock("@/lib/stomp", () => ({
  createStompClient: (onConnect: (c: unknown) => void) => {
    onConnect({ subscribe: (_: string, cb: (typeof frames)[number]) => frames.push(cb) });
    return { deactivate: () => {} };
  },
}));

describe("useChat", () => {
  it("passes on the ticket id of a reply, and undefined when the server does not send one", () => {
    const onChange = vi.fn();
    renderHook(() => useChat(onChange));
    frames[0]({ body: JSON.stringify({ id: 1, chatBoxId: 7 }) });
    expect(onChange).toHaveBeenLastCalledWith(7);
    frames[0]({ body: JSON.stringify({ id: 2 }) });
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });
});
