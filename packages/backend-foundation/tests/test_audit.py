"""The audit log of every write (foundation_backend.audit): an app's route
logs in its own transaction, a chat's write stays one row per record, a
record's history reads back, and the check finds write routes that don't
log. A stand-in table and routes here; the template's
backend/tests/test_write_log.py is the same through its widgets."""

from collections.abc import AsyncGenerator, Generator, Iterator
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pytest
import pytest_asyncio
from fastapi import APIRouter, Depends, FastAPI, HTTPException
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import Session as SyncSession
from sqlmodel import Field, SQLModel, col, create_engine, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import mcp
from foundation_backend.audit import Audit, audit_dependency, chat_write, get_audit, read_history, snapshot
from foundation_backend.db import get_session
from foundation_backend.mcp import ListArgs, McpEntity, register_entities
from foundation_backend.mcp_tools import Caller, call_tool
from foundation_backend.models import AuditEntry, McpAuditEntry, OAuthClient, User
from foundation_backend.routers import auth
from foundation_backend.routers.auth import get_current_user
from foundation_backend.schemas import CamelModel
from foundation_backend.testing.audit import unlogged_write_routes
from foundation_backend.testing.signed_in import session_cookie


class Memo(SQLModel, table=True):
    """An app's own record."""

    __tablename__ = "audit_test_memos"

    id: int | None = Field(default=None, primary_key=True)
    title: str
    pinned: bool = False
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    deleted: bool = False


class MemoOut(CamelModel):
    id: int
    title: str
    pinned: bool
    updated_at: datetime


class MemoIn(CamelModel):
    title: str | None = None
    pinned: bool | None = None


async def _rows(session: AsyncSession) -> list[AuditEntry]:
    return list((await session.exec(select(AuditEntry).order_by(col(AuditEntry.id)))).all())


async def _memo(session: AsyncSession, title: str = "Groceries") -> Memo:
    memo = Memo(title=title)
    session.add(memo)
    await session.commit()
    await session.refresh(memo)
    return memo


@pytest_asyncio.fixture
async def user(session: AsyncSession) -> User:
    found = await session.get(User, 1)
    assert found is not None
    return found


async def _fresh(session: AsyncSession, user: User) -> User:
    """`user` loaded again: a commit expires it, as it does a route's."""
    await session.refresh(user)
    return user


# ------------------------------------------------------------ the writer


async def test_each_kind_of_write_is_one_row_saved_by_the_writes_own_commit(
    session: AsyncSession, user: User
) -> None:
    audit = Audit(session, user)
    memo = Memo(title="Groceries")
    session.add(memo)
    await session.flush()
    assert memo.id is not None
    memo_id = memo.id
    audit.created("memos", memo_id, snapshot(MemoOut, memo))
    await session.commit()

    await session.refresh(memo)
    before = snapshot(MemoOut, memo)
    memo.title, memo.updated_at = "Shopping", datetime.now(timezone.utc)
    assert audit.updated("memos", memo_id, before, snapshot(MemoOut, memo))
    memo.deleted = True
    audit.deleted("memos", memo_id, snapshot(MemoOut, memo))
    await session.commit()
    await session.refresh(memo)
    memo.deleted = False
    audit.restored("memos", memo_id, snapshot(MemoOut, memo))
    await session.commit()

    rows = await _rows(session)
    assert [row.action for row in rows] == ["create", "update", "delete", "restore"]
    assert {(row.entity, row.record_id, row.user_id, row.client_id) for row in rows} == {("memos", memo_id, 1, None)}
    create, update, delete, restore = rows
    assert create.before is None and '"title": "Groceries"' in create.after
    # Only what changed, never the version.
    assert update.before == '{"title": "Groceries"}' and update.after == '{"title": "Shopping"}'
    assert delete.before == delete.after and '"pinned": false' in delete.after
    assert restore.before == restore.after


async def test_a_write_rolled_back_leaves_no_row(session: AsyncSession, user: User) -> None:
    memo = await _memo(session)
    assert memo.id is not None
    memo_id = memo.id
    audit = Audit(session, await _fresh(session, user))
    before = snapshot(MemoOut, memo)
    memo.title = "Changed"
    audit.updated("memos", memo_id, before, snapshot(MemoOut, memo))
    await session.rollback()
    assert await _rows(session) == []
    assert (await session.get(Memo, memo_id)) is not None
    assert (await session.get(Memo, memo_id)).title == "Groceries"  # type: ignore[union-attr]


async def test_an_update_that_changes_nothing_adds_no_row(session: AsyncSession, user: User) -> None:
    audit = Audit(session, user)
    same = {"id": 1, "title": "A", "updatedAt": "2026-01-01T00:00:00Z"}
    moved = {**same, "updatedAt": "2026-01-02T00:00:00Z"}
    assert audit.updated("memos", 1, same, moved) is False
    # A key named in ignore is bookkeeping too.
    assert audit.updated("memos", 1, {**same, "seen": 1}, {**same, "seen": 2}, ignore=("seen",)) is False
    await session.commit()
    assert await _rows(session) == []


async def test_a_mapping_record_is_taken_as_it_is(session: AsyncSession, user: User) -> None:
    """How a route logs a change it made to another record: only the keys
    that matter, in API names."""
    audit = Audit(session, user)
    assert audit.updated("memos", 7, {"genre": "Puzzle", "title": "Same"}, {"genre": "Strategy", "title": "Same"})
    await session.commit()
    (row,) = await _rows(session)
    assert (row.before, row.after) == ('{"genre": "Puzzle"}', '{"genre": "Strategy"}')


def test_the_old_name_still_imports() -> None:
    assert McpAuditEntry is AuditEntry
    assert AuditEntry.__tablename__ == "audit_log"


# ------------------------------------------------------------ inside a chat


async def test_inside_a_chats_write_the_target_is_dropped_and_the_rest_carry_the_chat(
    session: AsyncSession, user: User
) -> None:
    audit = Audit(session, user)
    with chat_write("chat-1", "memos", 3, "update"):
        assert audit.updated("memos", 3, {"title": "A"}, {"title": "B"}) is False
        assert audit.updated("memos", 4, {"title": "A"}, {"title": "B"}) is True
        assert audit.updated("tags", 3, {"name": "A"}, {"name": "B"}) is True
    with chat_write("chat-1", "memos", None, "create"):
        audit.created("memos", 9, {"id": 9})
        audit.created("tags", 9, {"id": 9})
    # Outside it, the app's own again.
    audit.created("memos", 10, {"id": 10})
    await session.commit()
    rows = await _rows(session)
    assert [(row.entity, row.record_id, row.client_id) for row in rows] == [
        ("memos", 4, "chat-1"),
        ("tags", 3, "chat-1"),
        ("tags", 9, "chat-1"),
        ("memos", 10, None),
    ]


async def _get_memo(session: AsyncSession, _user: User, record_id: int) -> Memo:
    memo = await session.get(Memo, record_id)
    if memo is None:
        raise HTTPException(status_code=404)
    return memo


async def _list_memos(session: AsyncSession, _user: User, _args: ListArgs) -> tuple[list[Any], int]:
    memos = list((await session.exec(select(Memo))).all())
    return memos, len(memos)


async def _create_memo(session: AsyncSession, user: User, payload: MemoIn) -> Memo:
    return await create_memo(payload, session, Audit(session, user))


async def _update_memo(session: AsyncSession, user: User, record_id: int, payload: MemoIn) -> Memo:
    return await update_memo(record_id, payload, session, Audit(session, user))


async def _delete_memo(session: AsyncSession, user: User, record_id: int) -> None:
    audit = Audit(session, user)
    memo = await _get_memo(session, user, record_id)
    audit.deleted("memos", record_id, snapshot(MemoOut, memo))
    memo.deleted = True
    await session.commit()


async def _restore_memo(session: AsyncSession, user: User, record_id: int) -> Memo:
    audit = Audit(session, user)
    memo = await _get_memo(session, user, record_id)
    memo.deleted = False
    audit.restored("memos", record_id, snapshot(MemoOut, memo))
    await session.commit()
    await session.refresh(memo)
    return memo


MEMOS = McpEntity(
    name="memos",
    singular="memo",
    out=MemoOut,
    title="title",
    get=_get_memo,
    list=_list_memos,
    create_schema=MemoIn,
    create=_create_memo,
    update_schema=MemoIn,
    update=_update_memo,
    delete=_delete_memo,
    restore=_restore_memo,
)


@pytest.fixture
def memos_registered() -> Iterator[None]:
    register_entities({"memos": MEMOS})
    yield
    mcp.ENTITIES.clear()


@pytest.mark.usefixtures("memos_registered")
async def test_a_chats_write_is_one_row_per_record_with_the_chats_id(session: AsyncSession, user: User) -> None:
    other = await _memo(session, "Other")
    assert other.id is not None
    other_id = other.id
    caller = Caller(user=await _fresh(session, user), client_id="chat-1")
    assert await call_tool(session, caller, "create", {"entity": "memos", "fields": {"title": "New"}})
    created_id = (await _rows(session))[-1].record_id
    # The update below also renames "Other" (update_memo's side effect),
    # as a genre's removal moves its games.
    assert await call_tool(session, caller, "update", {"url": f"/memos/{created_id}", "fields": {"title": "Renamed"}})
    assert await call_tool(session, caller, "delete", {"url": f"/memos/{created_id}"})
    assert await call_tool(session, caller, "restore", {"url": f"/memos/{created_id}"})
    rows = await _rows(session)
    assert [(row.action, row.record_id, row.client_id) for row in rows] == [
        ("create", created_id, "chat-1"),
        ("update", other_id, "chat-1"),
        ("update", created_id, "chat-1"),
        ("delete", created_id, "chat-1"),
        ("restore", created_id, "chat-1"),
    ]


# ------------------------------------------------------------ through a route

router = APIRouter(dependencies=[Depends(get_current_user)])


@router.post("/memos", response_model=MemoOut)
async def create_memo(
    payload: MemoIn, session: AsyncSession = Depends(get_session), audit: Audit = Depends(get_audit)
) -> Memo:
    memo = Memo(title=payload.title or "", pinned=bool(payload.pinned))
    session.add(memo)
    await session.flush()
    await session.refresh(memo)
    assert memo.id is not None
    audit.created("memos", memo.id, snapshot(MemoOut, memo))
    await session.commit()
    await session.refresh(memo)
    return memo


@router.patch("/memos/{memo_id}", response_model=MemoOut)
async def update_memo(
    memo_id: int, payload: MemoIn, session: AsyncSession = Depends(get_session), audit: Audit = Depends(get_audit)
) -> Memo:
    memo = await session.get(Memo, memo_id)
    if memo is None:
        raise HTTPException(status_code=404)
    before = snapshot(MemoOut, memo)
    if payload.title == "Refused":
        raise HTTPException(status_code=422, detail="Refused")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(memo, key, value)
    memo.updated_at = datetime.now(timezone.utc)
    # A change to another record, logged as its own row.
    other = (await session.exec(select(Memo).where(Memo.title == "Other"))).first()
    if other is not None and other.id is not None:
        other.title = "Other, renamed"
        audit.updated("memos", other.id, {"title": "Other"}, {"title": other.title})
    await session.flush()
    await session.refresh(memo)
    audit.updated("memos", memo_id, before, snapshot(MemoOut, memo))
    await session.commit()
    await session.refresh(memo)
    return memo


@router.delete("/memos/{memo_id}", status_code=204)
async def delete_memo_unlogged(memo_id: int) -> None:
    """A write route that doesn't ask for the log."""


memo_app = FastAPI()
memo_app.include_router(auth.router, prefix="/api")
memo_app.include_router(router, prefix="/api")


@pytest_asyncio.fixture
async def memo_client(session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
        yield session

    cookies = await session_cookie(session, 1)
    memo_app.dependency_overrides[get_session] = override_get_session
    async with AsyncClient(transport=ASGITransport(app=memo_app), base_url="http://test", cookies=cookies) as ac:
        yield ac
    memo_app.dependency_overrides.clear()


async def test_a_route_logs_as_the_signed_in_person(session: AsyncSession, memo_client: AsyncClient) -> None:
    created = await memo_client.post("/api/memos", json={"title": "Groceries"})
    assert created.status_code == 200
    memo_id = created.json()["id"]
    assert (await memo_client.patch(f"/api/memos/{memo_id}", json={"pinned": True})).status_code == 200
    # The same values again: nothing to log.
    assert (await memo_client.patch(f"/api/memos/{memo_id}", json={"pinned": True})).status_code == 200
    # Refused before its commit: no row.
    assert (await memo_client.patch(f"/api/memos/{memo_id}", json={"title": "Refused"})).status_code == 422
    await session.rollback()
    rows = await _rows(session)
    assert [(row.action, row.user_id, row.client_id) for row in rows] == [("create", 1, None), ("update", 1, None)]
    assert rows[1].after == '{"pinned": true}'


def test_unlogged_write_routes_names_the_apps_write_routes_without_the_log() -> None:
    # The package's own routes (auth's POSTs) are left out; the GET-free
    # router's two logged writes pass; the one that doesn't log is named.
    assert unlogged_write_routes(memo_app) == ["DELETE /api/memos/{memo_id}"]


# ------------------------------------------------------------ over an app's own session


def get_engine_session() -> Generator[SyncSession, None, None]:
    """An app's own synchronous session; each test puts its engine's here."""
    raise NotImplementedError
    yield


def get_engine_session_for_the_call(
    session: SyncSession = Depends(get_engine_session, scope="function"),
) -> SyncSession:
    return session


get_engine_audit = audit_dependency(get_engine_session)
get_engine_audit_for_the_call = audit_dependency(get_engine_session_for_the_call)

engine_router = APIRouter()


@engine_router.post("/engine-memos")
def create_engine_memo(
    payload: MemoIn, session: SyncSession = Depends(get_engine_session), audit: Audit = Depends(get_engine_audit)
) -> int:
    memo = Memo(title=payload.title or "")
    session.add(memo)
    session.flush()
    assert memo.id is not None
    audit.created("memos", memo.id, snapshot(MemoOut, memo))
    if payload.title == "Refused":
        session.rollback()
        raise HTTPException(status_code=422, detail="Refused")
    session.commit()
    return memo.id


@engine_router.post("/engine-memos/function-scope")
def create_engine_memo_for_the_call(
    payload: MemoIn,
    session: SyncSession = Depends(get_engine_session, scope="function"),
    audit: Audit = Depends(get_engine_audit_for_the_call),
) -> int:
    return create_engine_memo(payload, session, audit)


@engine_router.delete("/engine-memos/{memo_id}", status_code=204)
def delete_engine_memo_unlogged(memo_id: int, session: SyncSession = Depends(get_engine_session)) -> None:
    """A write route with the app's session that doesn't ask for the log."""


engine_app = FastAPI()
engine_app.include_router(engine_router, prefix="/api")


@pytest_asyncio.fixture
async def engine_client(tmp_path: Path) -> AsyncGenerator[tuple[AsyncClient, SyncSession], None]:
    """The app signed in, its synchronous engine and the package's own on one
    database file, and a third session to read what was committed."""
    file = (tmp_path / "engine.db").as_posix()
    sync_engine, async_engine = create_engine(f"sqlite:///{file}"), create_async_engine(f"sqlite+aiosqlite:///{file}")
    SQLModel.metadata.create_all(sync_engine)

    def engine_session() -> Generator[SyncSession, None, None]:
        with SyncSession(sync_engine) as session:
            yield session

    async def package_session() -> AsyncGenerator[AsyncSession, None]:
        async with AsyncSession(async_engine) as session:
            yield session

    async with AsyncSession(async_engine) as session:
        session.add(User(id=1, email="test@example.com", name="Test User", password_hash="unused"))
        await session.commit()
        cookies = await session_cookie(session, 1)
    engine_app.dependency_overrides = {get_engine_session: engine_session, get_session: package_session}
    transport = ASGITransport(app=engine_app)
    with SyncSession(sync_engine) as reader:
        async with AsyncClient(transport=transport, base_url="http://test", cookies=cookies) as ac:
            yield ac, reader
    engine_app.dependency_overrides = {}
    sync_engine.dispose()
    await async_engine.dispose()


@pytest.mark.parametrize("path", ["/api/engine-memos", "/api/engine-memos/function-scope"])
async def test_a_synchronous_sessions_commit_saves_the_write_and_its_row(
    engine_client: tuple[AsyncClient, SyncSession], path: str
) -> None:
    client, reader = engine_client
    created = await client.post(path, json={"title": "Groceries"})
    assert created.status_code == 200
    (row,) = reader.scalars(select(AuditEntry)).all()
    assert (row.action, row.entity, row.record_id, row.user_id) == ("create", "memos", created.json(), 1)
    (memo,) = reader.scalars(select(Memo)).all()
    assert (memo.id, memo.title) == (created.json(), "Groceries")


async def test_a_synchronous_sessions_rollback_drops_the_write_and_its_row(
    engine_client: tuple[AsyncClient, SyncSession],
) -> None:
    client, reader = engine_client
    assert (await client.post("/api/engine-memos", json={"title": "Refused"})).status_code == 422
    assert reader.scalars(select(Memo)).all() == []
    assert reader.scalars(select(AuditEntry)).all() == []


async def test_a_log_over_an_apps_session_still_needs_a_signed_in_person(
    engine_client: tuple[AsyncClient, SyncSession],
) -> None:
    client, reader = engine_client
    client.cookies.clear()
    assert (await client.post("/api/engine-memos", json={"title": "Groceries"})).status_code == 401
    assert reader.scalars(select(Memo)).all() == []


def test_unlogged_write_routes_counts_a_log_the_app_built() -> None:
    # The two that ask for a log over the app's own session pass; the one
    # with that session and no log is named.
    assert unlogged_write_routes(engine_app) == ["DELETE /api/engine-memos/{memo_id}"]


# ------------------------------------------------------------ reading it back


async def test_read_history_is_newest_first_with_names_and_pages(session: AsyncSession, user: User) -> None:
    now = datetime.now(timezone.utc)
    session.add(OAuthClient(client_id="chat-1", client_name="Desk chat", redirect_uris="[]", created_at=now))
    session.add(User(id=2, email="gone@example.com", name="Gone", password_hash="unused"))
    await session.commit()
    audit = Audit(session, await _fresh(session, user))
    audit.created("memos", 5, {"id": 5, "title": "A"})
    with chat_write("chat-1", "notes", 1, "update"):
        audit.updated("memos", 5, {"title": "A"}, {"title": "B"})
    audit.updated("memos", 6, {"title": "X"}, {"title": "Y"})  # another record
    gone = await session.get(User, 2)
    assert gone is not None
    Audit(session, gone).updated("memos", 5, {"title": "B"}, {"title": "C"})
    await session.commit()
    await session.delete(gone)
    await session.commit()

    history = await read_history(session, "memos", 5)
    assert [(change.action, change.after) for change in history] == [
        ("update", {"title": "C"}),
        ("update", {"title": "B"}),
        ("create", {"id": 5, "title": "A"}),
    ]
    # A removed account has no name; a chat's write has its name; the app's has none.
    assert [(change.user_name, change.client_id, change.chat_name) for change in history] == [
        (None, None, None),
        ("Test User", "chat-1", "Desk chat"),
        ("Test User", None, None),
    ]
    assert history[0].before == {"title": "B"} and history[2].before is None

    first = await read_history(session, "memos", 5, limit=2)
    # Ids past what the columns hold: no such record, and before every row there is.
    assert await read_history(session, "memos", 2**63) == []
    assert await read_history(session, "memos", 5, limit=2, before_id=2**63) == first
    rest = await read_history(session, "memos", 5, limit=2, before_id=first[-1].id)
    assert [change.id for change in first + rest] == [change.id for change in history]
