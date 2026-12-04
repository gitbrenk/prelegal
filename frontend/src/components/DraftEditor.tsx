"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CARD_CLASS } from "./ui/Card";
import { ApiError } from "@/lib/api";
import type { LoadedDocument } from "@/lib/catalog";
import { getDraft, type DraftContent } from "@/lib/drafts";
import { useAutosave } from "@/lib/useAutosave";
import { useAuth } from "./auth/AuthProvider";
import { DocumentCreator, type EditorContent } from "./DocumentCreator";
import { SaveIndicator } from "./SaveIndicator";
import { buttonClass } from "./ui/Button";
import { PageSpinner } from "./ui/Spinner";

/** The content to save, or null when there is nothing to save yet. */
function toDraft(content: EditorContent, sending: boolean): DraftContent | null {
  if (sending || content.documentId === null) return null;
  return { documentId: content.documentId, fields: content.fields, messages: content.messages };
}

/** One editing session of one draft (or of a new one, until it is first saved). */
function DraftSession({
  documents,
  draftId,
  initial,
  onCreated,
}: {
  documents: LoadedDocument[];
  draftId: number | null;
  initial: EditorContent | undefined;
  onCreated: (id: number) => void;
}) {
  const { sessionEnded } = useAuth();
  const [editor, setEditor] = useState({ content: initial, sending: false });
  // A save started just before leaving the editor can finish afterwards: only
  // an open editor may point the URL at the draft it created.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  const savedContent = initial && toDraft(initial, false);
  const autosave = useAutosave({
    content: editor.content ? toDraft(editor.content, editor.sending) : null,
    draftId,
    savedContent: savedContent ?? null,
    onCreated: (id) => {
      if (open.current) onCreated(id);
    },
    onUnauthorized: sessionEnded,
  });
  const handleChange = useCallback(
    (content: EditorContent, sending: boolean) => setEditor({ content, sending }),
    [],
  );

  return (
    <DocumentCreator
      documents={documents}
      initial={initial}
      onContentChange={handleChange}
      onSessionEnded={sessionEnded}
      status={
        <SaveIndicator
          status={autosave.status}
          dirty={autosave.dirty}
          hasDocument={Boolean(editor.content?.documentId)}
          error={autosave.error}
          onRetry={() => void autosave.retry()}
        />
      }
    />
  );
}

type Session =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; key: number; draftId: number | null; initial?: EditorContent };

function parseId(value: string | null): number | null {
  const id = Number(value);
  return value && Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * The editor page: /draft/ for a new document, /draft/?id=N to carry on with
 * a saved one. A new draft gets its id on its first save; the URL is then
 * updated to point at it, without reloading the editor.
 */
export function DraftEditor({ documents }: { documents: LoadedDocument[] }) {
  const { sessionEnded } = useAuth();
  const id = parseId(useSearchParams().get("id"));
  const [session, setSession] = useState<Session>({ status: "loading" });
  const sessions = useRef(0);
  // The id of the draft this editor created: the URL changing to it is not a
  // new document to open.
  const created = useRef<number | null>(null);

  useEffect(() => {
    if (id !== null && id === created.current) return;
    created.current = null;
    const key = ++sessions.current;
    if (id === null) {
      setSession({ status: "ready", key, draftId: null });
      return;
    }
    let active = true;
    setSession({ status: "loading" });
    getDraft(id)
      .then(
        (draft) =>
          active &&
          setSession({
            status: "ready",
            key,
            draftId: draft.id,
            initial: { documentId: draft.documentId, fields: draft.fields, messages: draft.messages },
          }),
      )
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) sessionEnded();
        setSession({ status: "error", message: error instanceof Error ? error.message : "Something went wrong." });
      });
    return () => {
      active = false;
    };
  }, [id, sessionEnded]);

  const handleCreated = useCallback((newId: number) => {
    created.current = newId;
    window.history.replaceState(null, "", `/draft/?id=${newId}`);
  }, []);

  if (session.status === "loading") return <PageSpinner label="Opening your document…" />;
  if (session.status === "error") {
    return (
      <div role="alert" className={`${CARD_CLASS} mx-auto max-w-md p-8 text-center`}>
        <p className="text-sm text-slate-700">{session.message}</p>
        <Link href="/" className={`${buttonClass("secondary", "sm")} mt-4`}>
          Back to my documents
        </Link>
      </div>
    );
  }
  return (
    <DraftSession
      key={session.key}
      documents={documents}
      draftId={session.draftId}
      initial={session.initial}
      onCreated={handleCreated}
    />
  );
}
