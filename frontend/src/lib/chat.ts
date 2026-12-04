/**
 * The AI chat API (POST /api/chat on the same origin). Each turn sends the
 * conversation, the chosen document (or null) and its field values, and gets
 * back the reply, the document and the updated values.
 */

import { z } from "zod";
import { apiFetch } from "./api";
import type { Fields } from "./catalog";
import { todayIso } from "./document";

export type ChatMessage = { role: "user" | "assistant"; content: string };

/** The first message, shown without calling the API. */
export const GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Hi! I can help you draft a legal agreement from Common Paper’s standard templates, such as a Mutual NDA, a Cloud Service Agreement or a Data Processing Agreement. What would you like to put in place?",
};

/** Limits enforced by the API; keep in step with backend/app/schemas/chat.py. */
export const MAX_MESSAGES = 60;
export const MAX_MESSAGE_LENGTH = 4000;
/** Characters across all messages and field values in one request. */
export const MAX_REQUEST_TEXT = 30000;

const textLength = (texts: string[]) => texts.reduce((sum, text) => sum + text.length, 0);

/**
 * The most recent messages that fit the API's limits alongside the fields.
 * The fields carry what was agreed earlier, so older messages can go.
 */
export function recentMessages(messages: ChatMessage[], fields: Fields): ChatMessage[] {
  const recent = messages.slice(-MAX_MESSAGES);
  let budget = MAX_REQUEST_TEXT - textLength(Object.values(fields));
  let start = recent.length;
  while (start > 0 && budget - recent[start - 1].content.length >= 0) {
    start -= 1;
    budget -= recent[start].content.length;
  }
  // Always send the newest message; the API reports it if it can't fit.
  return recent.slice(Math.min(start, recent.length - 1));
}

const chatResponseSchema = z.object({
  reply: z.string(),
  documentId: z.string().nullable(),
  fields: z.record(z.string(), z.string()),
});

export type ChatState = { documentId: string | null; fields: Fields };

/**
 * Send the conversation and the current state. Resolves to the assistant's
 * reply and the new state; failures throw an `ApiError` with a message fit to
 * show the user. Only the most recent messages are sent (see `recentMessages`).
 */
export function sendChat(
  messages: ChatMessage[],
  state: ChatState,
): Promise<{ reply: string } & ChatState> {
  return apiFetch("/api/chat", chatResponseSchema, {
    method: "POST",
    body: {
      messages: recentMessages(messages, state.fields),
      documentId: state.documentId,
      fields: state.fields,
      today: todayIso(),
    },
    messages: { 503: "The AI chat isn’t set up: OPENROUTER_API_KEY is missing." },
    fallback: "The AI assistant isn’t available right now. Please try again.",
  });
}
