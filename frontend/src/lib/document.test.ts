import { describe, expect, it } from "vitest";
import { testDocument } from "@/test/documents";
import { fieldsForDocument } from "./catalog";
import { buildDocument, formatDate, pdfFilename, todayIso } from "./document";

const csa = testDocument("cloud-service-agreement");
const nda = testDocument("mutual-nda");

describe("formatDate", () => {
  it("formats ISO dates and leaves other text alone", () => {
    expect(formatDate("2026-12-02")).toBe("December 2, 2026");
    expect(formatDate("2026-13-02")).toBe("2026-13-02");
    expect(formatDate("1 year")).toBe("1 year");
  });
});

describe("todayIso", () => {
  it("uses the local date", () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});

describe("buildDocument", () => {
  const fields = {
    ...fieldsForDocument(csa.spec, {}),
    party1Company: "Acme Inc",
    party1Name: "Jane Doe",
    party2Company: "Globex Corp",
    effectiveDate: "2026-12-04",
    fees: "$2,000 per month",
  };
  const doc = buildDocument(csa, fields);

  it("lists the parties and key terms on the cover page", () => {
    const terms = Object.fromEntries(doc.keyTerms.map((term) => [term.label, term.value]));
    expect(terms["Provider"]).toEqual({ text: "Acme Inc", style: "field" });
    expect(terms["Customer"]).toEqual({ text: "Globex Corp", style: "field" });
    expect(terms["Effective Date"]).toEqual({ text: "December 4, 2026", style: "field" });
    expect(terms["Fees"]).toEqual({ text: "$2,000 per month", style: "field" });
    expect(terms["Subscription Period"]).toEqual({ text: "[Subscription Period]", style: "missing" });
    expect(doc.keyTerms).toHaveLength(csa.spec.fields.length + 2);
  });

  it("names the parties by their roles in the signature block", () => {
    expect(doc.signatureColumns).toEqual(["PROVIDER", "CUSTOMER"]);
    const rows = Object.fromEntries(doc.signatureRows.map((row) => [row.label, row]));
    expect(rows["Print Name"].values).toEqual(["Jane Doe", ""]);
    expect(rows["Signature"].values).toEqual(["", ""]);
  });

  it("includes the standard terms and where they are posted", () => {
    expect(doc.title).toBe("Cloud Service Agreement");
    expect(doc.terms).toBe(csa.terms);
    expect(doc.intro.map((run) => run.text).join("")).toContain(
      "posted at https://commonpaper.com/standards/cloud-service-agreement/3.0",
    );
  });

  it("says it is a draft, subject to legal review", () => {
    const doc = buildDocument(nda, fieldsForDocument(nda.spec, {}));
    expect(doc.disclaimer).toMatch(/drafts and are subject to legal review/);
  });

  it("starts the Mutual NDA from its defaults", () => {
    const ndaDoc = buildDocument(nda, fieldsForDocument(nda.spec, {}));
    const term = ndaDoc.keyTerms.find((t) => t.label === "MNDA Term");
    expect(term?.value).toEqual({ text: "Expires 1 year from the Effective Date.", style: "field" });
    expect(ndaDoc.signatureColumns).toEqual(["PARTY 1", "PARTY 2"]);
  });
});

describe("pdfFilename", () => {
  it("names the file after the document and the parties", () => {
    expect(pdfFilename(nda, { party1Company: "Acme, Inc.", party2Company: "Globex" })).toBe(
      "Mutual-NDA-Acme-Inc-Globex.pdf",
    );
    expect(pdfFilename(csa, {})).toBe("CSA.pdf");
  });
});
