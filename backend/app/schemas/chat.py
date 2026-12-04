"""Request and response bodies for the AI chat API.

`NdaFields` is used both in the API and as the LLM's structured output, so it
stays flat and union-free: strict structured outputs do not accept `oneOf`.
A term is a number of years, or null for "until terminated" / "perpetual".
JSON keys are camelCase to match the frontend.

Text lengths are checked by validators rather than schema constraints, for
the same reason: the schema is sent to the LLM as is. They cap what a request
can send to the (paid) LLM.
"""

from datetime import date
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from pydantic.alias_generators import to_camel

MIN_YEARS = 1
MAX_YEARS = 99
MAX_MESSAGES = 60
MAX_MESSAGE_LENGTH = 4000
MAX_LONG_TEXT = 4000  # purpose and modifications
MAX_SHORT_TEXT = 500  # every other text field


def _check_length(text: str, limit: int) -> str:
    if len(text) > limit:
        raise ValueError(f"must be at most {limit} characters")
    return text


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, validate_by_name=True)


class Party(CamelModel):
    company: str
    name: str
    title: str
    notice_address: str

    @field_validator("*")
    @classmethod
    def _short(cls, text: str) -> str:
        return _check_length(text, MAX_SHORT_TEXT)


class NdaFields(CamelModel):
    purpose: str
    effective_date: str = Field(description="ISO date YYYY-MM-DD, or empty if not known.")
    mnda_term_years: int | None = Field(
        description="Years until the MNDA expires, or null if it continues until terminated."
    )
    confidentiality_term_years: int | None = Field(
        description="Years confidential information is protected, or null for in perpetuity."
    )
    governing_law: str = Field(description="A US state, e.g. Delaware.")
    jurisdiction: str = Field(description="City or county and state of the courts.")
    modifications: str
    party1: Party
    party2: Party

    @field_validator("purpose", "modifications")
    @classmethod
    def _long(cls, text: str) -> str:
        return _check_length(text, MAX_LONG_TEXT)

    @field_validator("effective_date", "governing_law", "jurisdiction")
    @classmethod
    def _short(cls, text: str) -> str:
        return _check_length(text, MAX_SHORT_TEXT)

    @field_validator("mnda_term_years", "confidentiality_term_years")
    @classmethod
    def _clamp_years(cls, years: int | None) -> int | None:
        # Kept out of the schema itself: the LLM's value is clamped, not rejected.
        return None if years is None else min(max(years, MIN_YEARS), MAX_YEARS)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=MAX_MESSAGE_LENGTH)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=MAX_MESSAGES)
    fields: NdaFields
    # The user's local date, so "today" means the same to the model as to the user.
    today: date

    @model_validator(mode="after")
    def _ends_with_user(self) -> Self:
        if self.messages[-1].role != "user":
            raise ValueError("The last message must be from the user")
        return self


class ChatTurn(CamelModel):
    """The assistant's turn: what to say, and the fields with the user's answers applied."""

    reply: str = Field(description="The next message to the user.")
    fields: NdaFields
