import type { Metadata } from "next";
import { Suspense } from "react";
import { DraftEditor } from "@/components/DraftEditor";
import { PageSpinner } from "@/components/ui/Spinner";
import { loadBuildDocuments } from "@/lib/templates";

export const metadata: Metadata = { title: "Draft a document | Prelegal" };

export default function DraftPage() {
  // DraftEditor reads ?id= in the browser, so it renders inside Suspense.
  return (
    <Suspense fallback={<PageSpinner label="Opening your document…" />}>
      <DraftEditor documents={loadBuildDocuments()} />
    </Suspense>
  );
}
