import { describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ChatView } from "./ChatView";
import { api } from "@/lib/api";

vi.mock("@/lib/api", () => ({ api: vi.fn(), errorMessage: (e: Error) => e.message }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { role: "STUDENT" } }) }));

const message = (id: number, context: string) => ({ id, sender: "Kabir", senderRole: "STUDENT", context, sendAT: "2026-12-25T10:00:00" });
const ticket = { id: 7, subject: "Receipt", status: "OPEN" as const, studentName: "Kabir", adminName: null, lastMessageAt: null, createdAt: "2026-12-25T10:00:00" };

describe("ChatView", () => {
  it("keeps one copy of a sent message across refetches, and keeps the draft when sending fails", async () => {
    let thread = [message(1, "first")];
    let fail = true;
    vi.mocked(api).mockImplementation(async (_path, options) => {
      if (options?.method !== "POST") return thread;
      if (fail) throw new Error("Server is down");
      return message(2, "second");
    });
    const view = (version: number) => (
      <MemoryRouter>
        <ChatView ticket={ticket} version={version} onChanged={async () => {}} />
      </MemoryRouter>
    );
    const { rerender } = render(view(0));
    await screen.findByText("first");

    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "second" } });
    fireEvent.keyDown(box, { key: "Enter" });
    await screen.findByText("Server is down");
    expect(box).toHaveValue("second");

    fail = false;
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(box).toHaveValue(""));

    // wait until the thread the refetch returned has been applied to the page
    const refetch = async (version: number) => {
      vi.mocked(api).mockClear();
      rerender(view(version));
      expect(api).toHaveBeenCalledWith("/api/chatbox/7/thread");
      await act(async () => {
        await vi.mocked(api).mock.results[0].value;
      });
    };

    // a refetch that was already under way does not know the new message yet, a later one does
    await refetch(1);
    expect(screen.getAllByText("second")).toHaveLength(1);
    thread = [message(1, "first"), message(2, "second")];
    await refetch(2);
    expect(screen.getAllByText("second")).toHaveLength(1);
  });
});
