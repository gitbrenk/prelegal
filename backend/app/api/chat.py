"""AI chat for drafting a legal document. Signed-in users only, as each turn calls the paid LLM."""

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.auth import current_user
from app.core.config import SettingsDep
from app.core.deps import CatalogDep
from app.schemas.chat import ChatRequest, ChatResponse
from app.services import chat as chat_service

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("", dependencies=[Depends(current_user)])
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
