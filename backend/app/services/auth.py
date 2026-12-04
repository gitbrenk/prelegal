"""Sign-up, sign-in and session logic, kept out of the route handlers."""

import hashlib
import secrets
from datetime import UTC, datetime, timedelta

from pwdlib import PasswordHash
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.models.user import AuthSession, User, utc_now

password_hasher = PasswordHash.recommended()
# Verified against when the email is unknown, so a failed sign-in takes
# about as long whether or not the account exists.
_DUMMY_HASH = password_hasher.hash("not-a-real-password")


class EmailTakenError(Exception):
    pass


def normalize_email(email: str) -> str:
    return email.strip().lower()


def create_user(db: Session, email: str, password: str) -> User:
    user = User(email=normalize_email(email), password_hash=password_hasher.hash(password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise EmailTakenError(email) from error
    db.refresh(user)
    return user


def authenticate(db: Session, email: str, password: str) -> User | None:
    user = db.exec(select(User).where(User.email == normalize_email(email))).first()
    if user is None:
        password_hasher.verify(password, _DUMMY_HASH)
        return None
    if not password_hasher.verify(password, user.password_hash):
        return None
    return user


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _as_utc(value: datetime) -> datetime:
    # SQLite does not keep the timezone, so values read back are naive UTC.
    return value if value.tzinfo else value.replace(tzinfo=UTC)


def create_session(db: Session, user: User, max_age_seconds: int) -> str:
    """Start a session for the user and return the token to put in the cookie."""
    assert user.id is not None
    token = secrets.token_urlsafe(32)
    db.add(
        AuthSession(
            token_hash=_hash_token(token),
            user_id=user.id,
            expires_at=utc_now() + timedelta(seconds=max_age_seconds),
        )
    )
    db.commit()
    return token


def get_session_user(db: Session, token: str) -> User | None:
    """The user a session token belongs to, or None if it is unknown or expired."""
    auth_session = db.get(AuthSession, _hash_token(token))
    if auth_session is None:
        return None
    if _as_utc(auth_session.expires_at) <= utc_now():
        db.delete(auth_session)
        db.commit()
        return None
    return db.get(User, auth_session.user_id)


def end_session(db: Session, token: str) -> None:
    auth_session = db.get(AuthSession, _hash_token(token))
    if auth_session is not None:
        db.delete(auth_session)
        db.commit()
