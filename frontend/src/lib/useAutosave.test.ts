// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonResponse, routeFetch, type Request } from "@/test/http";
import type { DraftContent } from "./drafts";
import { AUTOSAVE_DELAY_MS, useAutosave } from "./useAutosave";

const content = (company: string): DraftContent => ({
  documentId: "mutual-nda",
  fields: { party1Company: company },
  messages: [{ role: "assistant", content: "Hi" }],
});

function draft(request: Request, id = 7) {
  return jsonResponse({
    id,
    ...(request.body as DraftContent),
    title: "t",
    updatedAt: "2026-12-05T10:00:00Z",
    createdAt: "2026-12-05T10:00:00Z",
  });
}

type Props = { content: DraftContent | null; draftId: number | null; savedContent: DraftContent | null };

function setup(props: Props, handle: (request: Request) => Response | Promise<Response> = draft) {
  const backend = routeFetch(handle);
  const onCreated = vi.fn();
  const onUnauthorized = vi.fn();
  const hook = renderHook((p: Props) => useAutosave({ ...p, onCreated, onUnauthorized }), {
    initialProps: props,
  });
  return { ...backend, ...hook, onCreated, onUnauthorized };
}

/** Let the debounce run out and the save finish. */
async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
  });
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useAutosave", () => {
  it("saves nothing until there is something to save", async () => {
    const { requests, result } = setup({ content: null, draftId: null, savedContent: null });
    await settle();
    expect(requests).toEqual([]);
    expect(result.current.status).toBe("idle");
  });

  it("creates the draft once, then updates it", async () => {
    const { requests, result, rerender, onCreated } = setup({
      content: content("Acme"),
      draftId: null,
      savedContent: null,
    });
    expect(result.current.dirty).toBe(true);

    await settle();
    expect(requests.map((r) => `${r.method} ${r.path}`)).toEqual(["POST /api/drafts"]);
    expect(onCreated).toHaveBeenCalledWith(7);
    expect(result.current).toMatchObject({ status: "saved", dirty: false });

    rerender({ content: content("Acme Inc"), draftId: null, savedContent: null });
    await settle();
    expect(requests.map((r) => `${r.method} ${r.path}`)).toEqual(["POST /api/drafts", "PUT /api/drafts/7"]);
    expect((requests[1].body as DraftContent).fields.party1Company).toBe("Acme Inc");
  });

  it("waits for changes to stop, then saves once", async () => {
    const { requests, rerender } = setup({ content: content("A"), draftId: 3, savedContent: null });
    for (const name of ["Ac", "Acm", "Acme"]) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS / 2);
      });
      rerender({ content: content(name), draftId: 3, savedContent: null });
    }
    await settle();
    expect(requests).toHaveLength(1);
    expect((requests[0].body as DraftContent).fields.party1Company).toBe("Acme");
  });

  it("does not save the content it was opened with", async () => {
    const { requests } = setup({ content: content("Acme"), draftId: 3, savedContent: content("Acme") });
    await settle();
    expect(requests).toEqual([]);
  });

  it("saves a change made during a save once that save is done, without a second draft", async () => {
    let finish: () => void = () => {};
    const { requests, rerender } = setup(
      { content: content("Acme"), draftId: null, savedContent: null },
      (request) =>
        request.method === "POST"
          ? new Promise<Response>((resolve) => (finish = () => resolve(draft(request))))
          : draft(request),
    );
    await settle(); // the POST is now pending

    rerender({ content: content("Globex"), draftId: null, savedContent: null });
    await settle(); // its debounce runs out while the POST is pending
    await act(async () => {
      finish();
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(requests.map((r) => r.method)).toEqual(["POST", "PUT"]);
    expect((requests[1].body as DraftContent).fields.party1Company).toBe("Globex");
  });

  it("reports a failed save and saves again on retry", async () => {
    let fail = true;
    const { result, requests } = setup({ content: content("Acme"), draftId: 3, savedContent: null }, (request) =>
      fail ? jsonResponse({}, 500) : draft(request, 3),
    );
    await settle();
    expect(result.current.status).toBe("error");
    expect(result.current.error).toMatch(/Couldn’t save/);

    fail = false;
    await act(async () => {
      await result.current.retry();
    });
    expect(result.current.status).toBe("saved");
    expect(requests).toHaveLength(2);
  });

  it("reports an ended session", async () => {
    const { result, onUnauthorized } = setup(
      { content: content("Acme"), draftId: 3, savedContent: null },
      () => jsonResponse({}, 401),
    );
    await settle();
    expect(onUnauthorized).toHaveBeenCalled();
    expect(result.current.error).toMatch(/sign in again/);
  });
});
