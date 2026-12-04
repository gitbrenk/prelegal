// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GREETING, type ChatMessage, type ChatState } from "@/lib/chat";
import { jsonResponse } from "@/test/http";
import { Chat } from "./Chat";

const START: ChatState = { documentId: null, fields: {} };

/** The chat, with its conversation kept the way the editor keeps it. */
function Harness(props: { onChange: (state: ChatState) => void; onSessionEnded: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  return <Chat messages={messages} onMessagesChange={setMessages} state={START} {...props} />;
}

function setup(response: Response | Promise<Response>) {
  const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(response));
  vi.stubGlobal("fetch", fetchMock);
  const onChange = vi.fn<(state: ChatState) => void>();
  const onSessionEnded = vi.fn<() => void>();
  render(<Harness onChange={onChange} onSessionEnded={onSessionEnded} />);
  return { fetchMock, onChange, onSessionEnded, user: userEvent.setup() };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Chat", () => {
  it("starts with the greeting", () => {
    setup(jsonResponse({}));
    expect(screen.getByText(GREETING.content)).toBeTruthy();
  });

  it("sends a message, shows the reply and passes on the new document and fields", async () => {
    const { fetchMock, onChange, user } = setup(
      jsonResponse({
        reply: "A Mutual NDA it is. Who signs for Acme?",
        documentId: "mutual-nda",
        fields: { party1Company: "Acme Inc" },
      }),
    );

    await user.type(screen.getByLabelText("Message"), "An NDA with Acme Inc{Enter}");

    expect(await screen.findByText("A Mutual NDA it is. Who signs for Acme?")).toBeTruthy();
    expect(screen.getByText("An NDA with Acme Inc")).toBeTruthy();
    expect(onChange).toHaveBeenCalledWith({
      documentId: "mutual-nda",
      fields: { party1Company: "Acme Inc" },
    });
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.messages).toEqual([GREETING, { role: "user", content: "An NDA with Acme Inc" }]);
    expect(body.documentId).toBeNull();
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("");
  });

  it("does not send an empty message", async () => {
    const { fetchMock, user } = setup(jsonResponse({}));
    await user.type(screen.getByLabelText("Message"), "   {Enter}");
    expect(fetchMock).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Send" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows an error and gives the message back when the chat fails", async () => {
    const { onChange, user } = setup(jsonResponse({ detail: "down" }, 502));

    await user.type(screen.getByLabelText("Message"), "Acme Inc{Enter}");

    expect((await screen.findByRole("alert")).textContent).toMatch(/isn’t available/);
    await waitFor(() =>
      expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Acme Inc"),
    );
    expect(screen.queryAllByText("Acme Inc", { selector: "p" })).toHaveLength(0);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("reports an ended session", async () => {
    const { onSessionEnded, user } = setup(jsonResponse({ detail: "Not signed in" }, 401));

    await user.type(screen.getByLabelText("Message"), "Hello{Enter}");

    expect((await screen.findByRole("alert")).textContent).toMatch(/sign in again/);
    expect(onSessionEnded).toHaveBeenCalled();
  });

  it("keeps a message typed while a failed request was pending", async () => {
    let fail: (response: Response) => void = () => {};
    const { user } = setup(new Promise<Response>((resolve) => (fail = resolve)));
    const input = screen.getByLabelText("Message") as HTMLTextAreaElement;

    await user.type(input, "Acme Inc{Enter}");
    await user.type(input, "Globex Corp");
    fail(jsonResponse({ detail: "down" }, 502));

    await screen.findByRole("alert");
    expect(input.value).toBe("Globex Corp");
  });
});
