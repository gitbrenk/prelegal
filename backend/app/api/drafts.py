"""A signed-in user's drafts: list, open, save and delete."""

from fastapi import APIRouter, HTTPException, status

from app.api.auth import CurrentUser
from app.core.db import DbSession
from app.core.deps import CatalogDep
from app.models.draft import Draft
from app.models.user import User
from app.schemas.drafts import DraftIn, DraftOut, DraftSummary
from app.services import drafts as drafts_service

router = APIRouter(prefix="/api/drafts", tags=["drafts"])


def _user_id(user: User) -> int:
    assert user.id is not None  # a stored user always has an id
    return user.id


def _owned_draft(db: DbSession, user: User, draft_id: int) -> Draft:
    """The user's draft, or 404 (also for another user's draft)."""
    draft = drafts_service.get_draft(db, _user_id(user), draft_id)
    if draft is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Draft not found")
    return draft


def _save(
    db: DbSession, user: User, body: DraftIn, catalog: CatalogDep, draft: Draft | None = None
) -> DraftOut:
    try:
        saved = drafts_service.save_draft(db, _user_id(user), body, catalog, draft)
    except drafts_service.UnknownDocumentError:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Unknown document") from None
    except drafts_service.TooManyDraftsError:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"You have {drafts_service.MAX_DRAFTS_PER_USER} documents, the most allowed",
        ) from None
    return DraftOut.model_validate(saved, from_attributes=True)


@router.get("")
def list_drafts(user: CurrentUser, db: DbSession) -> list[DraftSummary]:
    return [
        DraftSummary.model_validate(draft, from_attributes=True)
        for draft in drafts_service.list_drafts(db, _user_id(user))
    ]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_draft(body: DraftIn, user: CurrentUser, db: DbSession, catalog: CatalogDep) -> DraftOut:
    return _save(db, user, body, catalog)


@router.get("/{draft_id}")
def get_draft(draft_id: int, user: CurrentUser, db: DbSession) -> DraftOut:
    return DraftOut.model_validate(_owned_draft(db, user, draft_id), from_attributes=True)


@router.put("/{draft_id}")
def update_draft(
    draft_id: int, body: DraftIn, user: CurrentUser, db: DbSession, catalog: CatalogDep
) -> DraftOut:
    return _save(db, user, body, catalog, _owned_draft(db, user, draft_id))


@router.delete("/{draft_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_draft(draft_id: int, user: CurrentUser, db: DbSession) -> None:
    drafts_service.delete_draft(db, _owned_draft(db, user, draft_id))
