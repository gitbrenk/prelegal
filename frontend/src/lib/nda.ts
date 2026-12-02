/**
 * Mutual NDA document model.
 *
 * The form produces `NdaFormData`. `buildNdaDocument` combines it with the
 * parsed Common Paper standard terms into an `NdaDocument`, a renderer-neutral
 * structure that both the HTML preview and the PDF are drawn from, so the two
 * always say the same thing.
 */

export type Party = {
  name: string;
  title: string;
  company: string;
  noticeAddress: string;
};

type MndaTerm = { kind: "expires"; years: number } | { kind: "until-terminated" };

type ConfidentialityTerm = { kind: "years"; years: number } | { kind: "perpetual" };

export type NdaFormData = {
  purpose: string;
  /** ISO date, YYYY-MM-DD. Empty when no date is chosen. */
  effectiveDate: string;
  mndaTerm: MndaTerm;
  confidentialityTerm: ConfidentialityTerm;
  governingLaw: string;
  jurisdiction: string;
  modifications: string;
  party1: Party;
  party2: Party;
};

/**
 * How a run of text is shown:
 * - `bold`: emphasised, as in the source template (e.g. defined terms).
 * - `field`: a value the user entered.
 * - `missing`: a placeholder, because the user has not entered the value.
 * - `ref`: a reference to a defined term on the cover page.
 */
export type RunStyle = "bold" | "field" | "missing" | "ref";

export type Run = { text: string; style?: RunStyle };

type CoverSection = { heading: string; runs: Run[] };

type StandardTerm = { number: number; heading: string; runs: Run[] };

type SignatureRow = { label: string; party1: string; party2: string };

export type NdaDocument = {
  title: string;
  intro: Run[];
  coverSections: CoverSection[];
  signatureIntro: string;
  signatureColumns: [string, string];
  signatureRows: SignatureRow[];
  termsTitle: string;
  terms: StandardTerm[];
  attribution: string;
};

/** Cover-page fields that the standard terms refer to. */
const COVER_PAGE_FIELDS = [
  "Purpose",
  "Effective Date",
  "MNDA Term",
  "Term of Confidentiality",
  "Governing Law",
  "Jurisdiction",
] as const;

type CoverPageField = (typeof COVER_PAGE_FIELDS)[number];

/**
 * Fields whose value is written straight into the standard terms, because the
 * sentence reads naturally with it ("the laws of the State of Delaware").
 * The others stay as defined-term references to the cover page, as in the
 * Common Paper original ("expires at the end of the MNDA Term").
 */
const INLINE_FIELDS: ReadonlySet<CoverPageField> = new Set(["Governing Law", "Jurisdiction"]);

const STANDARD_TERMS_URL = "https://commonpaper.com/standards/mutual-nda/1.0";

export const MIN_YEARS = 1;
export const MAX_YEARS = 99;

export function defaultFormData(): NdaFormData {
  const party = (): Party => ({ name: "", title: "", company: "", noticeAddress: "" });
  return {
    purpose: "Evaluating whether to enter into a business relationship with the other party.",
    effectiveDate: "",
    mndaTerm: { kind: "expires", years: MIN_YEARS },
    confidentialityTerm: { kind: "years", years: MIN_YEARS },
    governingLaw: "",
    jurisdiction: "",
    modifications: "",
    party1: party(),
    party2: party(),
  };
}

// Parsing the standard terms template --------------------------------------

/** A parsed inline token: plain text, bold text, or a cover-page field reference. */
type TemplateRun =
  | { kind: "text"; text: string }
  | { kind: "bold"; text: string }
  | { kind: "field"; field: CoverPageField };

export type TemplateTerm = { number: number; heading: string; runs: TemplateRun[] };

const TERM_LINE = /^(\d+)\.\s+\*\*(.+?)\*\*\.\s+(.*)$/;
const INLINE_TOKEN = /\*\*(.+?)\*\*|<span class="coverpage_link">(.+?)<\/span>/g;

function isCoverPageField(value: string): value is CoverPageField {
  return (COVER_PAGE_FIELDS as readonly string[]).includes(value);
}

export function parseInline(text: string): TemplateRun[] {
  const runs: TemplateRun[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE_TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) runs.push({ kind: "text", text: text.slice(last, index) });
    const [, bold, field] = match;
    if (bold !== undefined) {
      runs.push({ kind: "bold", text: bold });
    } else if (isCoverPageField(field)) {
      runs.push({ kind: "field", field });
    } else {
      throw new Error(`Unknown cover page field in template: "${field}"`);
    }
    last = index + match[0].length;
  }
  if (last < text.length) runs.push({ kind: "text", text: text.slice(last) });
  return runs;
}

/**
 * Parse templates/Mutual-NDA.md into numbered terms. Each term is one line of
 * the form `N. **Heading**. Body…`; other lines (title, attribution) are skipped.
 */
export function parseStandardTerms(markdown: string): TemplateTerm[] {
  const terms = markdown
    .split(/\r?\n/)
    .map((line) => TERM_LINE.exec(line.trim()))
    .filter((match): match is RegExpExecArray => match !== null)
    .map(([, number, heading, body]) => ({
      number: Number(number),
      heading,
      runs: parseInline(body),
    }));
  if (terms.length === 0) throw new Error("No standard terms found in the Mutual NDA template");
  return terms;
}

// Building the document -----------------------------------------------------

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2026-12-02" -> "December 2, 2026". Parsed by hand to avoid time-zone shifts. */
export function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return "";
  const [, year, month, day] = match;
  const monthName = MONTHS[Number(month) - 1];
  return monthName ? `${monthName} ${Number(day)}, ${year}` : "";
}

/** Today's date in the user's local time zone, as YYYY-MM-DD. */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function years(n: number): string {
  return `${n} year${n === 1 ? "" : "s"}`;
}

/** A user-entered value, or a bracketed placeholder when it is blank. */
function value(text: string, placeholder: string): Run {
  const trimmed = text.trim();
  return trimmed ? { text: trimmed, style: "field" } : { text: `[${placeholder}]`, style: "missing" };
}

function fieldValue(field: CoverPageField, data: NdaFormData): Run {
  switch (field) {
    case "Purpose":
      return value(data.purpose, field);
    case "Effective Date":
      return value(formatDate(data.effectiveDate), field);
    case "MNDA Term":
      return {
        style: "field",
        text:
          data.mndaTerm.kind === "expires"
            ? `Expires ${years(data.mndaTerm.years)} from the Effective Date.`
            : "Continues until terminated in accordance with the terms of the MNDA.",
      };
    case "Term of Confidentiality":
      return {
        style: "field",
        text:
          data.confidentialityTerm.kind === "years"
            ? `${years(data.confidentialityTerm.years)} from the Effective Date, but in the case of trade secrets until Confidential Information is no longer considered a trade secret under applicable laws.`
            : "In perpetuity.",
      };
    case "Governing Law":
      return value(data.governingLaw, field);
    case "Jurisdiction":
      return value(data.jurisdiction, field);
  }
}

function fillTerm(term: TemplateTerm, data: NdaFormData): StandardTerm {
  // Only the first mention of an inline field in a term gets the value. Later
  // mentions follow "such" ("the laws of the State of Delaware, without regard
  // to the conflict of laws provisions of such Governing Law"), so they keep the
  // defined term.
  const filled = new Set<CoverPageField>();
  const runs = term.runs.map((run): Run => {
    switch (run.kind) {
      case "text":
        return { text: run.text };
      case "bold":
        return { text: run.text, style: "bold" };
      case "field":
        if (INLINE_FIELDS.has(run.field) && !filled.has(run.field)) {
          filled.add(run.field);
          return fieldValue(run.field, data);
        }
        return { text: run.field, style: "ref" };
    }
  });
  return { number: term.number, heading: term.heading, runs };
}

/** Signature-block rows. Rows without a key stay blank for the parties to complete. */
const SIGNATURE_ROWS: { label: string; key?: keyof Party }[] = [
  { label: "Signature" },
  { label: "Print Name", key: "name" },
  { label: "Title", key: "title" },
  { label: "Company", key: "company" },
  { label: "Notice Address", key: "noticeAddress" },
  { label: "Date" },
];

export function buildNdaDocument(terms: TemplateTerm[], data: NdaFormData): NdaDocument {
  const modifications = data.modifications.trim();
  return {
    title: "Mutual Non-Disclosure Agreement",
    intro: [
      { text: "This Mutual Non-Disclosure Agreement (the “MNDA”) consists of: (1) this Cover Page (“" },
      { text: "Cover Page", style: "bold" },
      { text: "”) and (2) the Common Paper Mutual NDA Standard Terms Version 1.0 (“" },
      { text: "Standard Terms", style: "bold" },
      {
        text: `”) identical to those posted at ${STANDARD_TERMS_URL}. Any modifications of the Standard Terms should be made on the Cover Page, which will control over conflicts with the Standard Terms.`,
      },
    ],
    coverSections: [
      { heading: "Purpose", runs: [fieldValue("Purpose", data)] },
      { heading: "Effective Date", runs: [fieldValue("Effective Date", data)] },
      { heading: "MNDA Term", runs: [fieldValue("MNDA Term", data)] },
      { heading: "Term of Confidentiality", runs: [fieldValue("Term of Confidentiality", data)] },
      {
        heading: "Governing Law & Jurisdiction",
        runs: [
          { text: "Governing Law: " },
          fieldValue("Governing Law", data),
          { text: "\nJurisdiction: " },
          fieldValue("Jurisdiction", data),
        ],
      },
      {
        heading: "MNDA Modifications",
        runs: [modifications ? { text: modifications, style: "field" } : { text: "None." }],
      },
    ],
    signatureIntro:
      "By signing this Cover Page, each party agrees to enter into this MNDA as of the Effective Date.",
    signatureColumns: ["PARTY 1", "PARTY 2"],
    signatureRows: SIGNATURE_ROWS.map(({ label, key }) => ({
      label,
      party1: key ? data.party1[key].trim() : "",
      party2: key ? data.party2[key].trim() : "",
    })),
    termsTitle: "Standard Terms",
    terms: terms.map((term) => fillTerm(term, data)),
    attribution:
      "Common Paper Mutual Non-Disclosure Agreement (Version 1.0), free to use under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).",
  };
}

/** A safe download filename, e.g. "Mutual-NDA-Acme-Inc-Globex.pdf". */
export function pdfFilename(data: NdaFormData): string {
  const slug = (s: string) =>
    s.trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const parts = [slug(data.party1.company), slug(data.party2.company)].filter(Boolean);
  return ["Mutual-NDA", ...parts].join("-") + ".pdf";
}
