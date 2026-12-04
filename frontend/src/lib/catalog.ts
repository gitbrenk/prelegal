/**
 * The documents Prelegal can draft (templates/documents.json) and the rules
 * for their fields. Keep the rules in step with backend/app/services/documents.py.
 */

import type { Clause } from "./template";

export type FieldSpec = {
  key: string;
  label: string;
  description: string;
  default?: string;
};

export type DocumentSpec = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  template: string;
  standardTermsUrl?: string;
  parties: [string, string];
  fields: FieldSpec[];
};

/** A document's spec with its parsed standard terms, ready to fill in. */
export type LoadedDocument = { spec: DocumentSpec; terms: Clause[] };

/** Field values, keyed by field key. */
export type Fields = Record<string, string>;

/** The party fields every document has, e.g. party1Company or party2NoticeAddress. */
const PARTY_SUFFIXES = ["Company", "Name", "Title", "NoticeAddress"] as const;

export type PartySuffix = (typeof PARTY_SUFFIXES)[number];

/** Party 1 or 2: the first or second role in the document's `parties`. */
export function partyKey(party: number, suffix: PartySuffix): string {
  return `party${party}${suffix}`;
}

/**
 * The fields for `spec`: values it shares with `current` carry over, the rest
 * start from the document's defaults (or blank).
 */
export function fieldsForDocument(spec: DocumentSpec, current: Fields): Fields {
  const partyFields = [1, 2].flatMap((party) =>
    PARTY_SUFFIXES.map((suffix) => ({ key: partyKey(party, suffix), default: undefined })),
  );
  return Object.fromEntries(
    [...spec.fields, ...partyFields].map(({ key, default: fallback }) => [
      key,
      current[key] ?? fallback ?? "",
    ]),
  );
}
