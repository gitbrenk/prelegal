"""AI chat for drafting a Mutual NDA. Open to everyone: there is no sign-in UI yet."""

from fastapi import APIRouter, HTTPException, status

from app.core.config import SettingsDep
from app.schemas.chat import ChatRequest, ChatTurn
from app.services import chat as chat_service

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("")
async def chat(body: ChatRequest, settings: SettingsDep) -> ChatTurn:
    """Send the conversation and the current fields; get the reply and updated fields."""
    try:
        return await chat_service.run_chat_turn(body, settings)
    except chat_service.ChatNotConfiguredError as error:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "The AI chat is not configured"
        ) from error
    except chat_service.ChatFailedError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, "The AI chat is not available right now"
        ) from error
