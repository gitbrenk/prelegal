// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DraftContent } from "@/lib/drafts";
import { testDocuments as documents } from "@/test/documents";
import { jsonResponse, router, signedInFetch, type Request } from "@/test/http";
import { AuthProvider } from "./auth/AuthProvider";
import { DraftEditor } from "./DraftEditor";

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({ useRouter: () => router, useSearchParams: () => search }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  search = new URLSearchParams();
});

const SAVED = {
  id: 7,
  documentId: "mutual-nda",
  title: "Mutual NDA: Acme",
  createdAt: "2026-12-05T10:00:00Z",
  updatedAt: "2026-12-05T10:00:00Z",
  fields: { party1Company: "Acme Inc", purpose: "Partnership talks" },
  messages: [
    { role: "assistant", content: "Hi! What do you need?" },
    { role: "user", content: "An NDA with Acme" },
    { role: "assistant", content: "Who signs for Acme?" },
  ],
};

function backend(
  extra: (request: Request) => Response | Promise<Response> | undefined = () => undefined,
) {
  return signedInFetch((request) => {
    const answer = extra(request);
    if (answer) return answer;
    const body = request.body as DraftContent | undefined;
    return jsonResponse({ ...SAVED, ...body, id: 9 });
  });
}

function renderEditor() {
  render(
    <AuthProvider>
      <DraftEditor documents={documents} />
    </AuthProvider>,
  );
}

describe("DraftEditor", () => {
  it("reopens a saved document with its conversation", async () => {
    search = new URLSearchParams("id=7");
    const { requests } = backend((request) => (request.method === "GET" ? jsonResponse(SAVED) : undefined));

    renderEditor();

    expect(await screen.findByText("Who signs for Acme?")).toBeTruthy();
    expect(screen.getByText("An NDA with Acme")).toBeTruthy();
    expect(screen.getByRole("article", { name: "Mutual Non-Disclosure Agreement preview" })).toBeTruthy();
    expect(screen.getByText("Partnership talks")).toBeTruthy();
    expect(screen.getByText("All changes saved")).toBeTruthy();
    expect(requests.filter((r) => r.path.startsWith("/api/drafts")).map((r) => r.method)).toEqual(["GET"]);
  });

  it("says when a document can't be found", async () => {
    search = new URLSearchParams("id=99");
    backend(() => jsonResponse({}, 404));

    renderEditor();

    expect((await screen.findByRole("alert")).textContent).toMatch(/no longer exists/);
    expect(screen.getByRole("link", { name: "Back to my documents" })).toBeTruthy();
  });

  it("saves a new document once one is chosen, and points the URL at it", async () => {
    const user = userEvent.setup();
    const replaceState = vi.spyOn(window.history, "replaceState");
    const { requests } = backend();

    renderEditor();
    expect(await screen.findByText("Saved once you choose a document")).toBeTruthy();
    await user.selectOptions(screen.getByLabelText("Document"), "pilot-agreement");

    expect(await screen.findByText("Saved", {}, { timeout: 3000 })).toBeTruthy();
    const saves = requests.filter((r) => r.path.startsWith("/api/drafts"));
    expect(saves).toHaveLength(1);
    expect(saves[0]).toMatchObject({ method: "POST", path: "/api/drafts" });
    expect((saves[0].body as DraftContent).documentId).toBe("pilot-agreement");
    expect(replaceState).toHaveBeenCalledWith(null, "", "/draft/?id=9");
    await act(async () => {});
  });
});

describe("DraftEditor, leaving a new document", () => {
  it("does not point the URL at a draft first saved after the editor closed", async () => {
    const user = userEvent.setup();
    const replaceState = vi.spyOn(window.history, "replaceState");
    let finish: () => void = () => {};
    backend((request) =>
      request.method === "POST"
        ? new Promise<Response>((resolve) => (finish = () => resolve(jsonResponse({ ...SAVED, id: 9 }))))
        : undefined,
    );
    const view = render(
      <AuthProvider>
        <DraftEditor documents={documents} />
      </AuthProvider>,
    );
    await user.selectOptions(await screen.findByLabelText("Document"), "pilot-agreement");
    await screen.findByText("Saving…", {}, { timeout: 3000 });

    view.unmount(); // e.g. the user went back to their documents
    await act(async () => finish());

    expect(replaceState).not.toHaveBeenCalled();
  });
});
