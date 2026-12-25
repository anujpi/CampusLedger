import { API_URL } from "./config";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let token: string | null = localStorage.getItem("token");
let onUnauthorized: (() => void) | null = null;
let onPasswordChangeRequired: (() => void) | null = null;

export function setToken(t: string | null) {
  token = t;
  if (t) {
    localStorage.setItem("token", t);
  } else {
    localStorage.removeItem("token");
  }
}

// signed in or out in another tab: start over with whatever is stored now.
// Only other tabs get this event, and only for a real change, so two tabs cannot reload each other.
window.addEventListener("storage", (e) => {
  if (e.key === "token" || e.key === null) window.location.reload();
});

export function getToken() {
  return token;
}

export function setOnUnauthorized(fn: () => void) {
  onUnauthorized = fn;
}

export function setOnPasswordChangeRequired(fn: () => void) {
  onPasswordChangeRequired = fn;
}

type ApiOptions = Omit<RequestInit, "body"> & { body?: unknown };

async function request(path: string, options: ApiOptions): Promise<Response> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  const sentToken = token;
  if (sentToken) {
    headers["Authorization"] = `Bearer ${sentToken}`;
  }

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      body: isFormData
        ? (options.body as FormData)
        : options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again.");
  }

  if (res.ok) return res;

  let message = `Request failed (${res.status})`;
  let fieldErrors: Record<string, string> | undefined;
  try {
    const json = JSON.parse(await res.text());
    message = json.message || message;
    fieldErrors = json.fieldErrors;
  } catch {
    // body was not the standard error JSON; keep the generic message
  }

  // Only a request that carried a token means the session expired.
  if (res.status === 401 && sentToken) onUnauthorized?.();

  // The server blocks every route except change-password while the flag is set.
  if (res.status === 403 && sentToken && /change your password/i.test(message)) onPasswordChangeRequired?.();

  throw new ApiError(res.status, message, fieldErrors);
}

export async function api<T = unknown>(path: string, options: ApiOptions = {}): Promise<T> {
  const res = await request(path, options);
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export async function apiBlob(path: string, options: ApiOptions = {}): Promise<Blob> {
  return (await request(path, options)).blob();
}

/** Message to show for any thrown value. */
export function errorMessage(e: unknown, fallback = "Something went wrong"): string {
  return e instanceof Error ? e.message : fallback;
}

/** Per-field messages from a 400 validation failure, or {} for any other error. */
export function fieldErrorsOf(e: unknown): Record<string, string> {
  return (e instanceof ApiError && e.fieldErrors) || {};
}
