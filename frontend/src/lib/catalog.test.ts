import { describe, expect, it } from "vitest";
import { testDocument, testDocuments } from "@/test/documents";
import { fieldsForDocument } from "./catalog";

describe("fieldsForDocument", () => {
  const nda = testDocument("mutual-nda").spec;
  const csa = testDocument("cloud-service-agreement").spec;

  it("starts from the document's defaults, with blank party fields", () => {
    const fields = fieldsForDocument(nda, {});
    expect(fields.purpose).toMatch(/^Evaluating whether/);
    expect(fields.governingLaw).toBe("");
    expect(fields.party2NoticeAddress).toBe("");
  });

  it("keeps shared values and drops the rest when switching document", () => {
    const fields = fieldsForDocument(csa, {
      ...fieldsForDocument(nda, {}),
      party1Company: "Acme",
      governingLaw: "Delaware",
    });
    expect(fields.party1Company).toBe("Acme");
    expect(fields.governingLaw).toBe("Delaware");
    expect(fields).not.toHaveProperty("purpose");
    expect(fields.fees).toBe("");
  });

  it("keeps a value the user cleared", () => {
    expect(fieldsForDocument(nda, { purpose: "" }).purpose).toBe("");
  });

  it("fits within the API's field limit for every document", () => {
    for (const { spec } of testDocuments) {
      expect(Object.keys(fieldsForDocument(spec, {})).length).toBeLessThanOrEqual(60);
    }
  });
});
