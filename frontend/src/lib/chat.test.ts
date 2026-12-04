import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatError, fromApiFields, MAX_MESSAGES, sendChat, toApiFields, type ApiFields } from "./chat";
import { defaultFormData, todayIso, type NdaFormData } from "./nda";
import { jsonResponse, stubFetch } from "@/test/http";

const filled: NdaFormData = {
  ...defaultFormData(),
  effectiveDate: "2026-12-04",
  governingLaw: "Delaware",
  party1: { company: "Acme Inc", name: "Jane Doe", title: "CEO", noticeAddress: "legal@acme.test" },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("toApiFields / fromApiFields", () => {
  it("maps terms with years to numbers", () => {
    const fields = toApiFields(filled);
    expect(fields.mndaTermYears).toBe(1);
    expect(fields.confidentialityTermYears).toBe(1);
    expect(fields.party1.noticeAddress).toBe("legal@acme.test");
  });

  it("maps open-ended terms to null", () => {
    const fields = toApiFields({
      ...filled,
      mndaTerm: { kind: "until-terminated" },
      confidentialityTerm: { kind: "perpetual" },
    });
    expect(fields.mndaTermYears).toBeNull();
    expect(fields.confidentialityTermYears).toBeNull();
  });

  it("round-trips form data", () => {
    const data: NdaFormData = {
      ...filled,
      mndaTerm: { kind: "until-terminated" },
      confidentialityTerm: { kind: "years", years: 5 },
    };
    expect(fromApiFields(toApiFields(data))).toEqual(data);
  });
});

describe("sendChat", () => {
  const messages = [{ role: "user" as const, content: "Acme Inc and Globex" }];

  it("posts the conversation and fields, and returns the reply and form data", async () => {
    const fields: ApiFields = { ...toApiFields(filled), mndaTermYears: null };
    const fetchMock = stubFetch(jsonResponse({ reply: "Thanks!", fields }));

    const turn = await sendChat(messages, filled);

    expect(turn.reply).toBe("Thanks!");
    expect(turn.data.mndaTerm).toEqual({ kind: "until-terminated" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/chat");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      messages,
      fields: toApiFields(filled),
      today: todayIso(),
    });
  });

  it("sends only the most recent messages", async () => {
    const fetchMock = stubFetch(jsonResponse({ reply: "Ok", fields: toApiFields(filled) }));
    const long = Array.from({ length: MAX_MESSAGES + 5 }, (_, i) => ({
      role: "user" as const,
      content: `message ${i}`,
    }));

    await sendChat(long, filled);

    const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).messages;
    expect(sent).toHaveLength(MAX_MESSAGES);
    expect(sent.at(-1).content).toBe(`message ${MAX_MESSAGES + 4}`);
  });

  it.each([
    ["the key is missing", jsonResponse({ detail: "x" }, 503), /OPENROUTER_API_KEY/],
    ["the AI call fails", jsonResponse({ detail: "x" }, 502), /isn’t available/],
    ["the answer is malformed", jsonResponse({ reply: "Hi" }), /unexpected answer/],
    ["the network fails", new TypeError("Failed to fetch"), /Couldn’t reach/],
  ])("throws a ChatError when %s", async (_, response, message) => {
    stubFetch(response);
    const result = sendChat(messages, filled);
    await expect(result).rejects.toBeInstanceOf(ChatError);
    await expect(result).rejects.toThrow(message);
  });
});
