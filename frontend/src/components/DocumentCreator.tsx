"use client";

import { useEffect, useId, useState } from "react";
import { fieldsForDocument, type LoadedDocument } from "@/lib/catalog";
import { GREETING, type ChatMessage, type ChatState } from "@/lib/chat";
import { buildDocument, pdfFilename, type RenderedDocument } from "@/lib/document";
import { Chat } from "./Chat";
import { DraftBanner } from "./Disclaimer";
import { DocumentPreview } from "./DocumentPreview";
import { Button } from "./ui/Button";
import { CARD_CLASS } from "./ui/Card";
import { INPUT_CLASS } from "./ui/TextField";

async function downloadPdf(doc: RenderedDocument, filename: string) {
  // Loaded on demand: the PDF renderer is large and only needed on download.
  const [{ pdf }, { DocumentPdf }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("./DocumentPdf"),
  ]);
  const blob = await pdf(<DocumentPdf doc={doc} />).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Revoking straight away can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Shown in place of the preview until a document is chosen. */
function NoDocument({ documents }: { documents: LoadedDocument[] }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-600">
      <p className="mb-4 font-medium text-slate-900">
        Tell the assistant what you need, or choose a document above. Prelegal can draft:
      </p>
      <ul className="space-y-2">
        {documents.map(({ spec }) => (
          <li key={spec.id}>
            <span className="font-semibold text-slate-900">{spec.name}</span>: {spec.description}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The state of the editor: the document, its fields and the conversation. */
export type EditorContent = ChatState & { messages: ChatMessage[] };

const BLANK: EditorContent = { documentId: null, fields: {}, messages: [GREETING] };

/**
 * AI chat, document choice, live preview and PDF download. Changes go to
 * `onContentChange`, with `sending` set while a chat reply is pending (the
 * reply will change the content again). `status` is shown in the toolbar.
 */
export function DocumentCreator({
  documents,
  initial = BLANK,
  onContentChange,
  onSessionEnded,
  status,
}: {
  documents: LoadedDocument[];
  initial?: EditorContent;
  onContentChange?: (content: EditorContent, sending: boolean) => void;
  onSessionEnded?: () => void;
  status?: React.ReactNode;
}) {
  const pickerId = useId();
  const [state, setState] = useState<ChatState>({
    documentId: initial.documentId,
    fields: initial.fields,
  });
  const [messages, setMessages] = useState(initial.messages);
  const [pdfStatus, setPdfStatus] = useState<"idle" | "working" | "error">("idle");
  // While the chat waits for a reply, the document can't be changed: the reply
  // replaces the whole state and would undo the change.
  const [chatSending, setChatSending] = useState(false);

  useEffect(() => {
    onContentChange?.({ ...state, messages }, chatSending);
  }, [state, messages, chatSending, onContentChange]);

  const selected = documents.find(({ spec }) => spec.id === state.documentId);
  const doc = selected && buildDocument(selected, state.fields);

  function choose(documentId: string) {
    const next = documents.find(({ spec }) => spec.id === documentId);
    setState(
      next
        ? { documentId, fields: fieldsForDocument(next.spec, state.fields) }
        : { documentId: null, fields: {} },
    );
  }

  async function handleDownload() {
    if (!selected || !doc) return;
    setPdfStatus("working");
    try {
      await downloadPdf(doc, pdfFilename(selected, state.fields));
      setPdfStatus("idle");
    } catch (error) {
      console.error("Could not create the PDF", error);
      setPdfStatus("error");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <section aria-label="Chat with the assistant">
        <Chat
          messages={messages}
          onMessagesChange={setMessages}
          state={state}
          onChange={setState}
          onSendingChange={setChatSending}
          onSessionEnded={onSessionEnded}
        />
      </section>

      <section aria-label="Preview" className="min-w-0 space-y-4">
        <div className={`${CARD_CLASS} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <label htmlFor={pickerId} className="text-sm font-medium text-slate-700">
              Document
            </label>
            <select
              id={pickerId}
              value={state.documentId ?? ""}
              onChange={(e) => choose(e.target.value)}
              disabled={chatSending}
              className={`${INPUT_CLASS} w-auto max-w-full min-w-0 flex-1 sm:max-w-xs disabled:cursor-wait`}
            >
              <option value="">Choose a document…</option>
              {documents.map(({ spec }) => (
                <option key={spec.id} value={spec.id}>
                  {spec.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-4">
            {status}
            <Button onClick={handleDownload} disabled={!doc} loading={pdfStatus === "working"}>
              {pdfStatus === "working" ? "Creating PDF…" : "Download PDF"}
            </Button>
          </div>
          {pdfStatus === "error" && (
            <p role="alert" className="w-full text-sm text-red-700">
              Couldn’t create the PDF. Please try again.
            </p>
          )}
        </div>
        <DraftBanner />
        {doc ? <DocumentPreview doc={doc} /> : <NoDocument documents={documents} />}
      </section>
    </div>
  );
}
