import type { SaveStatus } from "@/lib/useAutosave";
import { Spinner } from "./ui/Spinner";

/** Whether the draft is saved, for the editor's toolbar. */
export function SaveIndicator({
  status,
  dirty,
  hasDocument,
  error,
  onRetry,
}: {
  status: SaveStatus;
  dirty: boolean;
  hasDocument: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  let content: React.ReactNode;
  if (!hasDocument) {
    content = <span className="text-slate-400">Saved once you choose a document</span>;
  } else if (status === "error") {
    content = (
      <span className="flex items-center gap-2 text-red-700">
        {error ?? "Couldn’t save."}
        <button type="button" onClick={onRetry} className="font-medium underline hover:text-red-900">
          Retry
        </button>
      </span>
    );
  } else if (status === "saving" || dirty) {
    content = (
      <span className="flex items-center gap-1.5 text-slate-500">
        <Spinner className="size-3.5" /> Saving…
      </span>
    );
  } else if (status === "saved") {
    content = (
      <span className="flex items-center gap-1 text-emerald-700">
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-current">
          <path d="M8 13.6 4.4 10l-1.4 1.4L8 16.4l9-9L15.6 6z" />
        </svg>
        Saved
      </span>
    );
  } else {
    content = <span className="text-slate-500">All changes saved</span>;
  }
  return (
    <p aria-live="polite" className="text-sm">
      {content}
    </p>
  );
}
