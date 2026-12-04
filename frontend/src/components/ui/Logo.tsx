/** The Prelegal mark and name. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900">
      <svg aria-hidden="true" viewBox="0 0 32 32" className="size-7">
        <rect width="32" height="32" rx="8" className="fill-indigo-600" />
        <path d="M10 8h8l5 5v11H10z" fill="white" />
        <path d="M18 8v5h5" fill="none" stroke="#c7d2fe" strokeWidth="1.5" />
        <path d="M13 17h7M13 20.5h5" stroke="#4f46e5" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      Prelegal
    </span>
  );
}
