# Prelegal frontend

A Next.js app for drafting a Mutual Non-Disclosure Agreement (Jira PL-3). You fill in the key details in a form, the agreement updates in a live preview, and you can download it as a PDF.

The agreement text is the [Common Paper Mutual NDA](https://commonpaper.com/standards/mutual-nda/1.0), used under CC BY 4.0. The app reads it from `../templates/Mutual-NDA.md` when it is built.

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

`next build` must run in `frontend/`, with the repository's `templates/` folder next to it. The page is prerendered at build time, so the template is read then.

## How it works

- `src/lib/nda.ts`: the document model. It parses the standard terms template, fills in the form values, and builds one `NdaDocument` that both the preview and the PDF are drawn from.
- `src/lib/templates.ts`: reads the template on the server.
- `src/components/NdaCreator.tsx`: holds the form state and handles the PDF download.
- `src/components/NdaForm.tsx`, `NdaPreview.tsx` and `NdaPdf.tsx`: the form, the HTML preview and the PDF layout.

The PDF is generated in the browser with [`@react-pdf/renderer`](https://react-pdf.org), loaded only when you click **Download PDF**. Its built-in Times font covers Latin characters only, so text in other scripts (for example Greek, Cyrillic or Chinese) doesn't show correctly in the PDF yet.
