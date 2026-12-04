"""Saving, listing and deleting a user's drafts.

Every lookup is scoped to the user, so another user's draft is simply not
found: its existence is not revealed.
"""

from sqlmodel import Session, col, func, select

from app.models.draft import Draft
from app.models.user import utc_now
from app.schemas.documents import DocumentSpec
from app.schemas.drafts import DraftIn
from app.services.documents import Catalog, fields_for_document

MAX_TITLE_LENGTH = 120
# Drafts per user, so one account can't fill the database.
MAX_DRAFTS_PER_USER = 100


class UnknownDocumentError(Exception):
    """The draft names a document that is not in the catalog."""


class TooManyDraftsError(Exception):
    """The user already has MAX_DRAFTS_PER_USER drafts."""


def derive_title(document: DocumentSpec, fields: dict[str, str]) -> str:
    """The document's name and the parties' companies, e.g. "Mutual NDA: Acme & Globex"."""
    parties = [fields.get(f"party{n}Company", "").strip() for n in (1, 2)]
    named = " & ".join(party for party in parties if party)
    title = f"{document.short_name}: {named}" if named else document.name
    return title[:MAX_TITLE_LENGTH]


def list_drafts(db: Session, user_id: int) -> list[Draft]:
    statement = select(Draft).where(Draft.user_id == user_id).order_by(col(Draft.updated_at).desc())
    return list(db.exec(statement).all())


def get_draft(db: Session, user_id: int, draft_id: int) -> Draft | None:
    draft = db.get(Draft, draft_id)
    return draft if draft is not None and draft.user_id == user_id else None


def save_draft(
    db: Session, user_id: int, data: DraftIn, catalog: Catalog, draft: Draft | None = None
) -> Draft:
    """Create a draft from `data`, or replace `draft` with it."""
    document = catalog.get(data.document_id)
    if document is None:
        raise UnknownDocumentError(data.document_id)
    if draft is None:
        count = db.exec(select(func.count()).where(Draft.user_id == user_id)).one()
        if count >= MAX_DRAFTS_PER_USER:
            raise TooManyDraftsError
    fields = fields_for_document(document, data.fields)
    if draft is None:
        draft = Draft(user_id=user_id, document_id=document.id, title="")
    draft.document_id = document.id
    draft.fields = fields
    draft.messages = [message.model_dump() for message in data.messages]
    draft.title = derive_title(document, fields)
    draft.updated_at = utc_now()
    db.add(draft)
    db.commit()
    db.refresh(draft)
    return draft


def delete_draft(db: Session, draft: Draft) -> None:
    db.delete(draft)
    db.commit()
