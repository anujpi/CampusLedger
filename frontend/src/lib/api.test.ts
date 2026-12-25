import { describe, it, expect, vi, beforeEach } from "vitest";
import { API_URL } from "./config";
import { api, apiBlob, ApiError, setToken, setOnUnauthorized, setOnPasswordChangeRequired } from "./api";

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? "" : JSON.stringify(body), { status });

const fetchMock = vi.fn();
const onUnauthorized = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  onUnauthorized.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  setToken(null);
  setOnUnauthorized(onUnauthorized);
});

describe("api()", () => {
  it("returns parsed JSON and sends the bearer token", async () => {
    setToken("abc");
    fetchMock.mockResolvedValue(json(200, { id: 1 }));

    await expect(api("/api/x")).resolves.toEqual({ id: 1 });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_URL}/api/x`);
    expect(init.headers.Authorization).toBe("Bearer abc");
  });

  it("serialises the body as JSON", async () => {
    fetchMock.mockResolvedValue(json(200, {}));
    await api("/api/x", { method: "POST", body: { a: 1 } });
    const init = fetchMock.mock.calls[0][1];
    expect(init.body).toBe('{"a":1}');
    expect(init.headers["Content-Type"]).toBe("application/json");
  });

  it("returns undefined for an empty body", async () => {
    fetchMock.mockResolvedValue(json(200));
    await expect(api("/api/x")).resolves.toBeUndefined();
  });

  it("401 without a token throws the server message and does not log out", async () => {
    fetchMock.mockResolvedValue(json(401, { status: 401, message: "Invalid email or password" }));

    await expect(api("/api/auth/login", { method: "POST", body: {} })).rejects.toMatchObject({
      status: 401,
      message: "Invalid email or password",
    });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("401 with a token triggers the logout handler", async () => {
    setToken("expired");
    fetchMock.mockResolvedValue(json(401, { message: "Token expired" }));

    await expect(api("/api/x")).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("400 carries fieldErrors", async () => {
    fetchMock.mockResolvedValue(
      json(400, { status: 400, message: "Validation failed", fieldErrors: { title: "must not be blank" } })
    );

    const err = (await api("/api/x", { method: "POST", body: {} }).catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.fieldErrors).toEqual({ title: "must not be blank" });
  });

  it("falls back to a generic message when the error body is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 }));
    await expect(api("/api/x")).rejects.toMatchObject({ status: 502, message: "Request failed (502)" });
  });

  it("network failure becomes a readable ApiError with status 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(api("/api/x")).rejects.toMatchObject({ status: 0, message: expect.stringContaining("Cannot reach") });
  });
});

describe("apiBlob()", () => {
  it("returns the response body as a blob", async () => {
    setToken("abc");
    fetchMock.mockResolvedValue(new Response("a,b\n1,2", { status: 200 }));
    const blob = await apiBlob("/api/admin/csv/download-credentials");
    expect(blob.size).toBe(7);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer abc");
  });

  it("throws ApiError on failure", async () => {
    fetchMock.mockResolvedValue(json(403, { message: "Forbidden" }));
    await expect(apiBlob("/api/x")).rejects.toMatchObject({ status: 403, message: "Forbidden" });
  });
});

describe("forced password change", () => {
  it("a 403 asking for a password change fires the handler", async () => {
    const handler = vi.fn();
    setOnPasswordChangeRequired(handler);
    setToken("abc");
    fetchMock.mockResolvedValue(json(403, { message: "You must change your password before continuing" }));

    await expect(api("/api/student/fees")).rejects.toMatchObject({ status: 403 });
    expect(handler).toHaveBeenCalledOnce();
  });

  it("other 403s do not", async () => {
    const handler = vi.fn();
    setOnPasswordChangeRequired(handler);
    setToken("abc");
    fetchMock.mockResolvedValue(json(403, { message: "You are not allowed to do this" }));

    await expect(api("/api/admin/x")).rejects.toMatchObject({ status: 403 });
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("another tab", () => {
  it("reloads this one when the token changes, and for nothing else", () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });
    window.dispatchEvent(new StorageEvent("storage", { key: "theme" }));
    expect(reload).not.toHaveBeenCalled();
    window.dispatchEvent(new StorageEvent("storage", { key: "token" }));
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    expect(reload).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });
});
