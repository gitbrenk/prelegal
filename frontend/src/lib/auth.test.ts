import { afterEach, describe, expect, it, vi } from "vitest";
import { ADA, jsonResponse, stubFetch } from "@/test/http";
import { ApiError } from "./api";
import { fetchMe, signIn, signOut, signUp } from "./auth";

afterEach(() => vi.unstubAllGlobals());


describe("auth", () => {
  it("returns the signed-in user, or null when signed out", async () => {
    stubFetch(jsonResponse(ADA));
    expect(await fetchMe()).toEqual({ id: 1, email: "ada@example.com" });

    stubFetch(jsonResponse({ detail: "Not signed in" }, 401));
    expect(await fetchMe()).toBeNull();
  });

  it("signs in with the credentials", async () => {
    const fetchMock = stubFetch(jsonResponse(ADA));

    expect(await signIn("ada@example.com", "pw")).toEqual({ id: 1, email: "ada@example.com" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/auth/signin");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ email: "ada@example.com", password: "pw" });
  });

  it.each([
    ["wrong password", () => signIn("a@b.co", "x"), jsonResponse({}, 401), /Incorrect email or password/],
    ["taken email", () => signUp("a@b.co", "password1"), jsonResponse({}, 409), /already exists/],
    ["invalid input", () => signUp("nope", "x"), jsonResponse({}, 422), /valid email address/],
    ["server error", () => signIn("a@b.co", "x"), jsonResponse({}, 500), /Something went wrong/],
    ["network failure", () => signIn("a@b.co", "x"), new TypeError("offline"), /Couldn’t reach Prelegal/],
    ["unexpected answer", () => signUp("a@b.co", "password1"), jsonResponse({ id: "x" }), /unexpected answer/],
  ])("explains a failed request: %s", async (_name, call, response, message) => {
    stubFetch(response);
    const result = call();
    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toThrow(message);
  });

  it("signs out", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));
    await expect(signOut()).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/signout");
  });
});
