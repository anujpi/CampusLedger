import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { api } from "@/lib/api";
import { useInfiniteScroll } from "./useInfiniteScroll";

vi.mock("@/lib/api", async (actual) => ({ ...(await actual<typeof import("@/lib/api")>()), api: vi.fn() }));

describe("useInfiniteScroll", () => {
  it("retries the page that failed and drops rows already shown", async () => {
    vi.mocked(api)
      .mockResolvedValueOnce({ content: [{ id: 1 }, { id: 2 }], last: false })
      .mockRejectedValueOnce(new Error("Server down"))
      .mockResolvedValueOnce({ content: [{ id: 2 }, { id: 3 }], last: true });
    const { result } = renderHook(() => useInfiniteScroll<{ id: number }>("/n"));
    await waitFor(() => expect(result.current.items).toHaveLength(2));

    await act(() => result.current.loadMore());
    expect(result.current.error).toBe("Server down");
    await act(() => result.current.loadMore());

    expect(result.current.items.map((i) => i.id)).toEqual([1, 2, 3]);
    expect(vi.mocked(api).mock.calls.map(([path]) => path)).toEqual(["/n?page=0&size=10", "/n?page=1&size=10", "/n?page=1&size=10"]);
    expect(result.current.hasMore).toBe(false);
  });
});
