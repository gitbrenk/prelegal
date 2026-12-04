import type { RenderedDocument } from "@/lib/document";
import { isSectionTitle, type Clause, type Run, type RunStyle } from "@/lib/template";

const RUN_CLASS: Record<RunStyle, string> = {
  bold: "font-bold",
  field: "rounded-sm bg-amber-100 px-0.5",
  missing: "rounded-sm bg-zinc-100 px-0.5 text-zinc-400",
  ref: "font-semibold",
};

function RunText({ run }: { run: Run }) {
  return run.style ? <span className={RUN_CLASS[run.style]}>{run.text}</span> : <>{run.text}</>;
}

function Runs({ runs }: { runs: Run[] }) {
  return runs.map((run, i) => <RunText key={i} run={run} />);
}

/** A clause and its sub-clauses. A top-level clause with only a heading is a section title. */
function ClauseItem({ clause, depth }: { clause: Clause; depth: number }) {
  const isSection = depth === 0 && isSectionTitle(clause);
  return (
    <li className={depth === 0 ? "space-y-2" : "space-y-1.5"}>
      {isSection ? (
        <h3 className="font-bold">
          {clause.label} {clause.heading}
        </h3>
      ) : (
        <p>
          <span className="font-semibold">{clause.label}</span>{" "}
          {clause.heading && <strong>{clause.heading}. </strong>}
          <Runs runs={clause.runs} />
        </p>
      )}
      {clause.children.length > 0 && (
        <ol className="space-y-1.5 pl-6">
          {clause.children.map((child, i) => (
            <ClauseItem key={i} clause={child} depth={depth + 1} />
          ))}
        </ol>
      )}
    </li>
  );
}

/** The document as HTML, styled like a printed document. */
export function DocumentPreview({ doc }: { doc: RenderedDocument }) {
  return (
    <article
      aria-label={`${doc.title} preview`}
      className="space-y-6 bg-white px-10 py-12 font-serif text-[13px] leading-relaxed text-zinc-900 shadow-sm ring-1 ring-zinc-200"
    >
      <header className="space-y-3">
        <p className="text-center font-sans text-[10px] font-semibold tracking-[0.2em] text-amber-700 uppercase">
          Draft · Subject to legal review
        </p>
        <h2 className="text-center text-xl font-bold">{doc.title}</h2>
        <p>
          <Runs runs={doc.intro} />
        </p>
      </header>

      <section aria-label="Key terms">
        <dl className="divide-y divide-zinc-200 border-y border-zinc-200">
          {doc.keyTerms.map((term) => (
            <div key={term.label} className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr] sm:gap-4">
              <dt className="font-bold">{term.label}</dt>
              <dd className="whitespace-pre-line">
                <RunText run={term.value} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="space-y-3">
        <p>{doc.signatureIntro}</p>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr>
              <th className="w-1/4 border border-zinc-300 p-2" />
              {doc.signatureColumns.map((column) => (
                <th key={column} className="border border-zinc-300 p-2 text-center">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {doc.signatureRows.map((row) => (
              <tr key={row.label}>
                <th scope="row" className="border border-zinc-300 p-2 font-semibold">
                  {row.label}
                </th>
                {row.values.map((value, i) => (
                  <td key={i} className="h-10 border border-zinc-300 p-2 whitespace-pre-line">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="space-y-3 border-t border-zinc-200 pt-6">
        <h2 className="text-center text-lg font-bold">{doc.termsTitle}</h2>
        <ol className="space-y-4">
          {doc.terms.map((clause, i) => (
            <ClauseItem key={i} clause={clause} depth={0} />
          ))}
        </ol>
      </section>

      <footer className="space-y-1 text-[11px] text-zinc-500">
        <p>{doc.disclaimer}</p>
        <p>{doc.attribution}</p>
      </footer>
    </article>
  );
}
