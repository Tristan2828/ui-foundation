"""The blocks every entity's router repeats, as functions the router calls.

The router keeps every route, its signature, its docstring and its
`responses=`, so the MCP registry (which calls the route functions) and the
spec conformance check see no difference. What moves here is the code
between them that every entity copied:

- `get_or_404`: one record, or the entity's 404. Another user's record, a
  missing one, one on the wrong side of the soft delete and an id its
  column can't hold are the same 404, so a 404 never confirms an id exists.
- `field_error`, `item_field_error`: one 422 on one field (or one item of a
  list field), FastAPI's shape, which openapi.yaml's ValidationErrorBody
  describes and a form binds to the field.
- `check_refs`, `check_item_refs`: the ids a write refers to exist, are in
  scope and (by default) aren't soft-deleted; else a field error, never a
  foreign-key 500 at commit.
- `check_unique`: a name no other live record in scope has, compared
  trimmed and case-insensitively; else a field error.
- `soft_delete`, `restore`: mark or unmark `deleted_at`, each logged.
  `restore` refuses with a 409 when a live record has taken one of its
  unique values since.
- `scoped`, `live_or_deleted`, `page`, `sort_pattern`: a list's owner
  scope, its live or deleted rows, and its count, sort, order for ties,
  unique tiebreak and page. The entity's own filters go between `live_or_deleted` and
  `page`; `sort_pattern` is the `sort` query's `pattern`.

Who may see a row is always named: `Owned(user)` (the row's owner column is
the user's id) or `Shared()` (every signed-in user reads the table). There
is no default, so an unscoped read can't happen by leaving out an argument.

Nothing here commits: the route does, so a write stays one transaction and
an AI chat's tool calling the route gets the same boundaries. A write
helper takes the route's `Audit`, so it can't skip the log.

What stays in the router: the payload handling, the list's filters and its
`Page`, the response model, the audit's `created` and `updated` calls with
their snapshots, the version check (foundation_backend.versions), the
wording of every 404 and field error, a hard delete (`session.delete`), and
a cascade to children.
An entity that doesn't fit (a scope that is neither one owner nor shared,
records not keyed by `id`) keeps its own code.

Column names (the owner, `deleted_at`, the unique column) are checked
against the model when a call starts, so a misspelt one fails on its first
test, not in production.

docs/foundation/add-an-entity.md step 10, "Deleting" and "Names that must
be unique" show them in a router; the template's routers/widgets.py uses
them.
"""

import re
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, TypeVar

from fastapi import HTTPException
from fastapi.exceptions import RequestValidationError
from sqlalchemy import ColumnElement, DateTime, Select, func, inspect, literal
from sqlmodel import SQLModel, select
from sqlmodel.sql.expression import SelectOfScalar
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend.audit import Audit, snapshot
from foundation_backend.id_range import id_fits
from foundation_backend.models import User
from foundation_backend.schemas import CamelModel

M = TypeVar("M", bound=SQLModel)
S = TypeVar("S", bound=Select[Any])

DELETED_AT = "deleted_at"


@dataclass(frozen=True)
class Owned:
    """Rows whose owner column (`column`, by default `owner_id`) is `user`'s id."""

    user: User
    column: str = "owner_id"


@dataclass(frozen=True)
class Shared:
    """Every row: a table every signed-in user reads (a list of categories)."""


Scope = Owned | Shared


@dataclass(frozen=True)
class UniqueRule:
    """A value `restore` checks no live record in `scope` has taken since the
    record was deleted. `detail` is the 409's message."""

    column: str
    scope: Scope
    detail: str = "Another record has taken this name since it was deleted. Rename that one first."


def _column(model: type[SQLModel], name: str) -> Any:
    """The model's mapped column `name`, or a ValueError naming it."""
    if name not in inspect(model).columns:
        raise ValueError(f"{model.__name__} has no column {name!r}")
    return getattr(model, name)


def _user_id(scope: Owned) -> int:
    if scope.user.id is None:
        raise ValueError("Owned(user) needs a saved user, with an id")
    return scope.user.id


def _scope_where(stmt: S, model: type[SQLModel], scope: Scope) -> S:
    if isinstance(scope, Owned):
        return stmt.where(_column(model, scope.column) == _user_id(scope))
    return stmt


def _folded(value: Any) -> ColumnElement[str]:
    """Trimmed and lower-cased by the database, so both sides of a
    comparison are folded by the same rules (SQLite's lower() is ASCII only)."""
    return func.lower(func.trim(value))


def field_error(field: str, msg: str, *, type: str = "value_error") -> RequestValidationError:
    """A 422 on one body field (`loc` ["body", field]): `raise field_error(...)`."""
    return RequestValidationError([{"loc": ("body", field), "msg": msg, "type": type}])


def item_field_error(
    field: str, index: int, item_field: str, msg: str, *, type: str = "value_error"
) -> RequestValidationError:
    """A 422 on one item of a list field (`loc` ["body", field, index,
    item_field]), so the form binds it to that row."""
    return RequestValidationError([{"loc": ("body", field, index, item_field), "msg": msg, "type": type}])


async def get_or_404(
    session: AsyncSession,
    model: type[M],
    record_id: int,
    *,
    scope: Scope,
    detail: str,
    deleted: bool | None = False,
    lock: bool = False,
    deleted_column: str = DELETED_AT,
) -> M:
    """The record `record_id` of `model`, or an HTTPException 404 with
    `detail` (the entity's own wording, "Widget not found").

    A record outside `scope` is the same 404 as a missing one: a 403 would
    confirm the id exists. `deleted` picks the side of the soft delete:
    False (live only, the default), True (deleted only: restore), None (the
    model has no soft delete). An id the primary key's column can't hold is
    a missing record's 404 too.

    `lock` holds the row until the commit (SELECT ... FOR UPDATE on
    Postgres, nothing on SQLite), for an update that checks its version,
    and gives it as it is once held: an object this session read before is
    loaded again, so a save made since is seen. What the caller had changed
    in the session and not written yet is written first (a flush), so it's
    kept."""
    # (attribute, value) the record must have to be in scope; none when shared.
    owner = (_column(model, scope.column).key, _user_id(scope)) if isinstance(scope, Owned) else None
    if deleted is not None:
        _column(model, deleted_column)
    mapper = inspect(model)
    if not id_fits(mapper.primary_key[0].type, record_id, session.get_bind(mapper).dialect):
        raise HTTPException(status_code=404, detail=detail)
    if lock:
        # Loading the row again replaces the object's values. The query's own
        # autoflush saves unwritten ones from that, but not in a session
        # that has it off.
        await session.flush()
    record = await session.get(model, record_id, with_for_update=lock, populate_existing=lock)
    if (
        record is None
        or (owner is not None and getattr(record, owner[0]) != owner[1])
        or (deleted is not None and (getattr(record, deleted_column) is not None) != deleted)
    ):
        raise HTTPException(status_code=404, detail=detail)
    return record


async def _found_ids(
    session: AsyncSession,
    model: type[SQLModel],
    ids: Sequence[int],
    *,
    scope: Scope,
    live: bool,
    deleted_column: str,
) -> set[int]:
    id_column = _column(model, "id")
    dialect = session.get_bind(inspect(model)).dialect
    # One the column can't hold is unknown, and must not reach the query.
    wanted = {i for i in ids if id_fits(id_column.type, i, dialect)}
    if not wanted:
        return set()
    stmt: SelectOfScalar[Any] = select(id_column).where(id_column.in_(wanted))
    stmt = _scope_where(stmt, model, scope)
    if live:
        stmt = stmt.where(_column(model, deleted_column).is_(None))
    return set((await session.exec(stmt)).all())


async def check_refs(
    session: AsyncSession,
    model: type[SQLModel],
    ids: Iterable[int],
    *,
    field: str,
    scope: Scope,
    live: bool = True,
    msg: str = "unknown ids: {missing}",
    deleted_column: str = DELETED_AT,
) -> None:
    """Every id in `ids` is a `model` record in `scope`, and with `live`
    (the default) not soft-deleted; else one field error on `field` (type
    `value_error.foreign_key`), `msg` with `{missing}` the ids not found.
    Another user's record, or a deleted one, is as unknown as a missing
    one. `live=False` for a model without soft delete."""
    wanted = list(ids)
    if isinstance(scope, Owned):
        _column(model, scope.column)
    if live:
        _column(model, deleted_column)
    if not wanted:
        return
    found = await _found_ids(session, model, wanted, scope=scope, live=live, deleted_column=deleted_column)
    if missing := [i for i in wanted if i not in found]:
        raise field_error(field, msg.format(missing=missing), type="value_error.foreign_key")


async def check_item_refs(
    session: AsyncSession,
    model: type[SQLModel],
    ids: Sequence[int],
    *,
    field: str,
    item_field: str,
    scope: Scope,
    live: bool = True,
    msg: str = "Not found",
    deleted_column: str = DELETED_AT,
) -> None:
    """`check_refs` for a list of sub-records: `ids[i]` is item i's
    reference. One error per unknown one, at its own item's path
    (["body", field, i, item_field]), so the form marks each row."""
    if isinstance(scope, Owned):
        _column(model, scope.column)
    if live:
        _column(model, deleted_column)
    if not ids:
        return
    found = await _found_ids(session, model, ids, scope=scope, live=live, deleted_column=deleted_column)
    if issues := [
        {"loc": ("body", field, index, item_field), "msg": msg, "type": "value_error.foreign_key"}
        for index, ref in enumerate(ids)
        if ref not in found
    ]:
        raise RequestValidationError(issues)


async def _taken(
    session: AsyncSession,
    model: type[SQLModel],
    column: str,
    value: str,
    *,
    scope: Scope,
    exclude_id: int | None,
    live_only: bool,
    deleted_column: str,
) -> bool:
    id_column = _column(model, "id")
    stmt: SelectOfScalar[Any] = select(id_column).where(_folded(_column(model, column)) == _folded(literal(value)))
    stmt = _scope_where(stmt, model, scope)
    if exclude_id is not None:
        stmt = stmt.where(id_column != exclude_id)
    if live_only:
        stmt = stmt.where(_column(model, deleted_column).is_(None))
    return (await session.exec(stmt.limit(1))).first() is not None


async def check_unique(
    session: AsyncSession,
    model: type[SQLModel],
    column: str,
    value: str,
    *,
    field: str,
    scope: Scope,
    exclude_id: int | None = None,
    live_only: bool = True,
    msg: str = "Already in use",
    deleted_column: str = DELETED_AT,
) -> None:
    """No other record in `scope` has `value` in `column`, compared trimmed
    and ignoring case; else a field error on `field` (the wire name, type
    `value_error.unique`). `exclude_id` is the record being updated. With
    `live_only` (the default) a deleted record's value is free.

    The app's migration adds the matching partial unique index
    (lower(name) WHERE deleted_at IS NULL): this check gives the field
    error, the index stops two creates racing past it."""
    if isinstance(scope, Owned):
        _column(model, scope.column)
    if live_only:
        _column(model, deleted_column)
    if await _taken(
        session,
        model,
        column,
        value,
        scope=scope,
        exclude_id=exclude_id,
        live_only=live_only,
        deleted_column=deleted_column,
    ):
        raise field_error(field, msg, type="value_error.unique")


def _record_id(record: SQLModel) -> int:
    record_id = getattr(record, "id", None)
    if not isinstance(record_id, int):
        raise ValueError(f"{type(record).__name__} has no id yet: flush it first")
    return record_id


def soft_delete(
    record: SQLModel,
    *,
    audit: Audit,
    table: str,
    out: type[CamelModel],
    deleted_column: str = DELETED_AT,
) -> None:
    """Logs the whole record as deleted (`table` is the log's entity name,
    `out` the response model it is shown as), then sets `deleted_column` to
    now. The route commits."""
    _column(type(record), deleted_column)
    audit.deleted(table, _record_id(record), snapshot(out, record))
    setattr(record, deleted_column, datetime.now(timezone.utc))


async def restore(
    session: AsyncSession,
    record: M,
    *,
    audit: Audit,
    table: str,
    out: type[CamelModel],
    unique: Sequence[UniqueRule] = (),
    deleted_column: str = DELETED_AT,
) -> M:
    """Clears `deleted_column` and logs the record as restored. Refuses
    first with a 409 (the rule's `detail`) when a live record in the rule's
    scope has taken one of the `unique` values since: the restore route's
    `responses=` lists 409 when it passes any. The route commits."""
    model = type(record)
    _column(model, deleted_column)
    record_id = _record_id(record)
    for rule in unique:
        value = getattr(record, _column(model, rule.column).key)
        if value is not None and await _taken(
            session,
            model,
            rule.column,
            value,
            scope=rule.scope,
            exclude_id=record_id,
            live_only=True,
            deleted_column=deleted_column,
        ):
            raise HTTPException(status_code=409, detail=rule.detail)
    setattr(record, deleted_column, None)
    session.add(record)
    audit.restored(table, record_id, snapshot(out, record))
    return record


def scoped(stmt: S, model: type[SQLModel], scope: Scope) -> S:
    """`stmt` narrowed to the rows `scope` may see: with `Owned(user)`, the
    rows whose owner column is the user's id; with `Shared()`, unchanged.
    A list starts here, so another user's rows are never counted or paged."""
    return _scope_where(stmt, model, scope)


def live_or_deleted(
    stmt: S, model: type[SQLModel], deleted: bool, *, deleted_column: str = DELETED_AT
) -> S:
    """The live rows, or with `deleted` only the soft-deleted ones (the
    trash): the list's `deleted` query. Never both."""
    column = _column(model, deleted_column)
    return stmt.where(column.is_not(None) if deleted else column.is_(None))


def sort_pattern(sort_columns: Mapping[str, Any]) -> str:
    """The `sort` query's `pattern`, `^(a|b):(asc|desc)$`, the names in
    `sort_columns`' order: `Query(default=None, pattern=sort_pattern(SORT_COLUMNS))`.
    openapi.yaml's pattern is the same string, which the spec conformance
    check compares."""
    if not sort_columns:
        raise ValueError("sort_pattern needs at least one sort column")
    names = "|".join(re.escape(name) for name in sort_columns)
    return f"^({names}):(asc|desc)$"


async def page(
    session: AsyncSession,
    stmt: SelectOfScalar[M],
    *,
    offset: int,
    limit: int,
    sort: str | None,
    sort_columns: Mapping[str, Any],
    tiebreak: Any,
    then: Sequence[Any] = (),
) -> tuple[list[M], int]:
    """One page of `stmt` and the count of all its rows: `(items, total)`,
    which the router puts in its own `Page`.

    `total` counts the statement as given, so the scope, the deleted filter
    and every filter count. `sort` is `"name:direction"`, a key of
    `sort_columns` (a column or SQL expression; `sort_pattern` refuses any
    other at the query). `then` is the order for rows the sort ties, in
    turn, before the tiebreak: `then=[func.lower(Widget.name)]`, or
    `[col(Widget.name).desc()]` for a direction (a bare term is ascending).
    `tiebreak` (`col(Widget.id)`) is a unique column, always the last
    order: without it, rows that tie (or every row, with no sort) come back
    in whatever order the database likes, and paging could show a row twice
    or skip it. It is ascending, except under a descending sort on a
    timestamp column, where it descends too: rows saved in the same clock
    tick then come newest first, as the sort asks."""
    total = (await session.exec(select(func.count()).select_from(stmt.subquery()))).one()
    if sort is not None:
        name, _, direction = sort.rpartition(":")
        if name not in sort_columns or direction not in ("asc", "desc"):
            raise ValueError(f"unknown sort {sort!r}: give the sort query pattern=sort_pattern(...)")
        column = sort_columns[name]
        stmt = stmt.order_by(column.desc() if direction == "desc" else column.asc())
        descending = direction == "desc" and isinstance(getattr(column, "type", None), DateTime)
    else:
        descending = False
    stmt = stmt.order_by(*then, tiebreak.desc() if descending else tiebreak.asc()).offset(offset).limit(limit)
    return list((await session.exec(stmt)).all()), total


__all__ = [
    "Owned",
    "Scope",
    "Shared",
    "UniqueRule",
    "check_item_refs",
    "check_refs",
    "check_unique",
    "field_error",
    "get_or_404",
    "item_field_error",
    "live_or_deleted",
    "page",
    "restore",
    "scoped",
    "soft_delete",
    "sort_pattern",
]
