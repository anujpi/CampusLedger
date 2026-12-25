import { describe, it, expect } from "vitest";
import { formatINR, formatDate, formatDateTime } from "./format";

describe("formatINR", () => {
  it("uses Indian digit grouping", () => {
    expect(formatINR(1234567)).toBe("₹12,34,567");
    expect(formatINR(2400.5)).toBe("₹2,400.50");
  });
  it("treats null and undefined as zero", () => {
    expect(formatINR(null)).toBe("₹0");
    expect(formatINR(undefined)).toBe("₹0");
  });
});

describe("dates", () => {
  it("formatDate does not pad the day", () => {
    expect(formatDate("2026-03-05T10:00:00")).toBe("5 Mar 2026");
  });
  it("formatDateTime uses a 12-hour clock", () => {
    expect(formatDateTime("2026-03-05T00:07:00")).toBe("5 Mar 2026, 12:07 AM");
    expect(formatDateTime("2026-03-05T15:30:00")).toBe("5 Mar 2026, 3:30 PM");
  });
});
