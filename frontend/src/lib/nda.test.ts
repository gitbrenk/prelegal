import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildNdaDocument,
  defaultFormData,
  formatDate,
  parseInline,
  parseStandardTerms,
  pdfFilename,
  todayIso,
  type NdaFormData,
  type Run,
} from "./nda";

const template = readFileSync(
  path.resolve(__dirname, "../../../templates/Mutual-NDA.md"),
  "utf8",
);

const text = (runs: Run[]) => runs.map((r) => r.text).join("");

function filledData(): NdaFormData {
  return {
    ...defaultFormData(),
    effectiveDate: "2026-12-02",
    governingLaw: "Delaware",
    jurisdiction: "New Castle, DE",
    party1: { name: "Ada Lovelace", title: "CEO", company: "Acme, Inc.", noticeAddress: "ada@acme.test" },
    party2: { name: "Alan Turing", title: "CTO", company: "Globex", noticeAddress: "alan@globex.test" },
  };
}

describe("parseStandardTerms", () => {
  const terms = parseStandardTerms(template);

  it("parses all 11 numbered terms from the real template, in order", () => {
    expect(terms.map((t) => t.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(terms[0].heading).toBe("Introduction");
    expect(terms[8].heading).toBe("Governing Law and Jurisdiction");
  });

  it("finds every cover page field reference", () => {
    const fields = new Set(
      terms.flatMap((t) => t.runs.flatMap((r) => (r.kind === "field" ? [r.field] : []))),
    );
    expect([...fields].sort()).toEqual(
      ["Effective Date", "Governing Law", "Jurisdiction", "MNDA Term", "Purpose", "Term of Confidentiality"],
    );
  });

  it("leaves no markdown or HTML markup in the text", () => {
    for (const term of terms) {
      for (const run of term.runs) {
        if (run.kind !== "field") expect(run.text).not.toMatch(/\*\*|<span|<\/span>/);
      }
    }
  });

  it("rejects a template with no terms", () => {
    expect(() => parseStandardTerms("# Standard Terms\n\nNothing here.")).toThrow();
  });
});

describe("parseInline", () => {
  it("splits text, bold text and field references", () => {
    expect(parseInline('A **B** c <span class="coverpage_link">Purpose</span>.')).toEqual([
      { kind: "text", text: "A " },
      { kind: "bold", text: "B" },
      { kind: "text", text: " c " },
      { kind: "field", field: "Purpose" },
      { kind: "text", text: "." },
    ]);
  });

  it("throws on an unknown field so template changes are noticed", () => {
    expect(() => parseInline('<span class="coverpage_link">Price</span>')).toThrow(/Price/);
  });
});

describe("buildNdaDocument", () => {
  const terms = parseStandardTerms(template);

  it("fills governing law and jurisdiction into the standard terms", () => {
    const doc = buildNdaDocument(terms, filledData());
    const governing = text(doc.terms[8].runs);
    expect(governing).toContain("laws of the State of Delaware");
    expect(governing).toContain("courts located in New Castle, DE");
  });

  it("keeps later “such …” mentions as defined terms instead of repeating the value", () => {
    const governing = text(buildNdaDocument(terms, filledData()).terms[8].runs);
    expect(governing).toContain("conflict of laws provisions of such Governing Law");
    expect(governing).toContain("exclusive jurisdiction of such Jurisdiction");
    expect(governing).not.toMatch(/such Delaware|such New Castle/);
  });

  it("keeps other cover page fields as defined-term references", () => {
    const doc = buildNdaDocument(terms, filledData());
    const termination = doc.terms[4].runs;
    expect(termination).toContainEqual({ text: "MNDA Term", style: "ref" });
    expect(text(termination)).toContain("expires at the end of the MNDA Term");
  });

  it("fills the cover page from the form", () => {
    const doc = buildNdaDocument(terms, {
      ...filledData(),
      mndaTerm: { kind: "expires", years: 2 },
      confidentialityTerm: { kind: "perpetual" },
    });
    const section = (heading: string) =>
      text(doc.coverSections.find((s) => s.heading === heading)!.runs);
    expect(section("Effective Date")).toBe("December 2, 2026");
    expect(section("MNDA Term")).toBe("Expires 2 years from the Effective Date.");
    expect(section("Term of Confidentiality")).toBe("In perpetuity.");
    expect(section("Governing Law & Jurisdiction")).toBe(
      "Governing Law: Delaware\nJurisdiction: New Castle, DE",
    );
    expect(section("MNDA Modifications")).toBe("None.");
  });

  it("describes the other term options", () => {
    const doc = buildNdaDocument(terms, {
      ...filledData(),
      mndaTerm: { kind: "until-terminated" },
      confidentialityTerm: { kind: "years", years: 1 },
    });
    const section = (heading: string) =>
      text(doc.coverSections.find((s) => s.heading === heading)!.runs);
    expect(section("MNDA Term")).toBe(
      "Continues until terminated in accordance with the terms of the MNDA.",
    );
    expect(section("Term of Confidentiality")).toMatch(/^1 year from the Effective Date, but/);
  });

  it("shows bracketed placeholders for blank values", () => {
    const doc = buildNdaDocument(terms, { ...defaultFormData(), purpose: "  " });
    const purpose = doc.coverSections[0].runs[0];
    expect(purpose).toEqual({ text: "[Purpose]", style: "missing" });
    expect(doc.terms[8].runs).toContainEqual({ text: "[Governing Law]", style: "missing" });
  });

  it("fills the signature block and leaves signature and date blank", () => {
    const doc = buildNdaDocument(terms, filledData());
    const row = (label: string) => doc.signatureRows.find((r) => r.label === label)!;
    expect(row("Company")).toEqual({ label: "Company", party1: "Acme, Inc.", party2: "Globex" });
    expect(row("Print Name").party2).toBe("Alan Turing");
    expect(row("Signature")).toEqual({ label: "Signature", party1: "", party2: "" });
    expect(row("Date")).toEqual({ label: "Date", party1: "", party2: "" });
  });
});

describe("helpers", () => {
  it("formats ISO dates without time-zone shifts", () => {
    expect(formatDate("2026-01-01")).toBe("January 1, 2026");
    expect(formatDate("")).toBe("");
    expect(formatDate("2026-13-01")).toBe("");
  });

  it("gives today's local date as YYYY-MM-DD", () => {
    expect(todayIso(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("builds a safe PDF filename from the company names", () => {
    expect(pdfFilename(filledData())).toBe("Mutual-NDA-Acme-Inc-Globex.pdf");
    expect(pdfFilename(defaultFormData())).toBe("Mutual-NDA.pdf");
  });
});
