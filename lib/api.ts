import { CONFIG } from "./config";
import { clearTokens, getAccessToken } from "./auth";

/** The Render server can take around a minute to wake up, so wait longer than that. */
const REQUEST_TIMEOUT_MS = 90_000;

interface FetchOptions extends RequestInit {
  requiresAuth?: boolean;
}

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "An unexpected error occurred.";

/** Accepts a plain array or an object wrapping one, e.g. { data: [...] }. */
export const toList = <T>(body: unknown): T[] => {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object") {
    for (const value of Object.values(body)) if (Array.isArray(value)) return value;
  }
  return [];
};

const parseBody = (text: string): unknown => {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null; // e.g. an HTML error page from the host
  }
};

export async function apiClient<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { requiresAuth = false, headers, ...restOptions } = options;

  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has("Content-Type")) requestHeaders.set("Content-Type", "application/json");

  if (requiresAuth) {
    const token = getAccessToken();
    if (token) requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  let text: string;
  try {
    response = await fetch(`${CONFIG.API_BASE_URL}${endpoint}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ...restOptions,
      headers: requestHeaders,
    });
    text = await response.text();
  } catch (error) {
    throw new Error(
      error instanceof DOMException && error.name === "TimeoutError"
        ? "The server took too long to respond. Please try again."
        : "Cannot reach the server. Check your connection and try again."
    );
  }

  if (response.status === 401 && requiresAuth) {
    clearTokens();
    window.location.replace(CONFIG.ROUTES.LOGIN);
    throw new Error("Session expired. Please log in again.");
  }

  const data = parseBody(text);

  if (!response.ok) {
    const message = (data as { message?: string | string[] } | null)?.message;
    throw new Error(
      (Array.isArray(message) ? message.join(", ") : message) || `Request failed (${response.status}).`
    );
  }

  return data as T;
}
