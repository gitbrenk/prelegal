// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testDocuments as documents } from "@/test/documents";
import { jsonResponse, stubFetch } from "@/test/http";
import { DocumentCreator } from "./DocumentCreator";


afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function picker() {
  return screen.getByLabelText("Document") as HTMLSelectElement;
}

describe("DocumentCreator", () => {
  it("lists every document until one is chosen", () => {
    render(<DocumentCreator documents={documents} />);
    expect(picker().value).toBe("");
    expect(screen.getByText("Software License Agreement", { selector: "span" })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Download PDF" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows the chosen document, keeping shared values when switching", async () => {
    const user = userEvent.setup();
    stubFetch(
      jsonResponse({
        reply: "Noted.",
        documentId: "mutual-nda",
        fields: { party1Company: "Acme Inc", purpose: "Partnership talks" },
      }),
    );
    render(<DocumentCreator documents={documents} />);

    // The chat chooses the Mutual NDA…
    await user.type(screen.getByLabelText("Message"), "An NDA for Acme Inc{Enter}");
    expect(await screen.findByRole("article", { name: "Mutual Non-Disclosure Agreement preview" })).toBeTruthy();
    expect(picker().value).toBe("mutual-nda");
    expect(screen.getByText("Partnership talks")).toBeTruthy();

    // …then the user switches to a Pilot Agreement with the picker.
    await user.selectOptions(picker(), "pilot-agreement");
    expect(screen.getByRole("article", { name: "Pilot Agreement preview" })).toBeTruthy();
    expect(screen.getAllByText("Acme Inc").length).toBeGreaterThan(0);
    expect(screen.queryByText("Partnership talks")).toBeNull();
    expect(screen.getByText("[Pilot Period]")).toBeTruthy();
  });

  it("locks the document choice while a reply is pending", async () => {
    const user = userEvent.setup();
    let answer: (response: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(() => new Promise<Response>((resolve) => (answer = resolve))),
    );
    render(<DocumentCreator documents={documents} />);

    await user.type(screen.getByLabelText("Message"), "An NDA please{Enter}");
    expect(picker().disabled).toBe(true);

    answer(jsonResponse({ reply: "Sure.", documentId: "mutual-nda", fields: {} }));
    await screen.findByText("Sure.");
    expect(picker().disabled).toBe(false);
    expect(picker().value).toBe("mutual-nda");
  });
});
