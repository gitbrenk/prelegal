import { afterEach, describe, expect, it, vi } from "vitest";
import { jsonResponse, routeFetch, stubFetch } from "@/test/http";
import { createDraft, deleteDraft, getDraft, listDrafts, MAX_DRAFT_MESSAGES, updateDraft } from "./drafts";

afterEach(() => vi.unstubAllGlobals());

const DRAFT = {
  id: 7,
  documentId: "mutual-nda",
  title: "Mutual NDA: Acme",
  updatedAt: "2026-12-05T10:00:00Z",
  createdAt: "2026-12-05T09:00:00Z",
  fields: { party1Company: "Acme" },
  messages: [{ role: "assistant", content: "Hi" }],
};
const CONTENT = { documentId: "mutual-nda", fields: { party1Company: "Acme" }, messages: DRAFT.messages as never };

describe("drafts", () => {
  it("lists, opens and deletes drafts", async () => {
    const fetchMock = stubFetch(jsonResponse([DRAFT]));
    expect(await listDrafts()).toEqual([
      { id: 7, documentId: "mutual-nda", title: "Mutual NDA: Acme", updatedAt: DRAFT.updatedAt },
    ]);

    stubFetch(jsonResponse(DRAFT));
    expect(await getDraft(7)).toEqual(DRAFT);

    const deleted = stubFetch(new Response(null, { status: 204 }));
    await deleteDraft(7);
    expect(deleted.mock.calls[0][0]).toBe("/api/drafts/7");
    expect(deleted.mock.calls[0][1]?.method).toBe("DELETE");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/drafts");
  });

  it("creates and updates drafts, keeping only the most recent messages", async () => {
    const { fetchMock } = routeFetch(() => jsonResponse(DRAFT));
    const messages = Array.from({ length: MAX_DRAFT_MESSAGES + 5 }, (_, i) => ({
      role: "user" as const,
      content: String(i),
    }));

    await createDraft({ ...CONTENT, messages });
    await updateDraft(7, CONTENT);

    const [created, updated] = fetchMock.mock.calls;
    expect(created[0]).toBe("/api/drafts");
    expect(created[1]?.method).toBe("POST");
    const sent = JSON.parse(String(created[1]?.body));
    expect(sent.messages).toHaveLength(MAX_DRAFT_MESSAGES);
    expect(sent.messages.at(-1).content).toBe(String(MAX_DRAFT_MESSAGES + 4));
    expect(updated[0]).toBe("/api/drafts/7");
    expect(updated[1]?.method).toBe("PUT");
  });

  it.each([
    [401, /sign in again/],
    [404, /no longer exists/],
    [500, /Couldn’t open/],
  ])("explains a failed request (%i)", async (status, message) => {
    stubFetch(jsonResponse({}, status));
    await expect(getDraft(7)).rejects.toThrow(message);
  });

  it("rejects an unexpected answer", async () => {
    stubFetch(jsonResponse([{ id: "seven" }]));
    await expect(listDrafts()).rejects.toThrow(/unexpected answer/);
  });
});
