"""FastAPI app: the JSON API under /api and the static frontend at /."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.api import auth, chat, drafts, health
from app.core.config import Settings, get_settings
from app.core.db import create_db_engine, reset_database
from app.services.documents import Catalog


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        engine = create_db_engine(settings.database_path)
        reset_database(engine)
        app.state.engine = engine
        yield
        engine.dispose()

    app = FastAPI(title="Prelegal", lifespan=lifespan)
    # Loaded up front, so a missing or invalid catalog stops the app from starting.
    app.state.catalog = Catalog.load(settings.documents_path)
    app.dependency_overrides[get_settings] = lambda: settings
    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(chat.router)
    app.include_router(drafts.router)

    # Mounted last so the API routes above take precedence.
    if settings.static_dir.is_dir():
        app.mount("/", StaticFiles(directory=settings.static_dir, html=True), name="frontend")

    return app


app = create_app()
