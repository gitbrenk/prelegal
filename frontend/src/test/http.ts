import { vi } from "vitest";

/** A JSON response, as the backend sends it. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Replace the global fetch with a mock that returns `response` (or throws it). */
export function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn<typeof fetch>(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export type Request = { method: string; path: string; body: unknown };

/**
 * Replace the global fetch with a mock that answers each request through
 * `handle`, so a test can play the backend for several endpoints. Every
 * request is recorded in `requests`.
 */
export function routeFetch(handle: (request: Request) => Response | Promise<Response>) {
  const requests: Request[] = [];
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const request = {
      method: init?.method ?? "GET",
      path: String(input),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    };
    requests.push(request);
    return handle(request);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, requests };
}

/** The signed-in user, as GET /api/auth/me returns it. */
export const ADA = { id: 1, email: "ada@example.com" };

/**
 * `routeFetch` for a signed-in user: /api/auth/me answers with `ADA`, every
 * other request goes to `handle`.
 */
export function signedInFetch(handle: (request: Request) => Response | Promise<Response>) {
  return routeFetch((request) =>
    request.path === "/api/auth/me" ? jsonResponse(ADA) : handle(request),
  );
}

/** Stands in for next/navigation's router in component tests. */
export const router = { replace: vi.fn(), push: vi.fn(), back: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), forward: vi.fn() };
