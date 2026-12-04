"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as auth from "@/lib/auth";
import type { User } from "@/lib/auth";

type AuthState =
  | { status: "loading"; user: null }
  | { status: "anonymous"; user: null }
  | { status: "authenticated"; user: User };

type AuthContextValue = AuthState & {
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** The server said the session is gone (e.g. the app restarted): treat as signed out. */
  sessionEnded: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const ANONYMOUS: AuthState = { status: "anonymous", user: null };

/**
 * Who is signed in. The session cookie is HttpOnly, so the browser can't read
 * it: GET /api/auth/me is asked once on load. The API checks the session on
 * every call; this only decides which screen to show.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });

  useEffect(() => {
    let active = true;
    auth
      .fetchMe()
      .catch(() => null)
      .then((user) => {
        if (active) setState(user ? { status: "authenticated", user } : ANONYMOUS);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setState({ status: "authenticated", user: await auth.signIn(email, password) });
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    setState({ status: "authenticated", user: await auth.signUp(email, password) });
  }, []);

  const signOut = useCallback(async () => {
    // Signed out here even if the request fails: the cookie expires anyway.
    await auth.signOut().catch(() => undefined);
    setState(ANONYMOUS);
  }, []);

  const sessionEnded = useCallback(() => setState(ANONYMOUS), []);

  const value = useMemo(
    () => ({ ...state, signIn, signUp, signOut, sessionEnded }),
    [state, signIn, signUp, signOut, sessionEnded],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
