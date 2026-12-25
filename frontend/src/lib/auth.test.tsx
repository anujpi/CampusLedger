import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "./auth";
import { getToken, setToken } from "./api";

function ChangeButton() {
  const { changePassword } = useAuth();
  return <button onClick={() => changePassword("old-password", "new-password")}>change</button>;
}

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

afterEach(() => {
  setToken(null);
  vi.unstubAllGlobals();
});

describe("changePassword", () => {
  it("stores the new token before asking for the user again", async () => {
    setToken("old-token");
    const sent: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      sent.push(`${url.split("/api/auth/")[1]} ${(init.headers as Record<string, string>).Authorization}`);
      return url.endsWith("change-password") ? json({ message: "ok", token: "new-token" }) : json({ id: 1, role: "STUDENT" });
    }));

    render(<AuthProvider><ChangeButton /></AuthProvider>);
    fireEvent.click(screen.getByText("change"));

    await waitFor(() => expect(sent).toContain("me Bearer new-token"));
    expect(getToken()).toBe("new-token");
  });
});
