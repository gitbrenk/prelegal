import { DRAFT_DISCLAIMER } from "@/lib/disclaimer";

/** That documents are drafts, subject to legal review. */
export function DraftBanner() {
  return (
    <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
      <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-px size-4 shrink-0 fill-amber-500">
        <path d="M10 2 1 18h18L10 2Zm-1 6h2v5H9V8Zm0 6h2v2H9v-2Z" />
      </svg>
      <span>{DRAFT_DISCLAIMER}</span>
    </p>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl space-y-1 px-4 py-6 text-xs text-slate-500 sm:px-8">
        <p>{DRAFT_DISCLAIMER}</p>
        <p>
          Based on Common Paper’s standard agreements, used under{" "}
          <a className="underline hover:text-slate-700" href="https://creativecommons.org/licenses/by/4.0/">
            CC BY 4.0
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
