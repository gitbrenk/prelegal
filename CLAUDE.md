# Prelegal Project

## Overview

This is a SaaS product to allow users to draft legal agreements based on templates in the templates directory.
The user can carry out AI chat in order to establish what document they want and how to fill in the fields.
The available documents are covered in the catalog.json file in the project root, included here:

@catalog.json

The goal is to support all 11 document types via AI chat, with full user authentication and document persistence. (The catalog lists 12 files because the Mutual NDA has a separate cover page.)

## Current status

So far the project has:
- `templates/` and `catalog.json`: the Common Paper templates (PL-2). `templates/documents.json` (PL-6) lists the 11 documents the app drafts, with their party roles and key-term fields; the frontend (at build time) and the backend both read it.
- `frontend/`: a Next.js legal agreement drafter (PL-3, PL-5, PL-6, PL-7). Users sign up or sign in at `/login/`; `/` lists their saved documents (open, delete, new) and `/draft/?id=N` is the editor, which autosaves the document, its fields and the chat. The user chats with an AI assistant, which picks the document (or offers the closest supported one) and fills in its fields; the user can also pick the document from a dropdown. Every document gets a generated cover page (key terms and signature block) followed by its standard terms, and a disclaimer that it is a draft subject to legal review (in the app, the preview and every PDF page). The user sees a live preview and downloads a PDF generated in the browser. Since PL-4 it is built as a static export. See `frontend/README.md`.
- `backend/`: a FastAPI uv project (PL-4) that serves the static frontend at `/` and the JSON API under `/api`. See `backend/README.md`.
  - SQLite database, dropped and recreated on every start, with `users`, `sessions` and `drafts` tables (so accounts and saved documents last until the app restarts).
  - Endpoints: `GET /api/health`, `POST /api/auth/signup`, `/signin`, `/signout`, `GET /api/auth/me`, `POST /api/chat` (PL-5) and `/api/drafts` (PL-7: list, create, get, replace, delete the user's own drafts).
  - The chat is stateless: the browser sends the conversation, the chosen document and its fields, and gets back the reply, the document and the updated fields. It and the drafts API need a signed-in user (401 otherwise).
  - Sessions use an HttpOnly cookie (`prelegal_session`); only a SHA-256 hash of the token is stored. Passwords are hashed with Argon2 (pwdlib).
- `Dockerfile`, `docker-compose.yml` and start/stop scripts in `scripts/` (PL-4).

All 11 document types in the catalog are supported (the Mutual NDA cover page template is not used; its cover page is generated like the others).

## Development process

When instructed to build a feature:
1. Always use the feature-dev plugin
2. Use your Atlassian tools to read the feature instructions from Jira
3. Develop the feature - do not skip any step from the feature-dev 7 step process
4. Thoroughly test the feature with unit tests and integration tests and fix any issues
5. Submit a PR using your github tools. The GitHub MCP token cannot create pull requests on this repo (403) and `gh` is not installed, so push the branch and give the user the compare link (`https://github.com/gitbrenk/prelegal/pull/new/<branch>`) with a ready PR description.

## AI design

When writing code to make calls to LLMs, use your Cerebras skill to use LiteLLM via OpenRouter to the `openrouter/openai/gpt-oss-120b` model with Cerebras as the inference provider. You should use Structured Outputs so that you can interpret the results and populate fields in the legal document.

The implementation is in `backend/app/services/chat.py`. Besides the skill's settings it sends `"allow_fallbacks": false` (otherwise OpenRouter quietly routes to other providers, whose output was much worse) and `max_tokens` (OpenRouter otherwise reserves credit for the model's 40,960-token default). Keep the structured output model free of unions: strict structured outputs reject `oneOf`.

To add a document type, add its template to `templates/` and an entry to `templates/documents.json` (id, names, description, template, party roles, key-term fields). Fields with the same key in different documents must mean the same thing, because they carry over when the user switches document (a backend test checks the labels match).

There is an OPENROUTER_API_KEY (and OPENROUTER_MODEL) in the .env file in the project root. `.env` is passed to the container through `docker-compose.yml`; `.env.example` lists the settings.

## Technical design

- **One Docker image** (multi-stage `Dockerfile`): Node 24 runs `next build` to produce the static export, uv installs the backend dependencies, and the runtime is a slim Python 3.13 image running uvicorn as a non-root user. The image serves the frontend from `/app/static`.
- **Backend** in `backend/`: a uv project using FastAPI, SQLModel and pydantic-settings, laid out as `app/{core,api,models,schemas,services}`. Settings come from `PRELEGAL_*` env vars (`app/core/config.py`). Tests use pytest and httpx `AsyncClient`. Lint with ruff; type check with `mypy` (strict).
- **Frontend** in `frontend/`: Next.js with `output: "export"` and `trailingSlash: true` (pages are exported as `login/index.html` and so on, which the backend's static file server needs). Sign-in is checked in the browser (`AuthProvider` asks `/api/auth/me`); the API enforces it. Pages under `src/app/(app)/` need a signed-in user. Pages that read the URL's query (`useSearchParams`) must render inside `<Suspense>`. There is no Next.js server in production, so don't use route handlers, server actions, dynamic rendering or PPR (`cacheComponents`). Server Components run only at build time. Call the backend under `/api` (same origin, so the session cookie is sent automatically). Uses npm.
- **Database**: SQLite, created from scratch each time the app starts (the container has no volume for it). It has a users table for sign up and sign in.
- **Scripts** in `scripts/`. The start scripts check that Docker is installed and running, then run `docker compose up --build --detach --wait`. The stop scripts run `docker compose down`.

```bash
# Mac
scripts/start-mac.sh    # Start
scripts/stop-mac.sh     # Stop

# Linux
scripts/start-linux.sh
scripts/stop-linux.sh

# Windows
scripts/start-windows.ps1
scripts/stop-windows.ps1
```

The app (backend and frontend) is available at http://localhost:8000 by default. Set `PRELEGAL_PORT` in `.env` to use another host port. On this machine port 8000 is taken by another program, so `.env` sets `PRELEGAL_PORT=8010`.

## Commands

```bash
# backend/
uv run pytest
uv run ruff check . && uv run ruff format --check .
uv run mypy app
uv run uvicorn app.main:app --reload   # dev server; serves ../frontend/out if it has been built

# frontend/
npm test
npm run lint
npx tsc --noEmit
npm run build                          # static export to out/
```
