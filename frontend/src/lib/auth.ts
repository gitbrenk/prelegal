/** Sign up, sign in, sign out and the signed-in user (the backend's /api/auth). */

import { z } from "zod";
import { ApiError, apiFetch } from "./api";

/** Limits enforced by the API; keep in step with backend/app/schemas/auth.py. */
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

const userSchema = z.object({ id: z.number(), email: z.string() });

export type User = z.infer<typeof userSchema>;

const INVALID = `Enter a valid email address and a password of ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`;

/** The signed-in user, or null when nobody is signed in. */
export async function fetchMe(): Promise<User | null> {
  try {
    return await apiFetch("/api/auth/me", userSchema);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function signIn(email: string, password: string): Promise<User> {
  return apiFetch("/api/auth/signin", userSchema, {
    method: "POST",
    body: { email, password },
    messages: { 401: "Incorrect email or password.", 422: INVALID },
  });
}

export function signUp(email: string, password: string): Promise<User> {
  return apiFetch("/api/auth/signup", userSchema, {
    method: "POST",
    body: { email, password },
    messages: { 409: "An account with this email already exists. Sign in instead.", 422: INVALID },
  });
}

export function signOut(): Promise<void> {
  return apiFetch("/api/auth/signout", null, { method: "POST" });
}
