import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseStandardTerms, type TemplateTerm } from "./nda";

/**
 * The repository's templates/ directory (from PL-2), one level above the app.
 * Resolved from the working directory, so `next build` must run in frontend/.
 * The page is prerendered, so the file is read at build time, not by `next start`.
 */
const MUTUAL_NDA_TEMPLATE = path.join(process.cwd(), "..", "templates", "Mutual-NDA.md");

/** Read and parse the Common Paper Mutual NDA standard terms. */
export function loadMutualNdaTerms(): TemplateTerm[] {
  let markdown: string;
  try {
    markdown = readFileSync(MUTUAL_NDA_TEMPLATE, "utf8");
  } catch (error) {
    throw new Error(
      `Could not read the Mutual NDA template at ${MUTUAL_NDA_TEMPLATE}. ` +
        "Run Next.js from the frontend/ directory of the prelegal repository.",
      { cause: error },
    );
  }
  return parseStandardTerms(markdown);
}
