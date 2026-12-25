import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import LoginPage from "./Login";
import { AuthProvider } from "@/lib/auth";

afterEach(() => vi.unstubAllGlobals());

describe("LoginPage", () => {
  it("covers Bahi's eyes for the password and shows the server's refusal with Bahi neutral", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "Invalid email or password" }), { status: 401 })));
    render(<AuthProvider><LoginPage /></AuthProvider>);
    const bahi = screen.getByRole("button", { name: "Poke Bahi" });
    const password = screen.getByLabelText("Password", { selector: "input" });

    fireEvent.focus(password);
    expect(bahi).toHaveAttribute("data-pose", "shy");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(bahi).toHaveAttribute("data-pose", "peek");

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@college.test" } });
    fireEvent.change(password, { target: { value: "wrong" } });
    fireEvent.submit(password.closest("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(bahi).toHaveAttribute("data-pose", "idle");
  });
});
