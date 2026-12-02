import type { NdaDocument, Run, RunStyle } from "@/lib/nda";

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

/** The NDA as HTML, styled like a printed document. */
export function NdaPreview({ doc }: { doc: NdaDocument }) {
  return (
    <article
      aria-label="Mutual NDA preview"
      className="space-y-6 bg-white px-10 py-12 font-serif text-[13px] leading-relaxed text-zinc-900 shadow-sm ring-1 ring-zinc-200"
    >
      <header className="space-y-3">
        <h2 className="text-center text-xl font-bold">{doc.title}</h2>
        <p>
          <Runs runs={doc.intro} />
        </p>
      </header>

      <section className="space-y-4">
        {doc.coverSections.map((section) => (
          <div key={section.heading}>
            <h3 className="font-bold">{section.heading}</h3>
            <p className="whitespace-pre-line">
              <Runs runs={section.runs} />
            </p>
          </div>
        ))}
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
                <td className="h-10 border border-zinc-300 p-2 whitespace-pre-line">{row.party1}</td>
                <td className="h-10 border border-zinc-300 p-2 whitespace-pre-line">{row.party2}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="space-y-3 border-t border-zinc-200 pt-6">
        <h2 className="text-center text-lg font-bold">{doc.termsTitle}</h2>
        <ol className="space-y-3">
          {doc.terms.map((term) => (
            <li key={term.number}>
              {term.number}. <strong>{term.heading}</strong>. <Runs runs={term.runs} />
            </li>
          ))}
        </ol>
      </section>

      <footer className="text-[11px] text-zinc-500">{doc.attribution}</footer>
    </article>
  );
}
