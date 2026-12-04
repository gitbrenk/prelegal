# prelegal
Platform for drafting common legal documents

> **Status: In progress** — this project is under active development and is expected to be completed by **December 9, 2026**.

## Run it

You need [Docker](https://docs.docker.com/get-started/get-docker/) installed and running. Copy `.env.example` to `.env` and fill in the values (the AI chat needs `OPENROUTER_API_KEY`), then:

```bash
# Mac
scripts/start-mac.sh
scripts/stop-mac.sh

# Linux
scripts/start-linux.sh
scripts/stop-linux.sh
```

```powershell
# Windows
.\scripts\start-windows.ps1
.\scripts\stop-windows.ps1
```

The app runs at http://localhost:8000 (if that port is taken, set `PRELEGAL_PORT` in `.env`, e.g. `PRELEGAL_PORT=8010`). It is one container: the frontend is built to static files and served by the FastAPI backend. The SQLite database is recreated empty every time the app starts, so accounts and saved documents last until the next restart.

## Project layout

- `templates/`: Common Paper legal agreement templates (CC BY 4.0), listed in `catalog.json`, and `documents.json`: the 11 documents the app can draft and their key terms, shared by the frontend and the backend.
- `frontend/`: the Next.js web app, built as a static export: sign up or sign in, then draft any of the 11 documents with an AI chat, with a live preview and PDF download; drafts are saved to your account as you work. See [frontend/README.md](frontend/README.md).
- `backend/`: the FastAPI app: API (health, sign up and sign in, AI chat, saved drafts) and serving the frontend. See [backend/README.md](backend/README.md).
- `scripts/`: start and stop scripts.
- `Dockerfile`, `docker-compose.yml`: the container build.
