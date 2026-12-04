/** A signed-in user's saved documents (the backend's /api/drafts). */

import { z } from "zod";
import { apiFetch } from "./api";
import type { ChatMessage } from "./chat";
import type { Fields } from "./catalog";

/** Limit enforced by the API; keep in step with backend/app/schemas/drafts.py. */
export const MAX_DRAFT_MESSAGES = 200;

/** What a draft holds: the document, its field values and the chat so far. */
export type DraftContent = { documentId: string; fields: Fields; messages: ChatMessage[] };

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

const draftSummarySchema = z.object({
  id: z.number(),
  documentId: z.string(),
  title: z.string(),
  updatedAt: z.string(),
});

const draftSchema = draftSummarySchema.extend({
  fields: z.record(z.string(), z.string()),
  messages: z.array(messageSchema),
  createdAt: z.string(),
});

export type DraftSummary = z.infer<typeof draftSummarySchema>;
export type Draft = z.infer<typeof draftSchema>;

const NOT_FOUND = "This document no longer exists.";

function payload(content: DraftContent): DraftContent {
  return { ...content, messages: content.messages.slice(-MAX_DRAFT_MESSAGES) };
}

export function listDrafts(): Promise<DraftSummary[]> {
  return apiFetch("/api/drafts", z.array(draftSummarySchema), {
    fallback: "Couldn’t load your documents. Please try again.",
  });
}

export function getDraft(id: number): Promise<Draft> {
  return apiFetch(`/api/drafts/${id}`, draftSchema, {
    messages: { 404: NOT_FOUND },
    fallback: "Couldn’t open this document. Please try again.",
  });
}

export function createDraft(content: DraftContent): Promise<Draft> {
  return apiFetch("/api/drafts", draftSchema, {
    method: "POST",
    body: payload(content),
    messages: { 409: "You have the most documents allowed. Delete one to save a new one." },
    fallback: "Couldn’t save. Please try again.",
  });
}

export function updateDraft(id: number, content: DraftContent): Promise<Draft> {
  return apiFetch(`/api/drafts/${id}`, draftSchema, {
    method: "PUT",
    body: payload(content),
    messages: { 404: NOT_FOUND },
    fallback: "Couldn’t save. Please try again.",
  });
}

export function deleteDraft(id: number): Promise<void> {
  return apiFetch(`/api/drafts/${id}`, null, {
    method: "DELETE",
    messages: { 404: NOT_FOUND },
    fallback: "Couldn’t delete this document. Please try again.",
  });
}
