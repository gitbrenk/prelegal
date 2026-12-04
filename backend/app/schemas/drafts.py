"""Request and response bodies for the drafts API (a user's saved documents)."""

from datetime import UTC, datetime
from typing import Self

from pydantic import Field, field_validator, model_validator

from app.schemas.chat import (
    MAX_FIELDS,
    CamelModel,
    ChatMessage,
    check_fields,
)

# A saved conversation may be longer than one chat request: the chat sends
# only the most recent messages.
MAX_DRAFT_MESSAGES = 200
# Characters across a draft's messages and field values, so one draft can't
# grow without bound.
MAX_DRAFT_TEXT = 200_000


class DraftIn(CamelModel):
    """The whole state of a draft. Every save replaces it."""

    document_id: str
    fields: dict[str, str] = Field(max_length=MAX_FIELDS)
    messages: list[ChatMessage] = Field(max_length=MAX_DRAFT_MESSAGES)

    _check_fields = field_validator("fields")(check_fields)

    @model_validator(mode="after")
    def _check_size(self) -> Self:
        total = sum(len(m.content) for m in self.messages) + sum(map(len, self.fields.values()))
        if total > MAX_DRAFT_TEXT:
            raise ValueError(f"The draft is too long (over {MAX_DRAFT_TEXT} characters)")
        return self


class DraftSummary(CamelModel):
    id: int
    document_id: str
    title: str
    updated_at: datetime

    @field_validator("updated_at", "created_at", check_fields=False)
    @classmethod
    def _as_utc(cls, value: datetime) -> datetime:
        # SQLite drops the time zone; every stored time is UTC.
        return value if value.tzinfo else value.replace(tzinfo=UTC)


class DraftOut(DraftSummary):
    fields: dict[str, str]
    messages: list[ChatMessage]
    created_at: datetime
