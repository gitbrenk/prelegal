import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseInline, parseTemplate, type Clause } from "./template";

const TEMPLATES_DIR = path.resolve(__dirname, "../../../templates");
const read = (file: string) => readFileSync(path.join(TEMPLATES_DIR, file), "utf8");
const documents: { template: string }[] = JSON.parse(read("documents.json")).documents;

function allClauses(clauses: Clause[]): Clause[] {
  return clauses.flatMap((clause) => [clause, ...allClauses(clause.children)]);
}

describe("parseInline", () => {
  it("turns key-term spans into references and keeps plain spans as text", () => {
    const { runs } = parseInline(
      'During the <span class="orderform_link">Subscription Period</span>, <span id="5.3.a">if</span> needed',
    );
    expect(runs).toEqual([
      { text: "During the " },
      { text: "Subscription Period", style: "ref" },
      { text: ", if needed" },
    ]);
  });

  it("takes the clause heading and drops its separator", () => {
    const { heading, runs } = parseInline(
      '<span class="header_3" id="1.1">Access and Use.</span>  During the term',
    );
    expect(heading).toBe("Access and Use");
    expect(runs).toEqual([{ text: "During the term" }]);
  });

  it("keeps references inside bold text", () => {
    const { runs } = parseInline(
      'Before. **Liability is capped at the <span class="keyterms_link">General Cap Amount</span>.**',
    );
    expect(runs).toEqual([
      { text: "Before. " },
      { text: "Liability is capped at the ", style: "bold" },
      { text: "General Cap Amount", style: "ref" },
      { text: ".", style: "bold" },
    ]);
  });

  it("keeps the text of links", () => {
    expect(parseInline("posted at [here](https://x.test) and <https://y.test>.").runs).toEqual([
      { text: "posted at here and https://y.test." },
    ]);
  });
});

describe("parseTemplate", () => {
  it("nests clauses and numbers them like the printed agreement", () => {
    const clauses = parseTemplate(
      [
        "# Title",
        '1. <span class="header_2">Service</span>',
        '    1. <span class="header_3">Access.</span>  Use it.',
        '    2. <span class="header_3">Support.</span>',
        "        a. Email.",
        "        b. Phone.",
        '2. <span class="header_2">Fees</span>',
        "Trailing attribution line.",
      ].join("\n"),
    );
    expect(clauses.map((c) => [c.label, c.heading])).toEqual([
      ["1.", "Service"],
      ["2.", "Fees"],
    ]);
    const [access, support] = clauses[0].children;
    expect([access.label, access.heading, access.runs]).toEqual(["1.1", "Access", [{ text: "Use it." }]]);
    expect(support.children.map((c) => c.label)).toEqual(["(a)", "(b)"]);
  });

  it("parses the Mutual NDA's flat numbered terms", () => {
    const clauses = parseTemplate(read("Mutual-NDA.md"));
    expect(clauses).toHaveLength(11);
    expect(clauses[0].label).toBe("1.");
    expect(clauses[0].runs[0]).toEqual({ text: "Introduction", style: "bold" });
  });

  it.each(documents.map((doc) => doc.template))("parses %s without leftover markup", (file) => {
    const clauses = allClauses(parseTemplate(read(file)));
    expect(clauses.length).toBeGreaterThan(3);
    for (const clause of clauses) {
      const text = [clause.heading ?? "", ...clause.runs.map((run) => run.text)].join("");
      expect(text).not.toMatch(/<\/?span|\*\*|\]\(/);
    }
  });
});
