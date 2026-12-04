from datetime import timedelta

from fastapi import FastAPI
from httpx import AsyncClient
from sqlmodel import Session, select

from app.models.user import AuthSession, User, utc_now

CREDENTIALS = {"email": "Ada@Example.com", "password": "correct-horse"}
COOKIE = "prelegal_session"


async def test_sign_up_creates_user_and_signs_in(client: AsyncClient) -> None:
    response = await client.post("/api/auth/signup", json=CREDENTIALS)

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "ada@example.com"
    assert "password" not in str(body)
    set_cookie = response.headers["set-cookie"]
    assert "HttpOnly" in set_cookie
    assert "samesite=lax" in set_cookie.lower()

    me = await client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["id"] == body["id"]


async def test_password_is_hashed(client: AsyncClient, app: FastAPI) -> None:
    await client.post("/api/auth/signup", json=CREDENTIALS)

    with Session(app.state.engine) as db:
        user = db.exec(select(User)).one()
    assert user.password_hash != CREDENTIALS["password"]
    assert user.password_hash.startswith("$argon2")


async def test_sign_up_rejects_duplicate_email(client: AsyncClient) -> None:
    await client.post("/api/auth/signup", json=CREDENTIALS)

    response = await client.post(
        "/api/auth/signup", json={**CREDENTIALS, "email": "ADA@example.com"}
    )

    assert response.status_code == 409


async def test_sign_up_validates_input(client: AsyncClient) -> None:
    bad_email = await client.post(
        "/api/auth/signup", json={"email": "nope", "password": "longenough"}
    )
    short_password = await client.post(
        "/api/auth/signup", json={"email": "a@example.com", "password": "short"}
    )

    assert bad_email.status_code == 422
    assert short_password.status_code == 422


async def test_sign_in_with_correct_password(client: AsyncClient) -> None:
    await client.post("/api/auth/signup", json=CREDENTIALS)
    client.cookies.clear()

    response = await client.post(
        "/api/auth/signin", json={**CREDENTIALS, "email": "ada@example.com"}
    )

    assert response.status_code == 200
    assert (await client.get("/api/auth/me")).status_code == 200


async def test_sign_in_rejects_wrong_password_and_unknown_email(client: AsyncClient) -> None:
    await client.post("/api/auth/signup", json=CREDENTIALS)
    client.cookies.clear()

    wrong_password = await client.post(
        "/api/auth/signin", json={**CREDENTIALS, "password": "wrong-password"}
    )
    unknown_email = await client.post(
        "/api/auth/signin", json={**CREDENTIALS, "email": "nobody@example.com"}
    )

    assert wrong_password.status_code == 401
    assert unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()
    assert (await client.get("/api/auth/me")).status_code == 401


async def test_me_requires_sign_in(client: AsyncClient) -> None:
    assert (await client.get("/api/auth/me")).status_code == 401

    client.cookies.set(COOKIE, "made-up-token")
    assert (await client.get("/api/auth/me")).status_code == 401


async def test_sign_out_ends_session(client: AsyncClient) -> None:
    await client.post("/api/auth/signup", json=CREDENTIALS)
    token = client.cookies[COOKIE]

    response = await client.post("/api/auth/signout")

    assert response.status_code == 204
    assert (await client.get("/api/auth/me")).status_code == 401
    # The old token no longer works even if a client kept it.
    client.cookies.set(COOKIE, token)
    assert (await client.get("/api/auth/me")).status_code == 401


async def test_sign_out_without_session_is_ok(client: AsyncClient) -> None:
    assert (await client.post("/api/auth/signout")).status_code == 204


async def test_expired_session_is_rejected(client: AsyncClient, app: FastAPI) -> None:
    await client.post("/api/auth/signup", json=CREDENTIALS)
    with Session(app.state.engine) as db:
        auth_session = db.exec(select(AuthSession)).one()
        auth_session.expires_at = utc_now() - timedelta(seconds=1)
        db.add(auth_session)
        db.commit()

    assert (await client.get("/api/auth/me")).status_code == 401
    with Session(app.state.engine) as db:
        assert db.exec(select(AuthSession)).first() is None


async def test_created_at_is_utc(client: AsyncClient) -> None:
    await client.post("/api/auth/signup", json=CREDENTIALS)

    created_at = (await client.get("/api/auth/me")).json()["created_at"]

    assert created_at.endswith(("Z", "+00:00"))
