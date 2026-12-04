"""Request and response bodies for the AI chat API, and the LLM's structured output.

Fields are plain text keyed by field key (see app/services/documents.py), so
one model serves every document. The LLM's output is kept flat and union-free
(a list of key/value updates rather than an object with per-document keys),
as strict structured outputs require a fixed schema without `oneOf`.
"""

from datetime import date
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from pydantic.alias_generators import to_camel

MAX_MESSAGES = 60
MAX_MESSAGE_LENGTH = 4000
MAX_FIELDS = 60
MAX_FIELD_KEY_LENGTH = 60
MAX_FIELD_LENGTH = 4000
# Characters across all messages and field values. Every request is sent to
# the paid LLM, so its total size is capped too.
MAX_REQUEST_TEXT = 30_000


def check_fields(fields: dict[str, str]) -> dict[str, str]:
    """Field keys and values are bounded, like everything else from the browser."""
    for key, value in fields.items():
        if len(key) > MAX_FIELD_KEY_LENGTH or len(value) > MAX_FIELD_LENGTH:
            raise ValueError(f"field {key[:MAX_FIELD_KEY_LENGTH]!r} is too long")
    return fields


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, validate_by_name=True)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=MAX_MESSAGE_LENGTH)


class ChatRequest(CamelModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=MAX_MESSAGES)
    # The document being drafted, or null before one is chosen.
    document_id: str | None
    fields: dict[str, str] = Field(max_length=MAX_FIELDS)
    # The user's local date, so "today" means the same to the model as to the user.
    today: date

    _check_fields = field_validator("fields")(check_fields)

    @model_validator(mode="after")
    def _check_conversation(self) -> Self:
        if self.messages[-1].role != "user":
            raise ValueError("The last message must be from the user")
        total = sum(len(m.content) for m in self.messages) + sum(map(len, self.fields.values()))
        if total > MAX_REQUEST_TEXT:
            raise ValueError(f"The request is too long (over {MAX_REQUEST_TEXT} characters)")
        return self


class FieldUpdate(BaseModel):
    key: str = Field(
        description="A field key of the document in documentId (the one chosen this turn, "
        "if any), including the party fields."
    )
    value: str = Field(description="The field's new value.")


class LlmTurn(CamelModel):
    """The LLM's structured output for one turn."""

    reply: str = Field(description="The next message to the user.")
    document_id: str | None = Field(
        description="The id of the document being drafted, or null if none is chosen yet."
    )
    updates: list[FieldUpdate] = Field(
        description="Fields whose values the user gave or changed this turn. Leave out "
        "unchanged fields and fields whose values the user has not given."
    )


class ChatResponse(CamelModel):
    reply: str
    document_id: str | None
    fields: dict[str, str]
