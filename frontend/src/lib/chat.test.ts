import { afterEach, describe, expect, it, vi } from "vitest";
import { jsonResponse, stubFetch } from "@/test/http";
import { ApiError } from "./api";
import {
  MAX_MESSAGE_LENGTH,
  MAX_MESSAGES,
  MAX_REQUEST_TEXT,
  recentMessages,
  sendChat,
  type ChatMessage,
  type ChatState,
} from "./chat";
import { todayIso } from "./document";

const state: ChatState = { documentId: "mutual-nda", fields: { party1Company: "Acme" } };
const messages = [{ role: "user" as const, content: "Acme Inc and Globex" }];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("recentMessages", () => {
  const message = (content: string): ChatMessage => ({ role: "user", content });

  it("keeps a short conversation as it is", () => {
    const messages = [message("a"), message("b")];
    expect(recentMessages(messages, { purpose: "x" })).toEqual(messages);
  });

  it("drops the oldest messages to fit the size limit alongside the fields", () => {
    const long = Array.from({ length: 10 }, (_, i) => message(`${i}`.repeat(MAX_MESSAGE_LENGTH)));
    const fields = { purpose: "x".repeat(4000) };

    const sent = recentMessages(long, fields);

    const total = sent.reduce((sum, m) => sum + m.content.length, 0) + 4000;
    expect(total).toBeLessThanOrEqual(MAX_REQUEST_TEXT);
    expect(sent.at(-1)).toBe(long.at(-1));
    expect(sent).toHaveLength(6);
  });

  it("always sends the newest message", () => {
    const newest = message("x".repeat(MAX_MESSAGE_LENGTH));
    expect(recentMessages([message("old"), newest], { a: "y".repeat(MAX_REQUEST_TEXT) })).toEqual([
      newest,
    ]);
  });
});

describe("sendChat", () => {
  it("posts the conversation, document and fields, and returns the new state", async () => {
    const answer = { reply: "Thanks!", documentId: "mutual-nda", fields: { party2Company: "Globex" } };
    const fetchMock = stubFetch(jsonResponse(answer));

    expect(await sendChat(messages, state)).toEqual(answer);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/chat");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      messages,
      documentId: "mutual-nda",
      fields: { party1Company: "Acme" },
      today: todayIso(),
    });
  });

  it("sends only the most recent messages", async () => {
    const fetchMock = stubFetch(jsonResponse({ reply: "Ok", documentId: null, fields: {} }));
    const long = Array.from({ length: MAX_MESSAGES + 5 }, (_, i) => ({
      role: "user" as const,
      content: `message ${i}`,
    }));

    await sendChat(long, state);

    const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).messages;
    expect(sent).toHaveLength(MAX_MESSAGES);
    expect(sent.at(-1).content).toBe(`message ${MAX_MESSAGES + 4}`);
  });

  it.each([
    ["the key is missing", jsonResponse({ detail: "x" }, 503), /OPENROUTER_API_KEY/],
    ["the AI call fails", jsonResponse({ detail: "x" }, 502), /isn’t available/],
    ["the answer is malformed", jsonResponse({ reply: "Hi", fields: {} }), /unexpected answer/],
    ["a field is not text", jsonResponse({ reply: "Hi", documentId: null, fields: { a: 1 } }), /unexpected/],
    ["the network fails", new TypeError("Failed to fetch"), /Couldn’t reach/],
  ])("throws an ApiError when %s", async (_, response, message) => {
    stubFetch(response);
    const result = sendChat(messages, state);
    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toThrow(message);
  });
});
