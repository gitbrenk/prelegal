"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "./api";
import { createDraft, updateDraft, type DraftContent } from "./drafts";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/** Quiet time after the last change before saving. */
export const AUTOSAVE_DELAY_MS = 800;

/**
 * Save `content` to the user's drafts a moment after it stops changing.
 *
 * - `content` is null while there is nothing to save (no document chosen yet,
 *   or a chat reply is pending and the content is about to change).
 * - The first save creates the draft (`onCreated` gets its id); later ones
 *   replace it. One save runs at a time, so a quick second change can't
 *   create a second draft: it is saved once the first save finishes.
 * - Content equal to what was last saved (or loaded) is not saved again.
 */
export function useAutosave({
  content,
  draftId,
  savedContent,
  onCreated,
  onUnauthorized,
}: {
  content: DraftContent | null;
  /** The draft being edited, or null for a new one. */
  draftId: number | null;
  /** The content as loaded, which needs no saving. */
  savedContent: DraftContent | null;
  onCreated?: (id: number) => void;
  onUnauthorized?: () => void;
}) {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const id = useRef(draftId);
  const lastSaved = useRef(savedContent && JSON.stringify(savedContent));
  const latest = useRef(content);
  const running = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const callbacks = useRef({ onCreated, onUnauthorized });

  useEffect(() => {
    latest.current = content;
    callbacks.current = { onCreated, onUnauthorized };
  });

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    if (running.current) return; // the running save picks up the latest content
    running.current = true;
    try {
      // Save until what is saved is the latest content.
      for (;;) {
        const next = latest.current;
        const json = next && JSON.stringify(next);
        if (!next || json === lastSaved.current) break;
        setStatus("saving");
        if (id.current === null) {
          const created = await createDraft(next);
          id.current = created.id;
          callbacks.current.onCreated?.(created.id);
        } else {
          await updateDraft(id.current, next);
        }
        lastSaved.current = json;
        setStatus("saved");
        setError(null);
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) callbacks.current.onUnauthorized?.();
      // Deleted meanwhile (in another tab): the next save creates it again.
      if (caught instanceof ApiError && caught.status === 404) id.current = null;
      setStatus("error");
      setError(caught instanceof Error ? caught.message : "Couldn’t save.");
    } finally {
      running.current = false;
    }
  }, []);

  const json = content && JSON.stringify(content);
  const dirty = json !== null && json !== lastSaved.current;

  useEffect(() => {
    if (!dirty) return;
    timer.current = setTimeout(() => void save(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer.current);
  }, [json, dirty, save]);

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty && status !== "saving") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, status]);

  // Leaving the editor inside the app: save what is pending straight away.
  useEffect(() => () => void save(), [save]);

  /** `dirty`: there are changes not saved yet (a save is due shortly). */
  return { status, dirty, error, retry: save };
}
