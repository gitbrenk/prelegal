"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import type { LoadedDocument } from "@/lib/catalog";
import { deleteDraft, listDrafts, type DraftSummary } from "@/lib/drafts";
import { useAuth } from "./auth/AuthProvider";
import { Button, buttonClass } from "./ui/Button";
import { CARD_CLASS } from "./ui/Card";
import { PageSpinner } from "./ui/Spinner";

const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["second", 60],
  ["minute", 60],
  ["hour", 24],
  ["day", 7],
  ["week", 4.35],
  ["month", 12],
  ["year", Infinity],
];

/** "5 minutes ago", "yesterday", … */
export function timeAgo(iso: string, now = Date.now()): string {
  let value = (new Date(iso).getTime() - now) / 1000;
  for (const [unit, size] of STEPS) {
    if (Math.abs(value) < size) return RELATIVE.format(Math.round(value), unit);
    value /= size;
  }
  return iso;
}

type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; drafts: DraftSummary[] };

/** The user's documents: open, delete, or start a new one. */
export function Dashboard({ documents }: { documents: LoadedDocument[] }) {
  const { sessionEnded } = useAuth();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const names = new Map(documents.map(({ spec }) => [spec.id, spec.name]));

  useEffect(() => {
    let active = true;
    listDrafts()
      .then((drafts) => active && setLoad({ status: "ready", drafts }))
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) sessionEnded();
        setLoad({ status: "error", message: error instanceof Error ? error.message : "Something went wrong." });
      });
    return () => {
      active = false;
    };
  }, [attempt, sessionEnded]);

  async function remove(id: number) {
    if (load.status !== "ready") return;
    const before = load.drafts;
    setConfirming(null);
    setDeleteError(null);
    setLoad({ status: "ready", drafts: before.filter((draft) => draft.id !== id) });
    try {
      await deleteDraft(id);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return; // already gone
      setLoad({ status: "ready", drafts: before });
      setDeleteError(error instanceof Error ? error.message : "Couldn’t delete.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My documents</h1>
          <p className="mt-1 text-sm text-slate-600">
            Your drafts are saved as you work. Open one to carry on where you left off.
          </p>
        </div>
        <Link href="/draft/" className={buttonClass("primary")}>
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-current">
            <path d="M9 4h2v5h5v2h-5v5H9v-5H4V9h5z" />
          </svg>
          New document
        </Link>
      </div>

      {deleteError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {deleteError}
        </p>
      )}

      {load.status === "loading" && <PageSpinner label="Loading your documents…" />}

      {load.status === "error" && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
          <p>{load.message}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </div>
      )}

      {load.status === "ready" && load.drafts.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <h2 className="text-base font-semibold text-slate-900">No documents yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Tell the assistant what you need, such as an NDA, a cloud service agreement or a data
            processing agreement, and it drafts it with you.
          </p>
          <Link href="/draft/" className={`${buttonClass("primary")} mt-6`}>
            Draft your first agreement
          </Link>
        </div>
      )}

      {load.status === "ready" && load.drafts.length > 0 && (
        <ul aria-label="Documents" className={`${CARD_CLASS} divide-y divide-slate-200 overflow-hidden`}>
          {load.drafts.map((draft) => (
            <li key={draft.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-slate-50">
              <div className="min-w-0 flex-1">
                <Link
                  href={`/draft/?id=${draft.id}`}
                  className="block truncate font-medium text-slate-900 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
                >
                  {draft.title}
                </Link>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                    {names.get(draft.documentId) ?? draft.documentId}
                  </span>
                  <span title={new Date(draft.updatedAt).toLocaleString()}>
                    Updated {timeAgo(draft.updatedAt)}
                  </span>
                </p>
              </div>
              {confirming === draft.id ? (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-slate-600">Delete this document?</span>
                  <Button variant="danger" size="sm" onClick={() => void remove(draft.id)}>
                    Delete
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirming(null)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link href={`/draft/?id=${draft.id}`} className={buttonClass("secondary", "sm")}>
                    Open
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${draft.title}`}
                    onClick={() => setConfirming(draft.id)}
                  >
                    Delete
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
