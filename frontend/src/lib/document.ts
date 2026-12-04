/**
 * The document model shown in the preview and the PDF.
 *
 * `buildDocument` combines a document type (its spec and parsed standard
 * terms) with the field values into a `RenderedDocument`: a generated cover
 * page listing the key terms, a signature block, then the standard terms.
 * Both the HTML preview and the PDF are drawn from it, so they always match.
 */

import { DRAFT_DISCLAIMER } from "./disclaimer";
import { partyKey, type Fields, type LoadedDocument, type PartySuffix } from "./catalog";
import type { Clause, Run } from "./template";

type KeyTerm = { label: string; value: Run };

/** A row of the signature block: its label and each party's value, in party order. */
type SignatureRow = { label: string; values: [string, string] };

export type RenderedDocument = {
  title: string;
  intro: Run[];
  keyTerms: KeyTerm[];
  signatureIntro: string;
  signatureColumns: [string, string];
  signatureRows: SignatureRow[];
  termsTitle: string;
  terms: Clause[];
  attribution: string;
  /** That the document is a draft, subject to legal review. */
  disclaimer: string;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2026-12-02" -> "December 2, 2026". Other text is returned as it is. */
export function formatDate(text: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  const month = match && MONTHS[Number(match[2]) - 1];
  return match && month ? `${month} ${Number(match[3])}, ${match[1]}` : text;
}

/** Today's date in the user's local time zone, as YYYY-MM-DD. */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A value the user gave, or a bracketed placeholder when it is blank. */
function value(text: string | undefined, placeholder: string): Run {
  const trimmed = formatDate(text?.trim() ?? "");
  return trimmed ? { text: trimmed, style: "field" } : { text: `[${placeholder}]`, style: "missing" };
}

/** Signature-block rows. Rows without an attribute stay blank for the parties to complete. */
const SIGNATURE_ROWS = [
  { label: "Signature" },
  { label: "Print Name", suffix: "Name" },
  { label: "Title", suffix: "Title" },
  { label: "Company", suffix: "Company" },
  { label: "Notice Address", suffix: "NoticeAddress" },
  { label: "Date" },
] as const;

export function buildDocument({ spec, terms }: LoadedDocument, fields: Fields): RenderedDocument {
  const url = spec.standardTermsUrl;
  const party = (number: 1 | 2, suffix: PartySuffix) => (fields[partyKey(number, suffix)] ?? "").trim();
  return {
    title: spec.name,
    intro: [
      { text: `This ${spec.name} (the “Agreement”) consists of: (1) this Cover Page (“` },
      { text: "Cover Page", style: "bold" },
      { text: `”) and (2) the Common Paper ${spec.name} Standard Terms (“` },
      { text: "Standard Terms", style: "bold" },
      {
        text: `”)${url ? ` identical to those posted at ${url}` : ""}. Any modifications of the Standard Terms should be made on the Cover Page, which will control over conflicts with the Standard Terms.`,
      },
    ],
    keyTerms: [
      ...spec.parties.map((role, index) => ({
        label: role,
        value: value(fields[partyKey(index + 1, "Company")], `${role} company`),
      })),
      ...spec.fields.map((field) => ({ label: field.label, value: value(fields[field.key], field.label) })),
    ],
    signatureIntro: "By signing this Cover Page, each party agrees to enter into this Agreement as of the Effective Date.",
    signatureColumns: [spec.parties[0].toUpperCase(), spec.parties[1].toUpperCase()],
    signatureRows: SIGNATURE_ROWS.map((row) => ({
      label: row.label,
      values: "suffix" in row ? [party(1, row.suffix), party(2, row.suffix)] : ["", ""],
    })),
    termsTitle: "Standard Terms",
    terms,
    attribution: `Based on the Common Paper ${spec.name} Standard Terms${url ? ` (${url})` : ""}, free to use under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).`,
    disclaimer: DRAFT_DISCLAIMER,
  };
}

/** A safe download filename, e.g. "Mutual-NDA-Acme-Inc-Globex.pdf". */
export function pdfFilename({ spec }: LoadedDocument, fields: Fields): string {
  const slug = (s: string) =>
    s.trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const parts = [spec.shortName, fields[partyKey(1, "Company")] ?? "", fields[partyKey(2, "Company")] ?? ""]
    .map(slug)
    .filter(Boolean);
  return parts.join("-") + ".pdf";
}
