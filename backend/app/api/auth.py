"""Sign up, sign in, sign out and the current user.

Sessions use an HttpOnly cookie. The frontend is served from the same origin,
so the browser sends the cookie with every API call.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from app.core.config import Settings, get_settings
from app.core.db import DbSession
from app.models.user import User
from app.schemas.auth import SignInRequest, SignUpRequest, UserOut
from app.services import auth as auth_service

router = APIRouter(prefix="/api/auth", tags=["auth"])

SettingsDep = Annotated[Settings, Depends(get_settings)]


def _set_session_cookie(response: Response, token: str, settings: Settings) -> None:
    response.set_cookie(
        key=settings.session_cookie_name,
        value=token,
        max_age=settings.session_max_age_seconds,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )


def _start_session(response: Response, db: DbSession, user: User, settings: Settings) -> UserOut:
    token = auth_service.create_session(db, user, settings.session_max_age_seconds)
    _set_session_cookie(response, token, settings)
    return UserOut.model_validate(user, from_attributes=True)


def current_user(request: Request, db: DbSession, settings: SettingsDep) -> User:
    token = request.cookies.get(settings.session_cookie_name)
    user = auth_service.get_session_user(db, token) if token else None
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not signed in")
    return user


CurrentUser = Annotated[User, Depends(current_user)]


@router.post("/signup", status_code=status.HTTP_201_CREATED)
def sign_up(
    body: SignUpRequest, response: Response, db: DbSession, settings: SettingsDep
) -> UserOut:
    try:
        user = auth_service.create_user(db, body.email, body.password)
    except auth_service.EmailTakenError:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "An account with this email already exists"
        ) from None
    return _start_session(response, db, user, settings)


@router.post("/signin")
def sign_in(
    body: SignInRequest, response: Response, db: DbSession, settings: SettingsDep
) -> UserOut:
    user = auth_service.authenticate(db, body.email, body.password)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    return _start_session(response, db, user, settings)


@router.post("/signout", status_code=status.HTTP_204_NO_CONTENT)
def sign_out(request: Request, response: Response, db: DbSession, settings: SettingsDep) -> None:
    token = request.cookies.get(settings.session_cookie_name)
    if token:
        auth_service.end_session(db, token)
    response.delete_cookie(
        settings.session_cookie_name,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


@router.get("/me")
def me(user: CurrentUser) -> UserOut:
    return UserOut.model_validate(user, from_attributes=True)
