const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";
const TOKEN_KEY = "sfm.accessToken";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  window.localStorage.removeItem(TOKEN_KEY);
}

/** An error response from the API, parsed into a readable message. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Every message the API sent (validation errors come as a list). */
    readonly messages: string[] = [message],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type QueryValue = string | number | boolean | null | undefined;

/** Appends the non-empty query values to a path: withQuery("/x", { a: 1 }) -> "/x?a=1" */
export function withQuery(path: string, query: Record<string, QueryValue>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, QueryValue>;
}

function buildUrl(path: string, query?: Record<string, QueryValue>) {
  return `${API_URL}${query ? withQuery(path, query) : path}`;
}

async function parseError(response: Response): Promise<ApiError> {
  let messages: string[] = [response.statusText || "Request failed"];
  try {
    const body = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(body.message) && body.message.length > 0) {
      messages = body.message;
    } else if (typeof body.message === "string") {
      messages = [body.message];
    }
  } catch {
    // Not JSON: keep the status text.
  }
  return new ApiError(messages.join(". "), response.status, messages);
}

/**
 * Calls the API with the stored token. On 401 the token is cleared and the
 * browser goes to /login; every other error is thrown as an ApiError.
 */
export async function api<T>(
  path: string,
  { method = "GET", body, query }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      // Balances change with every payment: never answer from the HTTP cache.
      cache: "no-store",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "Cannot reach the server. Check that the API is running.",
      0,
    );
  }

  const isLoginRequest = path === "/auth/login";
  if (response.status === 401 && !isLoginRequest) {
    clearToken();
    if (window.location.pathname !== "/login") {
      // A full page load (not router.push) so no stale in-memory state survives.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/login";
    }
    throw new ApiError("Your session has expired. Please log in again.", 401);
  }

  if (!response.ok) throw await parseError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
