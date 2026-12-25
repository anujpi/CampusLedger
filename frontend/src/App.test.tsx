import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { getToken, setToken } from "@/lib/api";

const answer = (status: number, message: string) => new Response(JSON.stringify({ message }), { status });

afterEach(() => {
  setToken(null);
  vi.unstubAllGlobals();
});

describe("restoring the session on load", () => {
  it("keeps the token when the server fails, and says the session ended only on a 401", async () => {
    setToken("stored");
    const fetchMock = vi.fn(async () => answer(500, "Something broke"));
    vi.stubGlobal("fetch", fetchMock);
    render(<App />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Something broke");
    expect(getToken()).toBe("stored");

    fetchMock.mockImplementation(async () => answer(401, "Token expired"));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Your session ended. Sign in again.")).toBeInTheDocument();
    expect(getToken()).toBeNull();
    expect(document.title).toBe("Sign in | CampusLedger");
  });

  it("says nothing about an ended session after signing out", async () => {
    setToken("stored");
    vi.stubGlobal("fetch", vi.fn(async () => answer(500, "Something broke")));
    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByText(/session ended/)).not.toBeInTheDocument();
    expect(getToken()).toBeNull();
  });
});
