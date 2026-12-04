# Prelegal frontend

A Next.js app for drafting legal agreements. You chat with an AI assistant (Jira PL-5), which finds out what you need, picks one of the 11 supported documents (PL-6) or offers the closest one, and fills in its key terms as you answer. You can also choose the document from a dropdown. The agreement updates in a live preview, and you can download it as a PDF.

Users sign up or sign in (PL-7). Their documents, with the chat, are saved as they work, and listed on the dashboard to open again or delete. Every document carries a disclaimer that it is a draft, subject to legal review.

Pages:
- `/login/`: sign in or create an account.
- `/`: My documents (signed in).
- `/draft/` (a new document) and `/draft/?id=N` (a saved one): the chat and preview editor (signed in).

The agreement texts are [Common Paper](https://commonpaper.com)'s standard terms, used under CC BY 4.0. The app reads `../templates/documents.json` (the list of documents and their key terms) and the templates when it is built.

## Commands

Run these from this `frontend/` directory, with npm:

```bash
npm install
npm run dev     # start the dev server at http://localhost:3000
npm test        # run the unit tests (Vitest)
npm run lint    # run ESLint
npm run build   # static export to out/
```

The app is a [static export](https://nextjs.org/docs/app/guides/static-exports) (`output: "export"`): `npm run build` writes plain HTML, CSS and JS to `out/`, and the FastAPI backend serves that folder at http://localhost:8000 (see [../backend/README.md](../backend/README.md)). There is no Next.js server in production, so features that need one (route handlers, server actions, dynamic rendering) are not available; API calls go to the backend under `/api`.

`next build` must run in `frontend/`, with the repository's `templates/` folder next to it. The page is prerendered at build time, so the templates are read then.

## How it works

- `src/app/layout.tsx` wraps every page in `AuthProvider` (`src/components/auth/`), which asks `/api/auth/me` who is signed in. Pages in `src/app/(app)/` share a layout with `RequireAuth` (signed-out users go to `/login/`), the header and the footer. The API checks the session on every call; this only decides what to show.
- `src/lib/api.ts`: the shared fetch helper (JSON, zod validation, messages for each error status); `src/lib/auth.ts` and `src/lib/drafts.ts` use it.
- `src/components/DraftEditor.tsx`: opens the draft in the URL (or a new one) and saves it with `src/lib/useAutosave.ts`: a moment after each change, one save at a time, so two quick changes can't create two drafts. A new draft is created on its first save, once a document is chosen, and the URL is then pointed at it.
- `src/components/Dashboard.tsx`: the list of drafts.
- `src/components/ui/`: buttons, text fields, spinner and logo shared by the screens.
- `src/lib/disclaimer.ts`: the draft disclaimer, shown in the app, the preview and on every PDF page.
- `src/lib/load-documents.ts`: reads and validates `documents.json` and parses the templates it lists; `src/lib/templates.ts` calls it from the templates folder at build time (server only).
- `src/lib/template.ts`: parses a standard terms template (nested numbered lists with key-term spans) into clauses.
- `src/lib/catalog.ts`: the document types and the field rules (the same eight party fields for every document; shared values carry over when the document changes).
- `src/lib/document.ts`: builds one `RenderedDocument` (a generated cover page listing the key terms, a signature block, the standard terms) that both the preview and the PDF are drawn from.
- `src/lib/chat.ts`: calls the backend's `POST /api/chat` and validates the answer with zod.
- `src/components/DocumentCreator.tsx`: holds the chosen document, its fields and the conversation, the document dropdown (locked while a chat reply is pending, since the reply replaces the state) and the PDF download.
- `src/components/Chat.tsx`, `DocumentPreview.tsx` and `DocumentPdf.tsx`: the chat, the HTML preview and the PDF layout.

Fields are plain text keyed by field key (for example `governingLaw` or `party1Company`). Key terms in the standard terms stay as references (shown in bold) to the cover page, as in Common Paper's own documents.

The chat needs the backend, so use the app at http://localhost:8000 (or your `PRELEGAL_PORT`) after `npm run build`; under `npm run dev` the chat has no `/api` to call. Component tests use React Testing Library in jsdom.

The PDF is generated in the browser with [`@react-pdf/renderer`](https://react-pdf.org), loaded only when you click **Download PDF**. Its built-in Times font covers Latin characters only, so text in other scripts (for example Greek, Cyrillic or Chinese) doesn't show correctly in the PDF yet.
