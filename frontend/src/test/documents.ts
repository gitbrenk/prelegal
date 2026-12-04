import path from "node:path";
import type { LoadedDocument } from "@/lib/catalog";
import { loadDocuments } from "@/lib/load-documents";

/** The real documents, loaded once for all tests in a file. */
export const testDocuments: LoadedDocument[] = loadDocuments(
  path.resolve(__dirname, "../../../templates"),
);

export function testDocument(id: string): LoadedDocument {
  const document = testDocuments.find(({ spec }) => spec.id === id);
  if (!document) throw new Error(`No document ${id}`);
  return document;
}
