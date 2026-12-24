"""foundation_backend.crud's record and list helpers, on two test-only tables: one
owned and soft-deleted (CrudNote), one shared without soft delete
(CrudLabel). Another user's row is never reachable: a 404 from get_or_404,
unknown to check_refs, free to check_unique, never in a list."""

import json
import re
from collections.abc import AsyncGenerator, Iterator, Sequence
from datetime import datetime, timezone
from typing import Any

import pytest
import pytest_asyncio
from fastapi import APIRouter, Depends, FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from httpx import ASGITransport, AsyncClient
from sqlalchemy import BigInteger, Column, DateTime, event, text
from sqlalchemy.ext.asyncio import AsyncEngine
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
    live_or_deleted,
    page,
    restore,
    scoped,
    soft_delete,
    sort_pattern,
)
from foundation_backend.errors import register_error_handlers
from foundation_backend.models import AuditEntry, User
from foundation_backend.schemas import CamelModel


class CrudNote(SQLModel, table=True):
    __tablename__ = "crud_notes"
    id: int | None = Field(default=None, primary_key=True)
    owner_id: int = Field(foreign_key="users.id", index=True)
    name: str
    rank: int = 0
    saved_at: datetime | None = Field(default=None, sa_column=Column(DateTime(timezone=True), nullable=True))
    deleted_at: datetime | None = Field(default=None, sa_column=Column(DateTime(timezone=True), nullable=True))


class CrudLabel(SQLModel, table=True):
    __tablename__ = "crud_labels"
    id: int | None = Field(default=None, primary_key=True)
    name: str


class CrudReading(SQLModel, table=True):
    __tablename__ = "crud_readings"
    id: int | None = Field(default=None, sa_column=Column(BigInteger, primary_key=True))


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


async def saved_meanwhile(db: AsyncSession, name: str) -> None:
    """Note 2 renamed by someone else: in the database, unseen by the session's objects."""
    await (await db.connection()).execute(text("UPDATE crud_notes SET name = :name WHERE id = 2"), {"name": name})


async def test_get_or_404_with_lock_gives_the_row_as_it_is_not_as_it_was_read(db: AsyncSession) -> None:
    scope = Owned(await user(db))
    read = await get_or_404(db, CrudNote, 2, scope=scope, detail="x")
    assert read.name == "Trips"
    await saved_meanwhile(db, "Trips in May")
    locked = await get_or_404(db, CrudNote, 2, scope=scope, detail="x", lock=True)
    assert locked is read
    assert locked.name == "Trips in May"


async def test_get_or_404_with_lock_sees_a_delete_made_meanwhile(db: AsyncSession) -> None:
    scope = Owned(await user(db))
    await get_or_404(db, CrudNote, 2, scope=scope, detail="x")
    await (await db.connection()).execute(text("UPDATE crud_notes SET deleted_at = '2026-01-01' WHERE id = 2"))
    with pytest.raises(HTTPException):
        await get_or_404(db, CrudNote, 2, scope=scope, detail="x", lock=True)


@pytest.mark.parametrize("autoflush", [True, False])
async def test_get_or_404_with_lock_keeps_what_the_caller_had_changed(db: AsyncSession, autoflush: bool) -> None:
    scope = Owned(await user(db))
    note = await get_or_404(db, CrudNote, 2, scope=scope, detail="x")
    await saved_meanwhile(db, "Trips in May")
    note.rank = 7
    db.sync_session.autoflush = autoflush
    locked = await get_or_404(db, CrudNote, 2, scope=scope, detail="x", lock=True)
    assert (locked.rank, locked.name) == (7, "Trips in May")
    await db.commit()
    await db.refresh(locked)
    assert (locked.rank, locked.name) == (7, "Trips in May")


@pytest.fixture
def statements(db: AsyncSession) -> Iterator[list[str]]:
    """What the session sends to the database from here on."""
    sent: list[str] = []

    def note(_conn: Any, _cursor: Any, statement: str, *_: Any) -> None:
        sent.append(statement)

    engine = db.get_bind()
    event.listen(engine, "before_cursor_execute", note)
    yield sent
    event.remove(engine, "before_cursor_execute", note)


@pytest.mark.parametrize("record_id", [2**31, 99_999_999_999, 2**63, -(2**31) - 1])
@pytest.mark.parametrize("lock", [False, True])
async def test_get_or_404_an_id_past_the_columns_range_is_a_404_that_asks_nothing(
    db: AsyncSession, statements: list[str], record_id: int, lock: bool
) -> None:
    # Postgres's driver refuses such an id (a 500); SQLite only past 64 bits.
    scope = Owned(await user(db))
    statements.clear()
    with pytest.raises(HTTPException) as raised:
        await get_or_404(db, CrudNote, record_id, scope=scope, detail="Note not found", lock=lock)
    assert (raised.value.status_code, raised.value.detail) == (404, "Note not found")
    assert statements == []


async def test_get_or_404_the_range_is_the_columns_own(db: AsyncSession, statements: list[str]) -> None:
    db.add(CrudReading(id=99_999_999_999))
    await db.commit()
    found = await get_or_404(db, CrudReading, 99_999_999_999, scope=Shared(), detail="x", deleted=None)
    assert found.id == 99_999_999_999
    # The largest an integer column holds is asked for, like any missing one.
    statements.clear()
    with pytest.raises(HTTPException):
        await get_or_404(db, CrudLabel, 2**31 - 1, scope=Shared(), detail="x", deleted=None)
    assert len(statements) == 1
    with pytest.raises(HTTPException):
        await get_or_404(db, CrudReading, 2**63, scope=Shared(), detail="x", deleted=None)


async def test_check_refs_an_id_past_the_columns_range_is_unknown(db: AsyncSession, statements: list[str]) -> None:
    with pytest.raises(RequestValidationError) as raised:
        await check_refs(db, CrudLabel, [1, 2**31], field="labelIds", scope=Shared(), live=False)
    assert raised.value.errors()[0]["msg"] == f"unknown ids: [{2**31}]"
    with pytest.raises(RequestValidationError) as raised:
        await check_item_refs(
            db, CrudLabel, [2**63, 2], field="rows", item_field="labelId", scope=Shared(), live=False
        )
    assert locs(raised.value) == [("body", "rows", 0, "labelId")]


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


# scoped, live_or_deleted, page, sort_pattern

NOTE_SORTS: dict[str, Any] = {"name": CrudNote.name, "rank": CrudNote.rank, "savedAt": col(CrudNote.saved_at)}


async def note_list(
    db: AsyncSession,
    scope: Owned | Shared,
    *,
    deleted: bool = False,
    sort: str | None = None,
    offset: int = 0,
    limit: int = 20,
    name_has: str | None = None,
    then: Sequence[Any] = (),
) -> tuple[list[int], int]:
    """A list route's body: scope, deleted, the entity's own filter, page."""
    stmt = live_or_deleted(scoped(select(CrudNote), CrudNote, scope), CrudNote, deleted)
    if name_has is not None:
        stmt = stmt.where(col(CrudNote.name).contains(name_has))
    items, total = await page(
        db, stmt, offset=offset, limit=limit, sort=sort, sort_columns=NOTE_SORTS, tiebreak=col(CrudNote.id),
        then=then,
    )
    return [note.id or 0 for note in items], total


async def test_a_list_is_the_users_own_live_rows(db: AsyncSession) -> None:
    assert await note_list(db, Owned(await user(db))) == ([1, 2], 2)
    assert await note_list(db, Owned(await user(db, 2))) == ([4], 1)


async def test_a_list_with_deleted_is_only_the_users_deleted_rows(db: AsyncSession) -> None:
    db.add(CrudNote(id=5, owner_id=2, name="Gone", deleted_at=DELETED))
    await db.commit()
    assert await note_list(db, Owned(await user(db)), deleted=True) == ([3], 1)


async def test_a_shared_list_is_every_row(db: AsyncSession) -> None:
    labels, total = await page(
        db, scoped(select(CrudLabel), CrudLabel, Shared()), offset=0, limit=20, sort=None, sort_columns={},
        tiebreak=col(CrudLabel.id),
    )
    assert ([label.name for label in labels], total) == (["Home", "Work"], 2)


async def test_the_total_counts_the_filters_not_the_page(db: AsyncSession) -> None:
    for index in range(10, 16):
        db.add(CrudNote(id=index, owner_id=1, name=f"Batch {index}"))
    db.add(CrudNote(id=20, owner_id=2, name="Batch of theirs"))
    db.add(CrudNote(id=21, owner_id=1, name="Batch deleted", deleted_at=DELETED))
    await db.commit()
    assert await note_list(db, Owned(await user(db)), name_has="Batch", limit=2, offset=2) == ([12, 13], 6)
    assert await note_list(db, Owned(await user(db)), name_has="Batch", offset=10) == ([], 6)


async def test_a_sort_orders_by_the_named_column_in_either_direction(db: AsyncSession) -> None:
    me = Owned(await user(db))
    assert await note_list(db, me, sort="name:asc") == ([1, 2], 2)
    assert await note_list(db, me, sort="name:desc") == ([2, 1], 2)


@pytest.mark.parametrize("sort", [None, "rank:asc", "rank:desc", "name:desc"])
async def test_paging_through_ties_never_repeats_or_skips_a_row(db: AsyncSession, sort: str | None) -> None:
    # Every row ties on rank and on name, so only the tiebreak orders them.
    ids = [37, 31, 35, 33, 39, 32, 38, 34, 36, 30]
    for record_id in ids:
        db.add(CrudNote(id=record_id, owner_id=1, name="Same", rank=1))
    await db.commit()
    me = Owned(await user(db))
    # SQLite returns ties in rowid order even with no tiebreak, so the ids
    # alone can't catch a missing one (Postgres can return them in any
    # order). The SQL can.
    statements: list[str] = []
    assert db.bind is not None
    engine = db.bind.sync_engine if isinstance(db.bind, AsyncEngine) else db.bind
    event.listen(engine, "before_cursor_execute", lambda _c, _cur, statement, *_: statements.append(statement))
    seen: list[int] = []
    for offset in range(0, 12, 3):
        found, total = await note_list(db, me, sort=sort, offset=offset, limit=3, name_has="Same")
        assert total == len(ids)
        seen += found
    assert seen == sorted(ids)
    paged = [statement for statement in statements if "LIMIT" in statement]
    assert paged and all(re.search(r"ORDER BY .*crud_notes\.id ASC\s+LIMIT", s, re.S) for s in paged)


async def test_the_tiebreak_follows_the_sort(db: AsyncSession) -> None:
    for record_id, rank in [(10, 2), (11, 1), (12, 2), (13, 1)]:
        db.add(CrudNote(id=record_id, owner_id=1, name="Ranked", rank=rank))
    await db.commit()
    me = Owned(await user(db))
    assert (await note_list(db, me, sort="rank:asc", name_has="Ranked"))[0] == [11, 13, 10, 12]
    assert (await note_list(db, me, sort="rank:desc", name_has="Ranked"))[0] == [10, 12, 11, 13]


async def test_a_descending_timestamp_sort_breaks_its_ties_newest_id_first(db: AsyncSession) -> None:
    # Rows saved in one clock tick share a timestamp: under "newest first"
    # the later id is the newer row.
    tick = datetime(2026, 3, 1, 12, tzinfo=timezone.utc)
    for record_id, saved in [(10, tick), (11, tick), (12, DELETED), (13, tick)]:
        db.add(CrudNote(id=record_id, owner_id=1, name="Saved", saved_at=saved))
    await db.commit()
    me = Owned(await user(db))
    assert (await note_list(db, me, sort="savedAt:desc", name_has="Saved"))[0] == [13, 11, 10, 12]
    assert (await note_list(db, me, sort="savedAt:asc", name_has="Saved"))[0] == [12, 10, 11, 13]
    # Any other column keeps the ascending tiebreak in either direction.
    assert (await note_list(db, me, sort="rank:desc", name_has="Saved"))[0] == [10, 11, 12, 13]


async def test_then_orders_the_sorts_ties_before_the_tiebreak(db: AsyncSession) -> None:
    for record_id, rank, name in [(10, 1, "b"), (11, 2, "a"), (12, 1, "a"), (13, 1, "c"), (14, 1, "a")]:
        db.add(CrudNote(id=record_id, owner_id=1, name=f"Tie {name}", rank=rank))
    await db.commit()
    me = Owned(await user(db))
    name = col(CrudNote.name)
    assert (await note_list(db, me, sort="rank:asc", name_has="Tie", then=[name]))[0] == [12, 14, 10, 13, 11]
    assert (await note_list(db, me, sort="rank:desc", name_has="Tie", then=[name.desc()]))[0] == [11, 13, 10, 12, 14]
    # With no sort, `then` is the whole order before the tiebreak.
    assert (await note_list(db, me, name_has="Tie", then=[col(CrudNote.rank).desc(), name]))[0] == [11, 12, 14, 10, 13]


@pytest.mark.parametrize("sort", ["title:asc", "name:up", "name"])
async def test_page_refuses_a_sort_it_has_no_column_for(db: AsyncSession, sort: str) -> None:
    with pytest.raises(ValueError, match="unknown sort"):
        await note_list(db, Owned(await user(db)), sort=sort)


def test_sort_pattern_is_the_names_in_order() -> None:
    pattern = sort_pattern({"name": 1, "status": 2, "availableFrom": 3, "price": 4, "checklistState": 5})
    assert pattern == r"^(name|status|availableFrom|price|checklistState):(asc|desc)$"
    assert re.fullmatch(pattern, "price:desc")
    assert not re.fullmatch(pattern, "price:down")
    assert not re.fullmatch(pattern, "owner:asc")
    with pytest.raises(ValueError):
        sort_pattern({})


async def test_a_list_helper_with_a_misspelt_column_fails_on_the_call(db: AsyncSession) -> None:
    with pytest.raises(ValueError, match="CrudNote has no column 'owner'"):
        scoped(select(CrudNote), CrudNote, Owned(await user(db), column="owner"))
    with pytest.raises(ValueError, match="CrudLabel has no column 'deleted_at'"):
        live_or_deleted(select(CrudLabel), CrudLabel, False)
