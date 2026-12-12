"""foundation_backend.crud's record helpers, on two test-only tables: one
owned and soft-deleted (CrudNote), one shared without soft delete
(CrudLabel). Another user's row is never reachable: a 404 from get_or_404,
unknown to check_refs, free to check_unique."""

import json
from collections.abc import AsyncGenerator
from datetime import datetime, timezone

import pytest
import pytest_asyncio
from fastapi import APIRouter, Depends, FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from httpx import ASGITransport, AsyncClient
from sqlalchemy import Column, DateTime
from sqlmodel import Field, SQLModel, col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend.audit import Audit
from foundation_backend.crud import (
    Owned,
    Shared,
    UniqueRule,
    check_item_refs,
    check_refs,
    check_unique,
    field_error,
    get_or_404,
    item_field_error,
    restore,
    soft_delete,
)
from foundation_backend.errors import register_error_handlers
from foundation_backend.models import AuditEntry, User
from foundation_backend.schemas import CamelModel


class CrudNote(SQLModel, table=True):
    __tablename__ = "crud_notes"
    id: int | None = Field(default=None, primary_key=True)
    owner_id: int = Field(foreign_key="users.id", index=True)
    name: str
    deleted_at: datetime | None = Field(default=None, sa_column=Column(DateTime(timezone=True), nullable=True))


class CrudLabel(SQLModel, table=True):
    __tablename__ = "crud_labels"
    id: int | None = Field(default=None, primary_key=True)
    name: str


class NoteOut(CamelModel):
    id: int
    name: str


DELETED = datetime(2026, 1, 1, tzinfo=timezone.utc)


@pytest_asyncio.fixture
async def db(session: AsyncSession) -> AsyncGenerator[AsyncSession, None]:
    """User 1 (from conftest) owns notes 1 to 3, user 2 owns note 4. Note 3
    is deleted. Labels 1 and 2 are shared."""
    session.add(User(id=2, email="other@example.com", name="Other User", password_hash="unused"))
    await session.commit()
    session.add_all(
        [
            CrudNote(id=1, owner_id=1, name="Groceries"),
            CrudNote(id=2, owner_id=1, name="Trips"),
            CrudNote(id=3, owner_id=1, name="Old Plans", deleted_at=DELETED),
            CrudNote(id=4, owner_id=2, name="Someone Else's"),
            CrudLabel(id=1, name="Home"),
            CrudLabel(id=2, name="Work"),
        ]
    )
    await session.commit()
    yield session


async def user(session: AsyncSession, user_id: int = 1) -> User:
    found = await session.get(User, user_id)
    assert found is not None
    return found


def locs(error: RequestValidationError) -> list[tuple[object, ...]]:
    return [tuple(issue["loc"]) for issue in error.errors()]


# get_or_404


async def test_get_or_404_returns_the_users_own_live_record(db: AsyncSession) -> None:
    note = await get_or_404(db, CrudNote, 1, scope=Owned(await user(db)), detail="Note not found")
    assert note.name == "Groceries"


@pytest.mark.parametrize("record_id", [4, 99], ids=["another user's", "missing"])
async def test_get_or_404_another_users_record_is_the_same_404_as_a_missing_one(
    db: AsyncSession, record_id: int
) -> None:
    with pytest.raises(HTTPException) as raised:
        await get_or_404(db, CrudNote, record_id, scope=Owned(await user(db)), detail="Note not found")
    assert (raised.value.status_code, raised.value.detail) == (404, "Note not found")


async def test_get_or_404_another_users_deleted_record_is_404_for_restore_too(db: AsyncSession) -> None:
    db.add(CrudNote(id=5, owner_id=2, name="Gone", deleted_at=DELETED))
    await db.commit()
    with pytest.raises(HTTPException):
        await get_or_404(db, CrudNote, 5, scope=Owned(await user(db)), detail="Note not found", deleted=True)


async def test_get_or_404_a_deleted_record_is_404_unless_deleted_is_asked(db: AsyncSession) -> None:
    scope = Owned(await user(db))
    with pytest.raises(HTTPException):
        await get_or_404(db, CrudNote, 3, scope=scope, detail="Note not found")
    note = await get_or_404(db, CrudNote, 3, scope=scope, detail="Note not found", deleted=True)
    assert note.id == 3
    # deleted=True reaches only the deleted: a live one is the 404.
    with pytest.raises(HTTPException):
        await get_or_404(db, CrudNote, 1, scope=scope, detail="Note not found", deleted=True)


async def test_get_or_404_deleted_none_ignores_the_column(db: AsyncSession) -> None:
    scope = Owned(await user(db))
    live = await get_or_404(db, CrudNote, 1, scope=scope, detail="x", deleted=None)
    gone = await get_or_404(db, CrudNote, 3, scope=scope, detail="x", deleted=None)
    assert (live.id, gone.id) == (1, 3)
    # A model with no deleted_at at all, read by everyone.
    label = await get_or_404(db, CrudLabel, 2, scope=Shared(), detail="Label not found", deleted=None)
    assert label.name == "Work"


async def test_get_or_404_with_lock_reads_the_same_record(db: AsyncSession) -> None:
    note = await get_or_404(db, CrudNote, 2, scope=Owned(await user(db)), detail="x", lock=True)
    assert note.name == "Trips"


async def test_a_misspelt_column_fails_on_the_call(db: AsyncSession) -> None:
    me = await user(db)
    with pytest.raises(ValueError, match="CrudNote has no column 'owner'"):
        await get_or_404(db, CrudNote, 1, scope=Owned(me, column="owner"), detail="x")
    with pytest.raises(ValueError, match="CrudLabel has no column 'deleted_at'"):
        await get_or_404(db, CrudLabel, 1, scope=Shared(), detail="x")
    with pytest.raises(ValueError, match="CrudNote has no column 'title'"):
        await check_unique(db, CrudNote, "title", "x", field="title", scope=Owned(me))
    with pytest.raises(ValueError, match="CrudLabel has no column 'deleted_at'"):
        await check_refs(db, CrudLabel, [], field="labelIds", scope=Shared())
    with pytest.raises(ValueError, match="CrudNote has no column 'removed_at'"):
        soft_delete(
            await get_or_404(db, CrudNote, 1, scope=Owned(me), detail="x"),
            audit=Audit(db, me),
            table="notes",
            out=NoteOut,
            deleted_column="removed_at",
        )


# field_error, item_field_error


def test_field_error_is_one_issue_on_the_body_field() -> None:
    error = field_error("categoryId", "Category not found", type="value_error.foreign_key")
    assert error.errors() == [
        {"loc": ("body", "categoryId"), "msg": "Category not found", "type": "value_error.foreign_key"}
    ]
    assert field_error("name", "Required").errors()[0]["type"] == "value_error"


def test_item_field_error_is_at_the_items_path() -> None:
    error = item_field_error("pairings", 2, "categoryId", "Category not found")
    assert error.errors() == [
        {"loc": ("body", "pairings", 2, "categoryId"), "msg": "Category not found", "type": "value_error"}
    ]


async def test_a_raised_field_error_is_the_contracts_422() -> None:
    router = APIRouter()

    @router.post("/notes")
    async def create() -> None:
        raise field_error("name", "Already in use", type="value_error.unique")

    app = FastAPI()
    register_error_handlers(app)
    app.include_router(router)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post("/notes")
    assert response.status_code == 422
    assert response.json() == {"detail": [{"loc": ["body", "name"], "msg": "Already in use", "type": "value_error.unique"}]}


# check_refs, check_item_refs


async def test_check_refs_passes_for_known_ids_and_nothing(db: AsyncSession) -> None:
    scope = Owned(await user(db))
    await check_refs(db, CrudNote, [1, 2, 1], field="noteIds", scope=scope)
    await check_refs(db, CrudNote, [], field="noteIds", scope=scope)
    await check_refs(db, CrudLabel, [1, 2], field="labelIds", scope=Shared(), live=False)


async def test_check_refs_another_users_deleted_and_missing_ids_are_unknown(db: AsyncSession) -> None:
    with pytest.raises(RequestValidationError) as raised:
        await check_refs(db, CrudNote, [1, 4, 3, 99], field="noteIds", scope=Owned(await user(db)))
    assert raised.value.errors() == [
        {"loc": ("body", "noteIds"), "msg": "unknown ids: [4, 3, 99]", "type": "value_error.foreign_key"}
    ]


async def test_check_refs_live_false_accepts_a_deleted_record(db: AsyncSession) -> None:
    await check_refs(db, CrudNote, [3], field="noteId", scope=Owned(await user(db)), live=False)


async def test_check_refs_message_is_the_entitys(db: AsyncSession) -> None:
    with pytest.raises(RequestValidationError) as raised:
        await check_refs(
            db, CrudLabel, [7], field="labelIds", scope=Shared(), live=False, msg="unknown label ids: {missing}"
        )
    assert raised.value.errors()[0]["msg"] == "unknown label ids: [7]"


async def test_check_item_refs_is_one_error_per_bad_item_at_its_index(db: AsyncSession) -> None:
    with pytest.raises(RequestValidationError) as raised:
        await check_item_refs(
            db,
            CrudNote,
            [1, 4, 2, 99],
            field="links",
            item_field="noteId",
            scope=Owned(await user(db)),
            msg="Note not found",
        )
    assert locs(raised.value) == [("body", "links", 1, "noteId"), ("body", "links", 3, "noteId")]
    assert {issue["msg"] for issue in raised.value.errors()} == {"Note not found"}
    await check_item_refs(db, CrudLabel, [2, 1], field="links", item_field="labelId", scope=Shared(), live=False)


# check_unique


@pytest.mark.parametrize("value", ["Groceries", "groceries", "  GROCERIES ", "Trips"])
async def test_check_unique_ignores_case_and_surrounding_spaces(db: AsyncSession, value: str) -> None:
    with pytest.raises(RequestValidationError) as raised:
        await check_unique(db, CrudNote, "name", value, field="name", scope=Owned(await user(db)))
    assert raised.value.errors() == [{"loc": ("body", "name"), "msg": "Already in use", "type": "value_error.unique"}]


async def test_check_unique_frees_a_deleted_records_name(db: AsyncSession) -> None:
    scope = Owned(await user(db))
    await check_unique(db, CrudNote, "name", "old plans", field="name", scope=scope)
    with pytest.raises(RequestValidationError):
        await check_unique(db, CrudNote, "name", "old plans", field="name", scope=scope, live_only=False)


async def test_check_unique_another_users_name_is_free(db: AsyncSession) -> None:
    await check_unique(db, CrudNote, "name", "someone else's", field="name", scope=Owned(await user(db)))


async def test_check_unique_excludes_the_record_being_updated(db: AsyncSession) -> None:
    scope = Owned(await user(db))
    await check_unique(db, CrudNote, "name", "groceries ", field="name", scope=scope, exclude_id=1)
    with pytest.raises(RequestValidationError):
        await check_unique(db, CrudNote, "name", "groceries", field="name", scope=scope, exclude_id=2)


async def test_check_unique_across_a_shared_table(db: AsyncSession) -> None:
    with pytest.raises(RequestValidationError) as raised:
        await check_unique(
            db, CrudLabel, "name", "WORK", field="name", scope=Shared(), live_only=False, msg="A label has this name"
        )
    assert raised.value.errors()[0]["msg"] == "A label has this name"
    await check_unique(db, CrudLabel, "name", "Garden", field="name", scope=Shared(), live_only=False)


# soft_delete, restore


async def audit_rows(db: AsyncSession) -> list[AuditEntry]:
    return list((await db.exec(select(AuditEntry).order_by(col(AuditEntry.id)))).all())


async def test_soft_delete_logs_the_whole_record_then_marks_it(db: AsyncSession) -> None:
    me = await user(db)
    note = await get_or_404(db, CrudNote, 2, scope=Owned(me), detail="x")
    soft_delete(note, audit=Audit(db, me), table="notes", out=NoteOut)
    await db.commit()
    me = await user(db)
    rows = await audit_rows(db)
    assert [(row.action, row.entity, row.record_id) for row in rows] == [("delete", "notes", 2)]
    assert json.loads(rows[0].before or "null") == json.loads(rows[0].after) == {"id": 2, "name": "Trips"}
    with pytest.raises(HTTPException):
        await get_or_404(db, CrudNote, 2, scope=Owned(me), detail="x")
    assert (await get_or_404(db, CrudNote, 2, scope=Owned(me), detail="x", deleted=True)).deleted_at is not None


async def test_restore_clears_the_mark_and_logs_it(db: AsyncSession) -> None:
    me = await user(db)
    note = await get_or_404(db, CrudNote, 3, scope=Owned(me), detail="x", deleted=True)
    restored = await restore(
        db, note, audit=Audit(db, me), table="notes", out=NoteOut, unique=[UniqueRule("name", Owned(me))]
    )
    await db.commit()
    me = await user(db)
    await db.refresh(restored)
    assert restored.deleted_at is None
    rows = await audit_rows(db)
    assert [(row.action, row.entity, row.record_id) for row in rows] == [("restore", "notes", 3)]
    assert (await get_or_404(db, CrudNote, 3, scope=Owned(me), detail="x")).name == "Old Plans"


async def test_restore_is_a_409_when_its_name_was_reused(db: AsyncSession) -> None:
    db.add(CrudNote(id=6, owner_id=1, name=" old PLANS"))
    await db.commit()
    me = await user(db)
    note = await get_or_404(db, CrudNote, 3, scope=Owned(me), detail="x", deleted=True)
    with pytest.raises(HTTPException) as raised:
        await restore(
            db,
            note,
            audit=Audit(db, me),
            table="notes",
            out=NoteOut,
            unique=[UniqueRule("name", Owned(me), detail="A note has this name now")],
        )
    assert (raised.value.status_code, raised.value.detail) == (409, "A note has this name now")
    await db.rollback()
    me = await user(db)
    assert await audit_rows(db) == []
    still = await get_or_404(db, CrudNote, 3, scope=Owned(me), detail="x", deleted=True)
    assert still.deleted_at is not None


async def test_restore_another_users_name_doesnt_block_it(db: AsyncSession) -> None:
    db.add(CrudNote(id=6, owner_id=2, name="Old Plans"))
    await db.commit()
    me = await user(db)
    note = await get_or_404(db, CrudNote, 3, scope=Owned(me), detail="x", deleted=True)
    await restore(db, note, audit=Audit(db, me), table="notes", out=NoteOut, unique=[UniqueRule("name", Owned(me))])
    await db.commit()
    await db.refresh(note)
    assert note.deleted_at is None
