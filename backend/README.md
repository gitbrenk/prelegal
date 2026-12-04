# Prelegal backend

FastAPI app (Python 3.13, uv). It serves the JSON API under `/api` and the static frontend build at `/`.

The database is SQLite. Every time the app starts it drops and recreates all tables, so it always starts empty.

## Commands

Run these from this `backend/` directory:

```powershell
uv sync                                        # install dependencies
uv run uvicorn app.main:app --reload           # dev server at http://localhost:8000
uv run pytest                                  # tests
uv run ruff check . ; uv run ruff format .     # lint and format
uv run mypy app                                # type check
```

To serve the frontend from the dev server, build it first (`npm run build` in `../frontend`). Without `../frontend/out` only the API is served.

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/auth/signup` | Create an account (`{email, password}`, password 8–128 chars) and sign in. 409 if the email is taken. |
| POST | `/api/auth/signin` | Sign in. 401 on a wrong email or password. |
| POST | `/api/auth/signout` | Sign out and clear the cookie. |
| GET | `/api/auth/me` | The signed-in user, or 401. |
| POST | `/api/chat` | One AI chat turn (below). 401 if not signed in, 503 if `OPENROUTER_API_KEY` is not set, 502 if the AI call fails. |
| GET | `/api/drafts` | The user's drafts, newest first: `[{id, documentId, title, updatedAt}]`. |
| POST | `/api/drafts` | Save a new draft (`{documentId, fields, messages}`); 201 with the draft. |
| GET | `/api/drafts/{id}` | One draft: `{id, documentId, title, fields, messages, createdAt, updatedAt}`. |
| PUT | `/api/drafts/{id}` | Replace a draft (same body as POST). |
| DELETE | `/api/drafts/{id}` | Delete a draft; 204. |

The drafts endpoints need a signed-in user (401 otherwise) and only ever see that user's drafts: another user's draft is a 404. A user can have at most 100 drafts (409 for one more). A draft's fields are kept to its document's own (with defaults filled in), its messages are at most 200, messages and fields together at most 200,000 characters, and its title is made from the document and the companies (e.g. "Mutual NDA: Acme & Globex"). An unknown `documentId` is a 422.

Sign-in sets an HttpOnly, SameSite=Lax session cookie (`prelegal_session`). The `sessions` table stores only a SHA-256 hash of the token. Passwords are hashed with Argon2 (pwdlib).

### AI chat

`POST /api/chat` takes `{messages, documentId, fields, today}`:
- the conversation so far (`user` and `assistant` messages, at most 60, each up to 4,000 characters, ending with a user message);
- the chosen document's id from `templates/documents.json`, or `null` before one is chosen (422 for an unknown id);
- the current field values, as text keyed by field key (at most 60, each up to 4,000 characters);
- the user's local date (`YYYY-MM-DD`).

Messages and field values together may be at most 30,000 characters, as every request goes to the paid LLM; the frontend drops the oldest messages to stay within it. There is no rate limit yet.

It returns `{reply, documentId, fields}`: the assistant's next message, the document (which the assistant may have chosen or changed) and the full set of fields with the user's answers applied. The server keeps no chat state.

The catalog (`templates/documents.json`) lists the 11 documents, their party roles and their key terms. Every document also has the party fields `party1Company`, `party1Name`, `party1Title`, `party1NoticeAddress` and the same for `party2`. When the document changes, values with the same key carry over and the rest start from the document's defaults.

The call goes through LiteLLM and OpenRouter to `gpt-oss-120b` on Cerebras only (`allow_fallbacks: false`). The prompt lists every document and its field keys, so the assistant can choose a document, offer the closest one for an unsupported request, and fill fields in the same turn. The current fields go to the model as a separate data message, not in the system prompt. Its Structured Output is `{reply, documentId, updates: [{key, value}]}`: flat and union-free, as strict structured outputs require. The server ignores unknown documents and fields.

## Layout

- `app/main.py`: app factory, startup (database reset), routers and the static mount.
- `app/core/`: settings (`PRELEGAL_*` env vars) and the database engine.
- `app/models/`: SQLModel tables (`users`, `sessions`, `drafts`).
- `app/schemas/`: request and response bodies.
- `app/services/`: business logic (password hashing, sessions, the AI chat, drafts).
- `app/api/`: routers.

## Settings

| Env var | Default |
|---------|---------|
| `PRELEGAL_DATABASE_PATH` | `backend/data/prelegal.db` |
| `PRELEGAL_STATIC_DIR` | `frontend/out` |
| `PRELEGAL_SESSION_MAX_AGE_SECONDS` | `604800` (7 days) |
| `PRELEGAL_COOKIE_SECURE` | `false` (set `true` behind HTTPS) |
| `PRELEGAL_DOCUMENTS_PATH` | `templates/documents.json` |
| `OPENROUTER_API_KEY` | none; the chat returns 503 without it |
| `OPENROUTER_MODEL` | `openai/gpt-oss-120b` |

Settings are also read from the repository's `.env` file, for runs outside Docker. Tests ignore `.env` and never call the real AI service.
