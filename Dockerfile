# One image: the Next.js frontend is built to static files and served by FastAPI.

# --- Frontend: static export to /src/frontend/out ---
FROM node:24-slim AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# The page reads ../templates (documents.json and the templates) at build time.
COPY templates/ /src/templates/
RUN npm run build

# --- Backend dependencies, installed with uv ---
FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim AS backend
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /app
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY backend/app ./app
# The AI chat's document catalog, shared with the frontend.
COPY templates/documents.json ./documents.json

# --- Runtime ---
FROM python:3.13-slim-bookworm
RUN useradd --create-home --uid 1000 app
WORKDIR /app
COPY --from=backend /app /app
COPY --from=frontend /src/frontend/out /app/static
RUN mkdir -p /app/data && chown app:app /app/data
USER app
ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PRELEGAL_STATIC_DIR=/app/static \
    PRELEGAL_DATABASE_PATH=/app/data/prelegal.db \
    PRELEGAL_DOCUMENTS_PATH=/app/documents.json
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
