"use client";

import { useId, useState } from "react";
import { fieldsForDocument, type LoadedDocument } from "@/lib/catalog";
import type { ChatState } from "@/lib/chat";
import { buildDocument, pdfFilename, type RenderedDocument } from "@/lib/document";
import { Chat } from "./Chat";
import { DocumentPreview } from "./DocumentPreview";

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
    <div className="rounded-lg border border-dashed border-zinc-300 bg-white p-8 text-sm text-zinc-600">
      <p className="mb-4 font-medium text-zinc-900">
        Tell the assistant what you need, or choose a document above. Prelegal can draft:
      </p>
      <ul className="space-y-2">
        {documents.map(({ spec }) => (
          <li key={spec.id}>
            <span className="font-semibold text-zinc-900">{spec.name}</span>: {spec.description}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** AI chat, document choice, live preview and PDF download. */
export function DocumentCreator({ documents }: { documents: LoadedDocument[] }) {
  const pickerId = useId();
  const [state, setState] = useState<ChatState>({ documentId: null, fields: {} });
  const [status, setStatus] = useState<"idle" | "working" | "error">("idle");
  // While the chat waits for a reply, the document can't be changed: the reply
  // replaces the whole state and would undo the change.
  const [chatSending, setChatSending] = useState(false);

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
    setStatus("working");
    try {
      await downloadPdf(doc, pdfFilename(selected, state.fields));
      setStatus("idle");
    } catch (error) {
      console.error("Could not create the PDF", error);
      setStatus("error");
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <section aria-label="Chat with the assistant">
        <Chat state={state} onChange={setState} onSendingChange={setChatSending} />
      </section>

      <section aria-label="Preview" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label htmlFor={pickerId} className="text-sm font-semibold text-zinc-700">
              Document
            </label>
            <select
              id={pickerId}
              value={state.documentId ?? ""}
              onChange={(e) => choose(e.target.value)}
              disabled={chatSending}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 focus:outline-none disabled:cursor-wait disabled:opacity-60"
            >
              <option value="">Choose a document…</option>
              {documents.map(({ spec }) => (
                <option key={spec.id} value={spec.id}>
                  {spec.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3">
            {status === "error" && (
              <p role="alert" className="text-sm text-red-700">
                Couldn’t create the PDF. Please try again.
              </p>
            )}
            <button
              type="button"
              onClick={handleDownload}
              disabled={!doc || status === "working"}
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {status === "working" ? "Creating PDF…" : "Download PDF"}
            </button>
          </div>
        </div>
        {doc ? <DocumentPreview doc={doc} /> : <NoDocument documents={documents} />}
      </section>
    </div>
  );
}
