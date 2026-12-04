import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { LoadedDocument } from "./catalog";
import { parseTemplate } from "./template";

/**
 * Reading templates/documents.json and the templates it lists. Used at build
 * time (through templates.ts) and by the tests.
 */

const documentsFileSchema = z.object({
  documents: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      shortName: z.string(),
      description: z.string(),
      template: z.string(),
      standardTermsUrl: z.string().optional(),
      parties: z.tuple([z.string(), z.string()]),
      fields: z.array(
        z.object({
          key: z.string(),
          label: z.string(),
          description: z.string(),
          default: z.string().optional(),
        }),
      ),
    }),
  ),
});

function read(templatesDir: string, file: string): string {
  const filePath = path.join(templatesDir, file);
  try {
    return readFileSync(filePath, "utf8");
  } catch (error) {
    throw new Error(
      `Could not read ${filePath}. Run Next.js from the frontend/ directory of the prelegal repository.`,
      { cause: error },
    );
  }
}

/** Every document Prelegal can draft, with its standard terms parsed. */
export function loadDocuments(templatesDir: string): LoadedDocument[] {
  const { documents } = documentsFileSchema.parse(
    JSON.parse(read(templatesDir, "documents.json")),
  );
  return documents.map((spec) => ({
    spec,
    terms: parseTemplate(read(templatesDir, spec.template)),
  }));
}
