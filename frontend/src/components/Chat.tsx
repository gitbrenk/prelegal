"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ApiError } from "@/lib/api";
import {
  MAX_MESSAGE_LENGTH,
  sendChat,
  type ChatMessage,
  type ChatState,
} from "@/lib/chat";
import { Button } from "./ui/Button";
import { CARD_CLASS } from "./ui/Card";

function Bubble({ message }: { message: ChatMessage }) {
  const fromUser = message.role === "user";
  return (
    <li className={`flex ${fromUser ? "justify-end" : "justify-start"}`}>
      <p
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
          fromUser ? "rounded-br-md bg-indigo-600 text-white" : "rounded-bl-md bg-slate-100 text-slate-900"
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
 * go to `onChange`, and the conversation to `onMessagesChange` (the page keeps
 * it, so it can be saved). `onSendingChange` reports when a reply is pending,
 * so the page can stop other changes to the state that the reply would
 * overwrite. `onSessionEnded` is called when the server no longer knows the
 * user's session.
 */
export function Chat({
  messages,
  onMessagesChange,
  state,
  onChange,
  onSendingChange,
  onSessionEnded,
}: {
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  state: ChatState;
  onChange: (state: ChatState) => void;
  onSendingChange?: (sending: boolean) => void;
  onSessionEnded?: () => void;
}) {
  const setMessages = onMessagesChange;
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
      if (caught instanceof ApiError && caught.status === 401) onSessionEnded?.();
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
    <div className={`${CARD_CLASS} flex h-[36rem] flex-col overflow-hidden lg:h-[calc(100vh-12rem)] lg:min-h-[28rem]`}>
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
        <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />
        <h2 className="text-sm font-semibold text-slate-900">Drafting assistant</h2>
      </div>
      <ol aria-label="Conversation" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((message, i) => (
          <Bubble key={i} message={message} />
        ))}
        {sending && (
          <li role="status" className="flex items-center gap-2 text-sm text-slate-500">
            <span aria-hidden="true" className="flex gap-1">
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  className="size-1.5 animate-bounce rounded-full bg-slate-400 motion-reduce:animate-none"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </span>
            Assistant is typing…
          </li>
        )}
        <li ref={listEnd} aria-hidden="true" />
      </ol>

      <form onSubmit={handleSubmit} className="space-y-2 border-t border-slate-200 bg-slate-50/60 p-3">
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
            className="flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
          <Button type="submit" disabled={sending || !input.trim()}>
            Send
          </Button>
        </div>
        <p className="text-xs text-slate-400">Enter to send, Shift+Enter for a new line</p>
      </form>
    </div>
  );
}
