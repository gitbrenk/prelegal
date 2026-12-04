"""AI chat for drafting a legal document. Open to everyone: there is no sign-in UI yet."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.config import SettingsDep
from app.schemas.chat import ChatRequest, ChatResponse
from app.services import chat as chat_service
from app.services.documents import Catalog

router = APIRouter(prefix="/api/chat", tags=["chat"])


def get_catalog(request: Request) -> Catalog:
    catalog: Catalog = request.app.state.catalog
    return catalog


CatalogDep = Annotated[Catalog, Depends(get_catalog)]


@router.post("")
async def chat(body: ChatRequest, catalog: CatalogDep, settings: SettingsDep) -> ChatResponse:
    """Send the conversation, document and fields; get the reply and the updated ones."""
    if body.document_id is not None and catalog.get(body.document_id) is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Unknown document")
    try:
        return await chat_service.run_chat_turn(body, catalog, settings)
    except chat_service.ChatNotConfiguredError as error:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "The AI chat is not configured"
        ) from error
    except chat_service.ChatFailedError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, "The AI chat is not available right now"
        ) from error
