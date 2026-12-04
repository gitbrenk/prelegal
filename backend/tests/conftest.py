from collections.abc import AsyncIterator
from pathlib import Path

import pytest
from asgi_lifespan import LifespanManager
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture
def static_dir(tmp_path: Path) -> Path:
    directory = tmp_path / "static"
    directory.mkdir()
    (directory / "index.html").write_text("<h1>Prelegal</h1>")
    (directory / "404.html").write_text("<h1>Not found</h1>")
    return directory


@pytest.fixture
def settings(tmp_path: Path, static_dir: Path) -> Settings:
    # _env_file=None: tests must not depend on, or use the API key in, the real .env.
    return Settings(
        _env_file=None,
        database_path=tmp_path / "db" / "test.db",
        static_dir=static_dir,
        openrouter_api_key="test-key",
        openrouter_model="openai/gpt-oss-120b",
    )


@pytest.fixture
async def app(settings: Settings) -> AsyncIterator[FastAPI]:
    application = create_app(settings)
    async with LifespanManager(application):
        yield application


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
        yield http


async def sign_up(client: AsyncClient, email: str = "ada@example.com") -> None:
    """Sign up through the API; the client keeps the session cookie."""
    response = await client.post(
        "/api/auth/signup", json={"email": email, "password": "correct-horse"}
    )
    assert response.status_code == 201


@pytest.fixture
async def signed_in(client: AsyncClient) -> AsyncClient:
    """The client, signed in as a new user."""
    await sign_up(client)
    return client
