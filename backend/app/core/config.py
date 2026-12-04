"""Application settings, read from environment variables prefixed PRELEGAL_."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="PRELEGAL_")

    # SQLite file. It is wiped and recreated every time the app starts.
    database_path: Path = BACKEND_DIR / "data" / "prelegal.db"
    # The static frontend build (`next build` output). Not served if missing.
    static_dir: Path = BACKEND_DIR.parent / "frontend" / "out"

    session_cookie_name: str = "prelegal_session"
    session_max_age_seconds: int = 60 * 60 * 24 * 7
    # Set to true when the app is served over HTTPS.
    cookie_secure: bool = False


@lru_cache
def get_settings() -> Settings:
    return Settings()
