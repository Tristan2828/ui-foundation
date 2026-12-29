"""The audit log (`audit_log`): every record a person, an AI chat or another
app's key created, changed, deleted or restored, who did it, when, which
chat or key if one, and the fields before and after.

An app's write route asks for an `Audit` (`audit: Audit = Depends(get_audit)`)
and tells it what it wrote. Each call only adds a row to the route's own
session: the route's commit saves it with the write, and a rollback drops
both. Nothing here commits.

An app that keeps a session of its own (synchronous code it carries, on its
own engine) builds the same dependency over it, once, beside the session's:
`get_engine_audit = audit_dependency(get_engine_session)`. Its rows are
added to that session, before the route's commit, as above.

A chat's write tool (foundation_backend.mcp_tools) calls the same route
function, inside `chat_write`. While it is set, the route's row for the
record the tool acts on is dropped, because the tool writes that record's
own row (the whole change across every function it called), and every
other row the route adds carries the chat's `client_id`. So a chat's write
is one row for its record, never two. A write made with a key
(foundation_backend.read_keys) carries the key's label in `read_key`, in
either kind of session. Both null means the write was made in the app
itself.

`read_history` reads a record's rows back, newest first. Who may read them
is the app's rule: it is a function, never a route.
"""

import json
from collections.abc import AsyncIterator, Awaitable, Callable, Collection, Coroutine, Iterator, Mapping
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, cast

from fastapi import Depends, Request
from sqlalchemy import inspect
from sqlalchemy.ext.asyncio import AsyncSession as AnyAsyncSession
from sqlalchemy.orm import Session as AnySyncSession
from sqlmodel import col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend.db import get_session
from foundation_backend.id_range import id_fits
from foundation_backend.models import AuditEntry, OAuthClient, User
from foundation_backend.routers.auth import get_current_user
from foundation_backend.schemas import CamelModel

# A record as the API shows it: a response model's instance, or a mapping
# already in API names and JSON values (which may hold only the keys that
# matter, for a change a route made to another record).
Record = CamelModel | Mapping[str, Any]

# The session an `Audit` adds to: synchronous or not, SQLAlchemy's own class
# or SQLModel's, which extends it.
AuditSession = AnySyncSession | AnyAsyncSession

# A record's version moves with every write: bookkeeping, not a change.
_ALWAYS_IGNORED = frozenset({"updatedAt"})


def snapshot(out: type[CamelModel], record: Any) -> dict[str, Any]:
    """`record` (a table row, or anything `out` validates) as the API shows
    it: `out`'s fields by their API names, JSON values."""
    return out.model_validate(record).model_dump(mode="json", by_alias=True)


def _as_dict(record: Record) -> dict[str, Any]:
    if isinstance(record, CamelModel):
        return record.model_dump(mode="json", by_alias=True)
    return dict(record)


def _row(
    *,
    user_id: int,
    client_id: str | None,
    read_key: str | None = None,
    action: str,
    entity: str,
    record_id: int,
    before: Mapping[str, Any] | None,
    after: Mapping[str, Any],
) -> AuditEntry:
    """The one place an `audit_log` row is built (`Audit` and the chat tools)."""
    return AuditEntry(
        user_id=user_id,
        client_id=client_id,
        read_key=read_key,
        action=action,
        entity=entity,
        record_id=record_id,
        at=datetime.now(timezone.utc),
        before=None if before is None else json.dumps(before, ensure_ascii=False),
        after=json.dumps(after, ensure_ascii=False),
    )


@dataclass(frozen=True)
class _ChatWrite:
    client_id: str
    entity: str
    # None for a create: the record has no id yet.
    record_id: int | None
    action: str


_CHAT_WRITE: ContextVar[_ChatWrite | None] = ContextVar("audit_chat_write", default=None)


@contextmanager
def chat_write(client_id: str, entity: str, record_id: int | None, action: str) -> Iterator[None]:
    """Around a chat tool's call to an entity's write function: the route's
    row for this record is dropped (the tool writes it), and every row it
    keeps carries `client_id`."""
    token = _CHAT_WRITE.set(_ChatWrite(client_id, entity, record_id, action))
    try:
        yield
    finally:
        _CHAT_WRITE.reset(token)


class Audit:
    """The write log for one request (or one chat tool call): who, in which
    session, with which key (its label) if one. Rows are added to `session`
    and saved by its next commit; `add` is all it ever calls on it."""

    def __init__(self, session: AuditSession, user: User, read_key: str | None = None) -> None:
        # Read now: a commit expires the user, and reading an expired
        # attribute under asyncio is MissingGreenlet.
        assert user.id is not None
        self._session = session
        self._user_id = user.id
        self._read_key = read_key

    def _add(
        self, action: str, entity: str, record_id: int, before: Mapping[str, Any] | None, after: Mapping[str, Any]
    ) -> bool:
        chat = _CHAT_WRITE.get()
        if chat is not None and entity == chat.entity:
            if chat.record_id is None and action == "create" and chat.action == "create":
                return False
            if chat.record_id is not None and record_id == chat.record_id:
                return False
        self._session.add(
            _row(
                user_id=self._user_id,
                client_id=None if chat is None else chat.client_id,
                read_key=self._read_key,
                action=action,
                entity=entity,
                record_id=record_id,
                before=before,
                after=after,
            )
        )
        return True

    def created(self, entity: str, record_id: int, after: Record) -> None:
        """A new record: `after` is the whole of it."""
        self._add("create", entity, record_id, None, _as_dict(after))

    def updated(
        self, entity: str, record_id: int, before: Record, after: Record, *, ignore: Collection[str] = ()
    ) -> bool:
        """A changed record: only the top-level keys whose values differ are
        kept, `updatedAt` and `ignore` left out. No row when nothing is left;
        returns whether one was added."""
        old, new = _as_dict(before), _as_dict(after)
        skip = _ALWAYS_IGNORED | set(ignore)
        changed = [key for key in dict.fromkeys([*old, *new]) if key not in skip and old.get(key) != new.get(key)]
        if not changed:
            return False
        return self._add(
            "update",
            entity,
            record_id,
            {key: old.get(key) for key in changed},
            {key: new.get(key) for key in changed},
        )

    def deleted(self, entity: str, record_id: int, record: Record) -> None:
        """A deleted record: the whole of it, in both, so the log alone can
        rebuild it."""
        whole = _as_dict(record)
        self._add("delete", entity, record_id, whole, whole)

    def restored(self, entity: str, record_id: int, record: Record) -> None:
        """A restored record: the whole of it, in both."""
        whole = _as_dict(record)
        self._add("restore", entity, record_id, whole, whole)


# Set on each dependency `audit_dependency` builds, for `is_audit_dependency`.
_BUILT_MARK = "_foundation_audit_dependency"


def audit_dependency(
    session_dependency: Callable[
        ..., AuditSession | Awaitable[AuditSession] | Iterator[AuditSession] | AsyncIterator[AuditSession]
    ],
) -> Callable[..., Coroutine[Any, Any, Audit]]:
    """A write route's `Audit` dependency over `session_dependency`: the
    signed-in person, and the session that dependency gives the route.

    The route takes its own session as `Depends(session_dependency)` too:
    FastAPI hands both the one session, and the route's commit saves the
    row. Asked for with `scope="function"` or `use_cache=False`, the route's
    would be a second session, and the row never saved; an app that needs
    such a scope passes a function that takes the session that way and
    returns it. The session is on the database that holds `audit_log`."""

    async def audit(
        user: User = Depends(get_current_user),
        session: AuditSession = Depends(session_dependency),
        # Last, so a call outside FastAPI's injection may leave it out.
        request: Request = cast(Request, None),
    ) -> Audit:
        # Set by read_keys.user_for_key, which `user` above came through.
        read_key = None if request is None else getattr(request.state, "read_key_label", None)
        return Audit(session, user, read_key)

    setattr(audit, _BUILT_MARK, True)
    return audit


def is_audit_dependency(call: object) -> bool:
    """Whether `audit_dependency` built `call` (`get_audit` is one)."""
    return getattr(call, _BUILT_MARK, False) is True


# The route's `Audit` over the package's own session (foundation_backend.db).
get_audit = audit_dependency(get_session)


@dataclass(frozen=True)
class Change:
    """One `audit_log` row, read back."""

    id: int
    at: datetime
    action: str
    user_id: int
    # None once the account is removed.
    user_name: str | None
    # None for a write made in the app itself, or with a key.
    client_id: str | None
    # None for a write made in the app, or a chat that is gone.
    chat_name: str | None
    before: dict[str, Any] | None
    after: dict[str, Any]
    # The label of the key the write was made with; None without one.
    read_key: str | None = None


async def read_history(
    session: AsyncSession, entity: str, record_id: int, *, limit: int = 50, before_id: int | None = None
) -> list[Change]:
    """A record's rows, newest first, at most `limit`. For the next page,
    pass the last one's `id` as `before_id`."""
    mapper = inspect(AuditEntry)
    dialect = session.get_bind(mapper).dialect
    if not id_fits(mapper.columns["record_id"].type, record_id, dialect):
        return []
    stmt = (
        select(AuditEntry, User.name, OAuthClient.client_name)
        .outerjoin(User, col(User.id) == col(AuditEntry.user_id))
        .outerjoin(OAuthClient, col(OAuthClient.client_id) == col(AuditEntry.client_id))
        .where(AuditEntry.entity == entity, AuditEntry.record_id == record_id)
    )
    # One past what the column holds is after every row.
    if before_id is not None and id_fits(mapper.columns["id"].type, before_id, dialect):
        stmt = stmt.where(col(AuditEntry.id) < before_id)
    stmt = stmt.order_by(col(AuditEntry.id).desc()).limit(limit)
    rows = (await session.exec(stmt)).all()
    return [
        Change(
            id=entry.id,
            at=entry.at,
            action=entry.action,
            user_id=entry.user_id,
            user_name=user_name,
            client_id=entry.client_id,
            chat_name=chat_name,
            before=None if entry.before is None else json.loads(entry.before),
            after=json.loads(entry.after),
            read_key=entry.read_key,
        )
        for entry, user_name, chat_name in rows
        if entry.id is not None
    ]
