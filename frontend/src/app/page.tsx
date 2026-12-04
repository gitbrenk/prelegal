import { NdaCreator } from "@/components/NdaCreator";
import { loadMutualNdaTerms } from "@/lib/templates";

export default function Home() {
  const terms = loadMutualNdaTerms();

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-8">
      <header className="mb-8 space-y-2">
        <p className="text-sm font-semibold tracking-wide text-zinc-500 uppercase">Prelegal</p>
        <h1 className="text-3xl font-bold text-zinc-900">Mutual NDA creator</h1>
        <p className="max-w-2xl text-zinc-600">
          Chat with the assistant about your agreement. It asks for the key details and fills in
          the Mutual NDA as you answer, and you can download the finished document as a PDF.
        </p>
      </header>
      <NdaCreator terms={terms} />
      <footer className="mt-12 text-xs text-zinc-500">
        Based on the Common Paper Mutual NDA (Version 1.0), used under{" "}
        <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">
          CC BY 4.0
        </a>
        . This tool does not give legal advice.
      </footer>
    </main>
  );
}
