/**
 * The AI chat API (POST /api/chat on the same origin).
 *
 * The API uses a flat field model: a term is a number of years, or null for
 * "until terminated" / "perpetual". These helpers convert it to and from the
 * form data that the NDA document is built from.
 */

import { z } from "zod";
import { todayIso, type NdaFormData } from "./nda";

export type ChatMessage = { role: "user" | "assistant"; content: string };

/** The first message, shown without calling the API. */
export const GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Hi! I’ll help you prepare a Mutual Non-Disclosure Agreement. To start, which two companies are entering into the NDA?",
};

/** Limits enforced by the API; keep in step with backend/app/schemas/chat.py. */
export const MAX_MESSAGES = 60;
export const MAX_MESSAGE_LENGTH = 4000;

const partySchema = z.object({
  company: z.string(),
  name: z.string(),
  title: z.string(),
  noticeAddress: z.string(),
});

const apiFieldsSchema = z.object({
  purpose: z.string(),
  effectiveDate: z.string(),
  mndaTermYears: z.number().int().nullable(),
  confidentialityTermYears: z.number().int().nullable(),
  governingLaw: z.string(),
  jurisdiction: z.string(),
  modifications: z.string(),
  party1: partySchema,
  party2: partySchema,
});

const chatTurnSchema = z.object({ reply: z.string(), fields: apiFieldsSchema });

export type ApiFields = z.infer<typeof apiFieldsSchema>;

/** Only the two terms differ between the form data and the API fields. */
export function toApiFields({ mndaTerm, confidentialityTerm, ...rest }: NdaFormData): ApiFields {
  return {
    ...rest,
    mndaTermYears: mndaTerm.kind === "expires" ? mndaTerm.years : null,
    confidentialityTermYears: confidentialityTerm.kind === "years" ? confidentialityTerm.years : null,
  };
}

export function fromApiFields({
  mndaTermYears,
  confidentialityTermYears,
  ...rest
}: ApiFields): NdaFormData {
  return {
    ...rest,
    mndaTerm:
      mndaTermYears === null
        ? { kind: "until-terminated" }
        : { kind: "expires", years: mndaTermYears },
    confidentialityTerm:
      confidentialityTermYears === null
        ? { kind: "perpetual" }
        : { kind: "years", years: confidentialityTermYears },
  };
}

/** A failed chat turn, with a message fit to show the user. */
export class ChatError extends Error {}

/**
 * Send the conversation and the current fields. Resolves to the assistant's
 * reply and the updated form data. Only the most recent messages are sent:
 * the fields carry what was agreed earlier.
 */
export async function sendChat(
  messages: ChatMessage[],
  data: NdaFormData,
): Promise<{ reply: string; data: NdaFormData }> {
  let response: Response;
  try {
    response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: messages.slice(-MAX_MESSAGES),
        fields: toApiFields(data),
        today: todayIso(),
      }),
    });
  } catch {
    throw new ChatError("Couldn’t reach Prelegal. Check your connection and try again.");
  }
  if (response.status === 503) {
    throw new ChatError("The AI chat isn’t set up: OPENROUTER_API_KEY is missing.");
  }
  if (!response.ok) {
    throw new ChatError("The AI assistant isn’t available right now. Please try again.");
  }
  const turn = chatTurnSchema.safeParse(await response.json().catch(() => null));
  if (!turn.success) {
    throw new ChatError("The AI assistant sent an unexpected answer. Please try again.");
  }
  return { reply: turn.data.reply, data: fromApiFields(turn.data.fields) };
}
