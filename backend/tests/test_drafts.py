"""Saved drafts: each user sees and changes only their own."""

from collections.abc import AsyncIterator
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlmodel import Session, select

from app.models.draft import Draft
from app.models.user import User
from app.schemas.drafts import MAX_DRAFT_MESSAGES, MAX_DRAFT_TEXT
from app.services import drafts as drafts_service
from app.services.documents import Catalog
from app.services.drafts import MAX_TITLE_LENGTH, derive_title
from tests.conftest import sign_up

MESSAGES = [
    {"role": "assistant", "content": "Hi! What do you need?"},
    {"role": "user", "content": "An NDA with Globex"},
    {"role": "assistant", "content": "Who signs for Globex?"},
]


def draft_body(document_id: str = "mutual-nda", **fields: str) -> dict[str, Any]:
    return {"documentId": document_id, "fields": fields, "messages": MESSAGES}


@pytest.fixture
async def other_user(app: FastAPI) -> AsyncIterator[AsyncClient]:
    """A second browser, signed in as someone else."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
        await sign_up(http, "bob@example.com")
        yield http


async def create(client: AsyncClient, **kwargs: Any) -> dict[str, Any]:
    response = await client.post("/api/drafts", json=draft_body(**kwargs))
    assert response.status_code == 201
    body: dict[str, Any] = response.json()
    return body


async def test_requires_sign_in(client: AsyncClient) -> None:
    for method, path in [
        ("GET", "/api/drafts"),
        ("POST", "/api/drafts"),
        ("GET", "/api/drafts/1"),
        ("PUT", "/api/drafts/1"),
        ("DELETE", "/api/drafts/1"),
    ]:
        body = draft_body() if method in ("POST", "PUT") else None
        response = await client.request(method, path, json=body)
        assert response.status_code == 401, (method, path)


async def test_create_and_open(signed_in: AsyncClient) -> None:
    created = await create(signed_in, party1Company="Acme", governingLaw="Delaware", junk="x")

    assert created["title"] == "Mutual NDA: Acme"
    assert created["documentId"] == "mutual-nda"
    assert created["messages"] == MESSAGES
    # The fields are the document's own, with defaults; unknown keys are dropped.
    assert created["fields"]["governingLaw"] == "Delaware"
    assert created["fields"]["purpose"].startswith("Evaluating whether")
    assert "junk" not in created["fields"]
    assert created["updatedAt"].endswith(("Z", "+00:00"))

    opened = (await signed_in.get(f"/api/drafts/{created['id']}")).json()

    assert opened == created


async def test_list_newest_first(signed_in: AsyncClient) -> None:
    first = await create(signed_in)
    second = await create(signed_in, document_id="pilot-agreement")
    await signed_in.put(f"/api/drafts/{first['id']}", json=draft_body(party2Company="Globex"))

    listed = (await signed_in.get("/api/drafts")).json()

    assert [d["id"] for d in listed] == [first["id"], second["id"]]
    assert listed[0] == {
        "id": first["id"],
        "documentId": "mutual-nda",
        "title": "Mutual NDA: Globex",
        "updatedAt": listed[0]["updatedAt"],
    }
    assert listed[0]["updatedAt"].endswith(("Z", "+00:00"))


async def test_update_replaces_the_draft(signed_in: AsyncClient) -> None:
    created = await create(signed_in, party1Company="Acme")
    body = draft_body("pilot-agreement", party1Company="Acme", pilotPeriod="3 months")
    body["messages"] = MESSAGES[:1]

    response = await signed_in.put(f"/api/drafts/{created['id']}", json=body)

    updated = response.json()
    assert response.status_code == 200
    assert updated["documentId"] == "pilot-agreement"
    assert updated["title"] == "Pilot: Acme"
    assert updated["fields"]["pilotPeriod"] == "3 months"
    assert "purpose" not in updated["fields"]
    assert updated["messages"] == MESSAGES[:1]
    assert updated["createdAt"] == created["createdAt"]
    assert updated["updatedAt"] >= created["updatedAt"]


async def test_delete(signed_in: AsyncClient) -> None:
    created = await create(signed_in)

    deleted = await signed_in.delete(f"/api/drafts/{created['id']}")

    assert deleted.status_code == 204
    assert (await signed_in.get(f"/api/drafts/{created['id']}")).status_code == 404
    assert (await signed_in.get("/api/drafts")).json() == []


async def test_other_users_drafts_are_not_found(
    signed_in: AsyncClient, other_user: AsyncClient
) -> None:
    created = await create(signed_in)
    path = f"/api/drafts/{created['id']}"

    assert (await other_user.get("/api/drafts")).json() == []
    assert (await other_user.get(path)).status_code == 404
    assert (await other_user.put(path, json=draft_body(party1Company="Evil"))).status_code == 404
    assert (await other_user.delete(path)).status_code == 404
    # The owner's draft is untouched.
    assert (await signed_in.get(path)).json() == created


async def test_missing_draft(signed_in: AsyncClient) -> None:
    assert (await signed_in.get("/api/drafts/999")).status_code == 404
    assert (await signed_in.put("/api/drafts/999", json=draft_body())).status_code == 404
    assert (await signed_in.delete("/api/drafts/999")).status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        draft_body("employment-contract"),
        {**draft_body(), "fields": {"purpose": "x" * 4001}},
        {**draft_body(), "fields": {f"f{i}": "x" for i in range(61)}},
        {**draft_body(), "messages": [{"role": "system", "content": "x"}]},
        {**draft_body(), "messages": [{"role": "user", "content": "x"}] * (MAX_DRAFT_MESSAGES + 1)},
        {"documentId": "mutual-nda"},
        {
            **draft_body(),
            "messages": [{"role": "user", "content": "x" * 4000}] * (MAX_DRAFT_TEXT // 4000 + 1),
        },
    ],
    ids=[
        "unknown-document",
        "field-too-long",
        "too-many-fields",
        "bad-role",
        "too-many-messages",
        "missing-parts",
        "too-long",
    ],
)
async def test_rejects_invalid_drafts(signed_in: AsyncClient, body: dict[str, Any]) -> None:
    created = await create(signed_in)

    assert (await signed_in.post("/api/drafts", json=body)).status_code == 422
    assert (await signed_in.put(f"/api/drafts/{created['id']}", json=body)).status_code == 422


async def test_limits_drafts_per_user(
    signed_in: AsyncClient, other_user: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(drafts_service, "MAX_DRAFTS_PER_USER", 2)
    first = await create(signed_in)
    await create(signed_in)

    response = await signed_in.post("/api/drafts", json=draft_body())

    assert response.status_code == 409
    # Saving an existing draft, and other users' drafts, are not affected.
    updated = await signed_in.put(f"/api/drafts/{first['id']}", json=draft_body())
    assert updated.status_code == 200
    assert (await other_user.post("/api/drafts", json=draft_body())).status_code == 201


async def test_deleting_a_user_deletes_their_drafts(signed_in: AsyncClient, app: FastAPI) -> None:
    await create(signed_in)

    with Session(app.state.engine) as db:
        db.delete(db.exec(select(User)).one())
        db.commit()
        assert db.exec(select(Draft)).all() == []


def test_derive_title(app: FastAPI) -> None:
    catalog: Catalog = app.state.catalog
    nda = catalog.get("mutual-nda")
    assert nda is not None

    assert derive_title(nda, {}) == "Mutual Non-Disclosure Agreement"
    assert derive_title(nda, {"party1Company": " ", "party2Company": "Globex"}) == (
        "Mutual NDA: Globex"
    )
    assert derive_title(nda, {"party1Company": "Acme", "party2Company": "Globex"}) == (
        "Mutual NDA: Acme & Globex"
    )
    assert len(derive_title(nda, {"party1Company": "A" * 500})) == MAX_TITLE_LENGTH
