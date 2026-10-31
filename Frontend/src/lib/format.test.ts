import { describe, it, expect, vi, afterEach } from "vitest";
import { formatINR, formatDate, formatDateTime, timeAgo } from "./format";

afterEach(() => vi.useRealTimers());

describe("formatINR", () => {
  it("uses Indian digit grouping", () => {
    expect(formatINR(1234567)).toBe("₹12,34,567");
  });
  it("treats null and undefined as zero", () => {
    expect(formatINR(null)).toBe("₹0");
    expect(formatINR(undefined)).toBe("₹0");
  });
});

describe("dates", () => {
  it("formatDate pads the day", () => {
    expect(formatDate("2026-03-05T10:00:00")).toBe("05 Mar 2026");
  });
  it("formatDateTime uses a 12-hour clock", () => {
    expect(formatDateTime("2026-03-05T00:07:00")).toBe("5 Mar 2026, 12:07 AM");
    expect(formatDateTime("2026-03-05T15:30:00")).toBe("5 Mar 2026, 3:30 PM");
  });
});

describe("timeAgo", () => {
  it("buckets into minutes, hours and days", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-10T12:00:00"));
    expect(timeAgo("2026-03-10T11:59:40")).toBe("just now");
    expect(timeAgo("2026-03-10T11:15:00")).toBe("45m ago");
    expect(timeAgo("2026-03-10T07:00:00")).toBe("5h ago");
    expect(timeAgo("2026-03-08T12:00:00")).toBe("2d ago");
  });
});
