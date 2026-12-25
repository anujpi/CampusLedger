import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import FeeRequests from "./FeeRequests";
import { api } from "@/lib/api";

vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  api: vi.fn(async (path: string) => {
    if (path.endsWith("/years")) return [{ year: "3", activeStudent: 4 }, { year: "1", activeStudent: 0 }, { year: "2", activeStudent: 3 }];
    return path.includes("/branch") ? [{ branchId: 7, branchName: "Physics", totalStudents: 3 }] : [];
  }),
}));

describe("raising a fee", () => {
  it("drops the branch when the year changes and sends nothing before confirmation", async () => {
    // jsdom has no modal dialogs
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    render(<FeeRequests />);
    const branch = screen.getByLabelText("Branch") as HTMLSelectElement;
    await screen.findByRole("option", { name: "Physics" });
    // year 1 has nobody, so the form opens on the first year that does
    expect(screen.getByLabelText("Year")).toHaveValue("2");
    expect(screen.getByLabelText("Show fees for year")).toHaveValue("2");
    fireEvent.change(branch, { target: { value: "7" } });
    fireEvent.change(screen.getByLabelText("Year"), { target: { value: "4" } });
    expect(branch.value).toBe("");

    await screen.findByRole("option", { name: "Physics" });
    fireEvent.change(branch, { target: { value: "7" } });
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Lab fee" } });
    fireEvent.change(screen.getByLabelText("Amount (₹)"), { target: { value: "1,500" } });
    fireEvent.change(screen.getByLabelText("Due date"), { target: { value: "2999-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Raise fee" }));

    expect(screen.getByRole("dialog").textContent).toContain("Lab fee of ₹1,500 for every year 4 Physics student");
    expect(vi.mocked(api).mock.calls.some(([path]) => path === "/api/admin/fee-request")).toBe(false);
  });
});
