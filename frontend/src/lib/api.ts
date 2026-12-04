/**
 * Calls to the backend's JSON API on the same origin. The session cookie is
 * HttpOnly and sent by the browser, so nothing here handles credentials.
 */

import type { z } from "zod";

/** A failed API call, with a message fit to show the user. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const NETWORK_ERROR = "Couldn’t reach Prelegal. Check your connection and try again.";
export const UNEXPECTED_ANSWER = "Prelegal sent an unexpected answer. Please try again.";
/** The default message for a 401: the session expired, or the app restarted. */
export const SESSION_ENDED = "Your session has ended. Please sign in again.";

/**
 * Fetch `path` and validate the JSON answer with `schema` (or expect no body
 * when `schema` is null). Non-2xx answers throw an `ApiError` with the
 * message `messages[status]`, or `SESSION_ENDED` for a 401, or `fallback`.
 */
export async function apiFetch<T>(
  path: string,
  schema: z.ZodType<T> | null,
  {
    method = "GET",
    body,
    messages = {},
    fallback = "Something went wrong. Please try again.",
  }: {
    method?: string;
    body?: unknown;
    messages?: Record<number, string>;
    fallback?: string;
  } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }
  if (!response.ok) {
    const message =
      messages[response.status] ?? (response.status === 401 ? SESSION_ENDED : fallback);
    throw new ApiError(response.status, message);
  }
  if (schema === null) return undefined as T;
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new ApiError(response.status, UNEXPECTED_ANSWER);
  return parsed.data;
}
