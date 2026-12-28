export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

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
 * Calls the API with the session cookie. On 401 the browser goes to /login;
 * every other error is thrown as an ApiError.
 */
async function request(
  path: string,
  { method = "GET", body, query }: RequestOptions = {},
): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      // Send the session cookie to the API's origin.
      credentials: "include",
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

  if (response.status === 401) {
    if (window.location.pathname !== "/login") {
      // A full page load (not router.push) so no stale in-memory state survives.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/login";
    }
    throw new ApiError("Your session has expired. Please log in again.", 401);
  }

  if (!response.ok) throw await parseError(response);
  return response;
}

/** Calls the API and returns the JSON it answers with. */
export async function api<T>(
  path: string,
  options?: RequestOptions,
): Promise<T> {
  const response = await request(path, options);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Fetches a file from the API and saves it as `filename`. */
export async function downloadFile(path: string, filename: string) {
  const response = await request(path);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Not right away: some browsers read the URL after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
