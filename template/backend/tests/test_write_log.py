"""Every write the app makes is a row in `audit_log` (foundation_backend.audit),
in the write's own commit: who made it, a null `client_id` (made in the
app, not by a chat), and the fields before and after as the API names
them. A chat's write through the same route is still one row, with the
chat's id. A new write route fails the last test until it logs or is named
there with its reason.
"""

import json
from typing import Any

from httpx import AsyncClient
from sqlmodel import col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.main import app
from app.models import AuditEntry, User
from foundation_backend.mcp_tools import Caller, call_tool
from foundation_backend.testing.audit import unlogged_write_routes

NEW_WIDGET = {
    "name": "Desk Lamp",
    "categoryId": 1,
    "availableFrom": "2026-03-01T00:00:00Z",
    "price": "19.50",
    "description": "A lamp.",
    "tags": ["fragile"],
    "checklist": [{"text": "Box it", "done": False}],
}


async def _rows(session: AsyncSession) -> list[AuditEntry]:
    # Rolled back first: the request's session is this one, and a refused
    # write leaves nothing to read but must not linger either.
    await session.rollback()
    return list((await session.exec(select(AuditEntry).order_by(col(AuditEntry.id)))).all())


def _shown(response: dict[str, Any], keys: dict[str, Any]) -> dict[str, Any]:
    return {key: response[key] for key in keys}


async def test_a_create_is_a_row_holding_the_widget_as_the_api_answered(
    client: AsyncClient, session: AsyncSession
) -> None:
    created = await client.post("/api/widgets", json=NEW_WIDGET)
    assert created.status_code == 201, created.text
    (row,) = await _rows(session)
    assert (row.action, row.entity, row.record_id, row.user_id, row.client_id) == (
        "create",
        "widgets",
        created.json()["id"],
        1,
        None,
    )
    assert row.before is None
    assert json.loads(row.after) == created.json()


async def test_an_update_is_a_row_of_the_changed_fields_only(client: AsyncClient, session: AsyncSession) -> None:
    updated = await client.patch(
        "/api/widgets/1", json={"price": "30.00", "tags": ["bulky"], "checklist": [{"text": "Wrap", "done": True}]}
    )
    assert updated.status_code == 200, updated.text
    (row,) = await _rows(session)
    assert (row.action, row.record_id, row.client_id) == ("update", 1, None)
    before, after = json.loads(row.before or ""), json.loads(row.after)
    # The version moves with every write, and isn't a change.
    assert set(after) == {"price", "tags", "checklist", "checklistState"}
    assert after == _shown(updated.json(), after)
    assert before == {"price": "24.99", "tags": [], "checklist": [], "checklistState": "none"}


async def test_an_update_that_changes_nothing_adds_no_row(client: AsyncClient, session: AsyncSession) -> None:
    assert (await client.patch("/api/widgets/1", json={"name": "Wireless Mouse"})).status_code == 200
    assert await _rows(session) == []


async def test_a_refused_update_adds_no_row(client: AsyncClient, session: AsyncSession) -> None:
    refused = await client.patch("/api/widgets/1", json={"name": "New", "categoryId": 999})
    assert refused.status_code == 422
    stale = await client.patch("/api/widgets/1", json={"name": "New", "baseUpdatedAt": "2020-01-01T00:00:00Z"})
    assert stale.status_code == 409
    assert await _rows(session) == []


async def test_a_delete_and_a_restore_each_hold_the_whole_widget(client: AsyncClient, session: AsyncSession) -> None:
    whole = (await client.get("/api/widgets/1")).json()
    assert (await client.delete("/api/widgets/1")).status_code == 204
    restored = await client.post("/api/widgets/1/restore")
    assert restored.status_code == 200
    delete, restore = await _rows(session)
    assert (delete.action, restore.action) == ("delete", "restore")
    assert json.loads(delete.before or "") == json.loads(delete.after) == whole
    assert json.loads(restore.before or "") == json.loads(restore.after) == restored.json()


async def test_a_chats_update_is_one_row_with_the_chats_id(session: AsyncSession) -> None:
    """The chat's tool calls the same route function, which logs too: the
    route's row for the widget is dropped and the tool's is kept."""
    user = await session.get(User, 1)
    assert user is not None
    caller = Caller(user=user, client_id="chat-1")
    answer = await call_tool(session, caller, "update", {"url": "/widgets/1", "fields": {"name": "Mouse"}})
    assert answer is not None and answer.startswith("Updated widget")
    (row,) = await _rows(session)
    assert (row.action, row.record_id, row.client_id) == ("update", 1, "chat-1")
    assert json.loads(row.after) == {"name": "Mouse"}


def test_every_write_route_logs_or_is_named_here() -> None:
    assert unlogged_write_routes(app) == [
        # An upload's bytes, not a record's values: a widget that takes the
        # picture logs its own change.
        "POST /api/files",
    ]
