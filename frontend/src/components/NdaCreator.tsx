"use client";

import { useState, useSyncExternalStore } from "react";
import {
  buildNdaDocument,
  defaultFormData,
  pdfFilename,
  todayIso,
  type NdaDocument,
  type NdaFormData,
  type TemplateTerm,
} from "@/lib/nda";
import { NdaChat } from "./NdaChat";
import { NdaPreview } from "./NdaPreview";

const noSubscribe = () => () => {};

/**
 * Today's date, read in the browser only. The page is prerendered at build
 * time, so a date taken on the server would be the build date. The empty
 * server snapshot keeps the server HTML and the first client render identical,
 * so hydration does not mismatch.
 */
function useToday(): string {
  return useSyncExternalStore(noSubscribe, todayIso, () => "");
}

async function downloadPdf(doc: NdaDocument, filename: string) {
  // Loaded on demand: the PDF renderer is large and only needed on download.
  const [{ pdf }, { NdaPdf }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("./NdaPdf"),
  ]);
  const blob = await pdf(<NdaPdf doc={doc} />).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Revoking straight away can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** AI chat, live preview and PDF download for a Mutual NDA. */
export function NdaCreator({ terms }: { terms: TemplateTerm[] }) {
  const today = useToday();
  const [form, setForm] = useState<NdaFormData>(defaultFormData);
  // The date agreed in the chat, kept apart from the other fields so that
  // "not chosen yet" (use today) differs from "cleared" (leave blank).
  const [chosenDate, setChosenDate] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "working" | "error">("idle");

  const data: NdaFormData = { ...form, effectiveDate: chosenDate ?? today };
  const doc = buildNdaDocument(terms, data);

  function handleChange(next: NdaFormData) {
    if (next.effectiveDate !== data.effectiveDate) setChosenDate(next.effectiveDate);
    setForm(next);
  }

  async function handleDownload() {
    setStatus("working");
    try {
      await downloadPdf(doc, pdfFilename(data));
      setStatus("idle");
    } catch (error) {
      console.error("Could not create the PDF", error);
      setStatus("error");
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <section aria-label="Chat with the assistant">
        <NdaChat data={data} onChange={handleChange} />
      </section>

      <section aria-label="Preview" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-zinc-500 uppercase">Preview</h2>
          <div className="flex items-center gap-3">
            {status === "error" && (
              <p role="alert" className="text-sm text-red-700">
                Couldn’t create the PDF. Please try again.
              </p>
            )}
            <button
              type="button"
              onClick={handleDownload}
              disabled={status === "working"}
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-zinc-700 disabled:cursor-wait disabled:opacity-60"
            >
              {status === "working" ? "Creating PDF…" : "Download PDF"}
            </button>
          </div>
        </div>
        <NdaPreview doc={doc} />
      </section>
    </div>
  );
}
