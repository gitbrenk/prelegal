"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/auth";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";
import { useAuth } from "./AuthProvider";

type Mode = "signIn" | "signUp";

const COPY = {
  signIn: { title: "Welcome back", lead: "Sign in to continue drafting.", submit: "Sign in" },
  signUp: {
    title: "Create your account",
    lead: "Draft legal agreements with an AI assistant, free.",
    submit: "Create account",
  },
} as const;

/** Sign in or sign up, then go to the user's documents. */
export function AuthForm() {
  const auth = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (auth.status === "authenticated") router.replace("/");
  }, [auth.status, router]);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      await (mode === "signIn" ? auth.signIn : auth.signUp)(email.trim(), password);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  const copy = COPY[mode];
  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{copy.title}</h1>
      <p className="mt-1 text-sm text-slate-600">{copy.lead}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete={mode === "signIn" ? "current-password" : "new-password"}
          required
          minLength={mode === "signUp" ? MIN_PASSWORD_LENGTH : undefined}
          maxLength={MAX_PASSWORD_LENGTH}
          hint={mode === "signUp" ? `At least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <Button type="submit" loading={pending} className="w-full">
          {copy.submit}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        {mode === "signIn" ? "New to Prelegal? " : "Already have an account? "}
        <button
          type="button"
          onClick={() => switchMode(mode === "signIn" ? "signUp" : "signIn")}
          className="font-medium text-indigo-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          {mode === "signIn" ? "Create an account" : "Sign in instead"}
        </button>
      </p>
    </div>
  );
}
