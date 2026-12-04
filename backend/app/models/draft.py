"""Documents users have drafted, kept so they can come back to them."""

from datetime import datetime

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel

from app.models.user import utc_now


class Draft(SQLModel, table=True):
    """A user's document: the catalog document, its field values and the chat so far.

    JSON columns are replaced as a whole on every save (SQLAlchemy does not see
    changes made inside them).
    """

    __tablename__ = "drafts"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True, ondelete="CASCADE")
    document_id: str
    title: str
    fields: dict[str, str] = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    messages: list[dict[str, str]] = Field(
        default_factory=list, sa_column=Column(JSON, nullable=False)
    )
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now, index=True)
