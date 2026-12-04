"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  GREETING,
  MAX_MESSAGE_LENGTH,
  sendChat,
  type ChatMessage,
  type ChatState,
} from "@/lib/chat";

function Bubble({ message }: { message: ChatMessage }) {
  const fromUser = message.role === "user";
  return (
    <li className={`flex ${fromUser ? "justify-end" : "justify-start"}`}>
      <p
        className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap ${
          fromUser ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-900"
        }`}
      >
        <span className="sr-only">{fromUser ? "You: " : "Assistant: "}</span>
        {message.content}
      </p>
    </li>
  );
}

/**
 * A chat with the AI assistant, which finds out which document the user needs
 * and fills in its fields from the answers. Each reply's document and fields
 * go to `onChange`. `onSendingChange` reports when a reply is pending, so the
 * page can stop other changes to the state that the reply would overwrite.
 */
export function Chat({
  state,
  onChange,
  onSendingChange,
}: {
  state: ChatState;
  onChange: (state: ChatState) => void;
  onSendingChange?: (sending: boolean) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listEnd = useRef<HTMLLIElement>(null);

  useEffect(() => {
    listEnd.current?.scrollIntoView?.({ block: "nearest" });
  }, [messages, sending]);

  async function send() {
    const content = input.trim();
    if (!content || sending) return;
    const conversation: ChatMessage[] = [...messages, { role: "user", content }];
    setMessages(conversation);
    setInput("");
    setError(null);
    setSending(true);
    onSendingChange?.(true);
    try {
      const { reply, ...next } = await sendChat(conversation, state);
      setMessages([...conversation, { role: "assistant", content: reply }]);
      onChange(next);
    } catch (caught) {
      // Take the message back so the user can send it again, unless they
      // have started typing another one meanwhile.
      setMessages(messages);
      setInput((current) => current || content);
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setSending(false);
      onSendingChange?.(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void send();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends; Shift+Enter starts a new line.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <div className="flex h-[36rem] flex-col rounded-lg border border-zinc-200 bg-white lg:h-[calc(100vh-14rem)] lg:min-h-[28rem]">
      <ol aria-label="Conversation" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((message, i) => (
          <Bubble key={i} message={message} />
        ))}
        {sending && (
          <li className="text-sm text-zinc-500" role="status">
            Assistant is typing…
          </li>
        )}
        <li ref={listEnd} aria-hidden="true" />
      </ol>

      <form onSubmit={handleSubmit} className="space-y-2 border-t border-zinc-200 p-3">
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex items-end gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Message
          </label>
          <textarea
            id="chat-input"
            rows={2}
            maxLength={MAX_MESSAGE_LENGTH}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your answer…"
            className="flex-1 resize-none rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 shadow-xs focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
