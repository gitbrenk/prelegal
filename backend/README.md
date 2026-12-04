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

Sign-in sets an HttpOnly, SameSite=Lax session cookie (`prelegal_session`). The `sessions` table stores only a SHA-256 hash of the token. Passwords are hashed with Argon2 (pwdlib).

## Layout

- `app/main.py`: app factory, startup (database reset), routers and the static mount.
- `app/core/`: settings (`PRELEGAL_*` env vars) and the database engine.
- `app/models/`: SQLModel tables (`users`, `sessions`).
- `app/schemas/`: request and response bodies.
- `app/services/`: business logic (password hashing, sessions).
- `app/api/`: routers.

## Settings

| Env var | Default |
|---------|---------|
| `PRELEGAL_DATABASE_PATH` | `backend/data/prelegal.db` |
| `PRELEGAL_STATIC_DIR` | `frontend/out` |
| `PRELEGAL_SESSION_MAX_AGE_SECONDS` | `604800` (7 days) |
| `PRELEGAL_COOKIE_SECURE` | `false` (set `true` behind HTTPS) |
