import "server-only";
import path from "node:path";
import type { LoadedDocument } from "./catalog";
import { loadDocuments } from "./load-documents";

/**
 * The repository's templates/ directory, one level above the app. Resolved
 * from the working directory, so `next build` must run in frontend/. The page
 * is prerendered, so these files are read at build time only.
 */
const TEMPLATES_DIR = path.join(process.cwd(), "..", "templates");

/** Every document Prelegal can draft, with its standard terms parsed. */
export function loadBuildDocuments(): LoadedDocument[] {
  return loadDocuments(TEMPLATES_DIR);
}
