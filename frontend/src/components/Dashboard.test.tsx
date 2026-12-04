// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testDocuments as documents } from "@/test/documents";
import { jsonResponse, router, signedInFetch } from "@/test/http";
import { AuthProvider } from "./auth/AuthProvider";
import { Dashboard, timeAgo } from "./Dashboard";

vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const NDA = { id: 7, documentId: "mutual-nda", title: "Mutual NDA: Acme", updatedAt: new Date().toISOString() };
const PILOT = { id: 8, documentId: "pilot-agreement", title: "Pilot: Globex", updatedAt: "2026-01-01T00:00:00Z" };

function renderDashboard(drafts: unknown[], onDelete: () => Response = () => new Response(null, { status: 204 })) {
  const backend = signedInFetch(({ method }) => {
    if (method === "DELETE") return onDelete();
    return jsonResponse(drafts);
  });
  render(
    <AuthProvider>
      <Dashboard documents={documents} />
    </AuthProvider>,
  );
  return backend;
}

describe("Dashboard", () => {
  it("lists the user's documents with their type", async () => {
    renderDashboard([NDA, PILOT]);

    const list = await screen.findByRole("list", { name: "Documents" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByRole("link", { name: "Mutual NDA: Acme" }).getAttribute("href")).toMatch(/^\/draft\/?\?id=7$/);
    expect(within(items[0]).getByText("Mutual Non-Disclosure Agreement")).toBeTruthy();
    expect(within(items[1]).getByText("Pilot Agreement")).toBeTruthy();
  });

  it("invites the user to draft their first document", async () => {
    renderDashboard([]);
    expect(await screen.findByText("No documents yet")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Draft your first agreement" }).getAttribute("href")).toMatch(/^\/draft\/?$/);
  });

  it("deletes a document after confirmation", async () => {
    const user = userEvent.setup();
    const { requests } = renderDashboard([NDA, PILOT]);

    await user.click(await screen.findByRole("button", { name: "Delete Mutual NDA: Acme" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(screen.queryByText("Mutual NDA: Acme")).toBeNull();
    expect(requests.at(-1)).toMatchObject({ method: "DELETE", path: "/api/drafts/7" });
  });

  it("puts a document back if deleting it fails", async () => {
    const user = userEvent.setup();
    renderDashboard([NDA], () => jsonResponse({}, 500));

    await user.click(await screen.findByRole("button", { name: "Delete Mutual NDA: Acme" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/Couldn’t delete/);
    expect(screen.getByText("Mutual NDA: Acme")).toBeTruthy();
  });

  it("offers to try again when the list can't be loaded", async () => {
    signedInFetch(() => jsonResponse({}, 500));
    render(
      <AuthProvider>
        <Dashboard documents={documents} />
      </AuthProvider>,
    );
    expect((await screen.findByRole("alert")).textContent).toMatch(/Couldn’t load your documents/);
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

describe("timeAgo", () => {
  it("describes how long ago a time was", () => {
    const now = Date.parse("2026-12-05T12:00:00Z");
    expect(timeAgo("2026-12-05T11:59:30Z", now)).toBe("30 seconds ago");
    expect(timeAgo("2026-12-05T09:00:00Z", now)).toBe("3 hours ago");
    expect(timeAgo("2026-12-04T12:00:00Z", now)).toBe("yesterday");
  });
});
