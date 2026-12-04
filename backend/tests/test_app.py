from pathlib import Path

from asgi_lifespan import LifespanManager
from httpx import ASGITransport, AsyncClient
from sqlmodel import Session, select

from app.core.config import Settings
from app.main import create_app
from app.models.user import User


async def test_health(client: AsyncClient) -> None:
    response = await client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


async def test_serves_frontend(client: AsyncClient) -> None:
    index = await client.get("/")
    missing = await client.get("/no-such-page")

    assert index.status_code == 200
    assert "Prelegal" in index.text
    assert missing.status_code == 404
    assert "Not found" in missing.text


async def test_runs_without_frontend_build(tmp_path: Path) -> None:
    settings = Settings(database_path=tmp_path / "test.db", static_dir=tmp_path / "missing")
    app = create_app(settings)
    async with (
        LifespanManager(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        assert (await client.get("/api/health")).status_code == 200
        assert (await client.get("/")).status_code == 404


async def test_database_is_recreated_on_start(settings: Settings) -> None:
    app = create_app(settings)
    async with LifespanManager(app):
        with Session(app.state.engine) as db:
            db.add(User(email="old@example.com", password_hash="x"))
            db.commit()

    restarted = create_app(settings)
    async with LifespanManager(restarted):
        with Session(restarted.state.engine) as db:
            assert db.exec(select(User)).all() == []


async def test_serves_frontend_pages_with_trailing_slash(
    client: AsyncClient, static_dir: Path
) -> None:
    # The frontend is exported with trailingSlash, as login/index.html and so on.
    (static_dir / "login").mkdir()
    (static_dir / "login" / "index.html").write_text("<h1>Sign in</h1>")

    page = await client.get("/login/")
    redirect = await client.get("/login")

    assert page.status_code == 200
    assert "Sign in" in page.text
    assert redirect.status_code in (301, 307)
    assert redirect.headers["location"].endswith("/login/")
