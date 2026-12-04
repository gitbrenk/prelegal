/**
 * Parsing Common Paper standard terms templates (templates/*.md).
 *
 * The templates are nested numbered lists, indented by four spaces per level:
 *
 *     1. <span class="header_2">Service</span>
 *         1. <span class="header_3">Access and Use.</span>  During the <span class="orderform_link">Subscription Period</span> …
 *             a. Except as …
 *
 * Inline markup: `**bold**`, header spans (a clause's heading), `*_link` spans
 * (a key term defined on the cover page), plain id spans, and Markdown links.
 * The title (`# …`) and any other line are skipped.
 */

/**
 * How a run of text is shown:
 * - `bold`: emphasised, as in the source template.
 * - `ref`: a key term defined on the cover page.
 * - `field`: a value the user gave.
 * - `missing`: a placeholder, because the user has not given the value yet.
 */
export type RunStyle = "bold" | "ref" | "field" | "missing";

export type Run = { text: string; style?: RunStyle };

/** A numbered clause, e.g. "1.2 Support." with its text and sub-clauses. */
export type Clause = {
  /** The number shown before the clause: "1.", "1.2" or "(a)". */
  label: string;
  heading?: string;
  runs: Run[];
  children: Clause[];
};

const LIST_ITEM = /^( *)(\d+|[a-z]+)\.\s+(.*)$/;
const INDENT = 4;
const PLAIN_SPAN = /<span(?![^>]*\bclass=)[^>]*>(.*?)<\/span>/g;
const TOKEN =
  /<span class="(header_\d|\w+_link)"[^>]*>(.*?)<\/span>|\[([^\]]*)\]\([^)]*\)|<(https?:\/\/[^>]+)>/g;

function pushRun(runs: Run[], text: string, style?: RunStyle) {
  if (!text) return;
  const last = runs.at(-1);
  // Merge neighbouring runs of the same style, to keep the output small.
  if (last && last.style === style) last.text += text;
  else runs.push(style ? { text, style } : { text });
}

/** Inline markup to runs, and the clause heading if there is one. */
export function parseInline(text: string): { heading?: string; runs: Run[] } {
  const runs: Run[] = [];
  let heading: string | undefined;
  // Plain id spans only mark anchors, and some wrap bold text ("<span id>**…**</span>"),
  // so they are unwrapped before `**` is split on.
  const unwrapped = text.replace(PLAIN_SPAN, "$1");
  // `**` toggles bold; key-term spans and links may sit inside bold text.
  unwrapped.split("**").forEach((part, index) => {
    const bold = index % 2 === 1;
    const plain: RunStyle | undefined = bold ? "bold" : undefined;
    let last = 0;
    for (const match of part.matchAll(TOKEN)) {
      pushRun(runs, part.slice(last, match.index), plain);
      const [, kind, styled, linkText, url] = match;
      if (kind?.startsWith("header_")) {
        heading = styled.trim().replace(/\.$/, "");
      } else if (kind) {
        pushRun(runs, styled, "ref");
      } else {
        pushRun(runs, linkText ?? url ?? "", plain);
      }
      last = (match.index ?? 0) + match[0].length;
    }
    pushRun(runs, part.slice(last), plain);
  });
  // The heading's separator ("Access and Use.  During…") is dropped with it.
  if (heading !== undefined && runs[0] && !runs[0].style) {
    runs[0].text = runs[0].text.trimStart();
    if (!runs[0].text) runs.shift();
  }
  return { heading, runs };
}

/** A clause that is only a heading ("1. Service"), shown as a section title. */
export function isSectionTitle(clause: Clause): boolean {
  return clause.heading !== undefined && clause.runs.length === 0;
}

function clauseLabel(marker: string, depth: number, parent?: Clause): string {
  if (depth === 0) return `${marker}.`;
  if (depth === 1 && parent) return `${parent.label.replace(/\.$/, "")}.${marker}`;
  return `(${marker})`;
}

/** Parse a standard terms template into its tree of clauses. */
export function parseTemplate(markdown: string): Clause[] {
  const root: Clause[] = [];
  // The open clause at each depth, so a deeper item becomes its child.
  const open: Clause[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const match = LIST_ITEM.exec(line);
    if (!match) continue;
    const [, indent, marker, body] = match;
    const depth = Math.min(Math.floor(indent.length / INDENT), open.length);
    const parent = depth > 0 ? open[depth - 1] : undefined;
    const clause: Clause = {
      label: clauseLabel(marker, depth, parent),
      ...parseInline(body),
      children: [],
    };
    (parent ? parent.children : root).push(clause);
    open.length = depth;
    open.push(clause);
  }
  if (root.length === 0) throw new Error("No clauses found in the template");
  return root;
}
