"""Application settings, read from environment variables prefixed PRELEGAL_.

The repository's .env is read too, for local runs outside Docker; in the
container docker compose passes it in as environment variables.
"""

from functools import lru_cache
from pathlib import Path
from typing import Annotated

from fastapi import Depends
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="PRELEGAL_",
        env_file=BACKEND_DIR.parent / ".env",
        # .env also holds settings for other tools, such as PRELEGAL_PORT for docker compose.
        extra="ignore",
        validate_by_name=True,
    )

    # SQLite file. It is wiped and recreated every time the app starts.
    database_path: Path = BACKEND_DIR / "data" / "prelegal.db"
    # The static frontend build (`next build` output). Not served if missing.
    static_dir: Path = BACKEND_DIR.parent / "frontend" / "out"
    # The catalog of documents the AI chat can draft (shared with the frontend).
    documents_path: Path = BACKEND_DIR.parent / "templates" / "documents.json"

    session_cookie_name: str = "prelegal_session"
    session_max_age_seconds: int = 60 * 60 * 24 * 7
    # Set to true when the app is served over HTTPS.
    cookie_secure: bool = False

    # AI chat, through LiteLLM and OpenRouter. Without a key the chat API returns 503.
    openrouter_api_key: str | None = Field(default=None, validation_alias="OPENROUTER_API_KEY")
    # OpenRouter model ID; LiteLLM is given it as openrouter/<id>.
    openrouter_model: str = Field(
        default="openai/gpt-oss-120b", validation_alias="OPENROUTER_MODEL"
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()


SettingsDep = Annotated[Settings, Depends(get_settings)]
