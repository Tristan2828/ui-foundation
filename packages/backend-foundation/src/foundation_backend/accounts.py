"""Retiring an account (#472): disabling it, enabling it again, and
removing it with what references it.

**Disabling is the default.** `disable_user` stamps `users.disabled_at`
and ends everything that lets the account in: its sessions, a sign-in
waiting for its TOTP code, and AI chats' codes and connections (OAuth).
From then on:

- `POST /auth/login` answers the same 401 as a wrong password, after the
  same hash, and counts toward the sign-in limits;
- `get_current_user` refuses a session or a read key of the account, and an MCP access
  token, a refresh token or a code of its are refused too;
- the reminders job passes over its reminders, and `push.send_push` sends
  it nothing (its devices are kept).

Its rows stay where they are, so an app that shows people on shared rows
reads `disabled_at` and shows the account as it chooses. `enable_user`
clears the stamp; the person signs in again.

**Removing deletes the row**, for when the person's rows should go too.
The package deletes its own per-account rows (sessions, pending sign-ins,
recovery codes, OAuth codes and connections, push devices, read keys; the package's
`reminders` go by their `ON DELETE CASCADE`); the app decides about its
own. It registers a handler that
reassigns, anonymises or deletes them, run in the same transaction just
before the account is deleted:

    from foundation_backend.accounts import register_user_removal

    async def remove_widgets(session: AsyncSession, user: User) -> None:
        await session.exec(delete(Widget).where(col(Widget.owner_id) == user.id))

    register_user_removal(remove_widgets)

Then, while any row in any table still references the account through a
foreign key, `remove_user` refuses, rolls everything back, and names the
tables and how many rows (`StillReferenced`). A foreign key with
`ON DELETE CASCADE` or `SET NULL` takes care of itself and isn't counted.
`audit_log` isn't a foreign key on purpose: the log outlives the
account.

The scripts `python -m foundation_backend.scripts.disable_user`,
`enable_user` and `remove_user` are these, from the command line.
"""

from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy import Connection, column, func, inspect, table
from sqlalchemy import delete as sa_delete
from sqlalchemy import select as sa_select
from sqlalchemy.sql.elements import ColumnClause
from sqlalchemy.engine.interfaces import ReflectedForeignKeyConstraint
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend.models import User

#: What an app registers: called with the session and the account, inside
#: `remove_user`'s transaction, before the account is deleted. It changes
#: rows and doesn't commit.
RemovalHandler = Callable[[AsyncSession, User], Awaitable[None]]

_removal_handlers: list[RemovalHandler] = []

# The package's own per-account tables `remove_user` empties of the
# account, by table name, so ones an app doesn't have are skipped.
_PACKAGE_ROWS: tuple[str, ...] = (
    "sessions",
    "pending_logins",
    "recovery_codes",
    "oauth_codes",
    "oauth_grants",
    "push_subscriptions",
    "read_keys",
)


def register_user_removal(handler: RemovalHandler) -> RemovalHandler:
    """Runs `handler` on every `remove_user`, in registration order. Returns
    it, so it can be a decorator. Registering one twice runs it once."""
    if handler not in _removal_handlers:
        _removal_handlers.append(handler)
    return handler


def removal_handlers() -> tuple[RemovalHandler, ...]:
    return tuple(_removal_handlers)


def clear_removal_handlers() -> None:
    """For tests."""
    _removal_handlers.clear()


async def find_user(session: AsyncSession, email: str) -> User | None:
    """The account with this email, as sign-in matches it (lower case)."""
    result = await session.exec(select(User).where(User.email == email.strip().lower()))
    return result.first()


# What lets an account in, ended by `disable_user`.
_ACCESS_ROWS: tuple[str, ...] = ("sessions", "pending_logins", "oauth_codes", "oauth_grants")


async def _delete_rows_of(session: AsyncSession, user_id: int, names: tuple[str, ...]) -> None:
    """Deletes the account's rows (by `user_id`) from each named table the
    database has: an app without AI chats may have no `oauth_*` tables."""
    connection = await session.connection()
    tables = set(await connection.run_sync(lambda sync: inspect(sync).get_table_names()))
    for name in names:
        if name in tables:
            user_column: ColumnClause[int] = column("user_id")
            await connection.execute(sa_delete(table(name, user_column)).where(user_column == user_id))


async def disable_user(session: AsyncSession, user: User) -> bool:
    """Disables the account and ends its sessions and AI chats'
    connections, then commits. False (and nothing changed) when it was
    already disabled."""
    await session.refresh(user)
    assert user.id is not None
    if user.disabled_at is not None:
        return False
    user.disabled_at = datetime.now(timezone.utc)
    session.add(user)
    await _delete_rows_of(session, user.id, _ACCESS_ROWS)
    await session.commit()
    return True


async def enable_user(session: AsyncSession, user: User) -> bool:
    """Lets the account sign in again, then commits. False when it wasn't
    disabled."""
    await session.refresh(user)
    if user.disabled_at is None:
        return False
    user.disabled_at = None
    session.add(user)
    await session.commit()
    return True


@dataclass(frozen=True)
class Reference:
    """Rows of one table that still reference the account."""

    table: str
    column: str
    rows: int

    def __str__(self) -> str:
        return f"{self.table}.{self.column} ({self.rows} row{'s' if self.rows != 1 else ''})"


class StillReferenced(Exception):
    """`remove_user` refused: rows still reference the account."""

    def __init__(self, references: list[Reference]) -> None:
        self.references = references
        super().__init__("Still referenced by " + ", ".join(str(ref) for ref in references))


def _user_foreign_keys(connection: Connection) -> list[tuple[str, str]]:
    """Every (table, column) in the live database with a foreign key to
    users.id that would block a delete (no ON DELETE CASCADE / SET NULL)."""
    inspector = inspect(connection)
    found: list[tuple[str, str]] = []
    for table in inspector.get_table_names():
        keys: list[ReflectedForeignKeyConstraint] = inspector.get_foreign_keys(table)
        for key in keys:
            if key["referred_table"] != User.__tablename__ or key["referred_columns"] != ["id"]:
                continue
            ondelete = str((key.get("options") or {}).get("ondelete") or "").upper()
            if ondelete in ("CASCADE", "SET NULL", "SET DEFAULT"):
                continue
            found.extend((table, column) for column in key["constrained_columns"])
    return found


async def references_to(session: AsyncSession, user_id: int) -> list[Reference]:
    """The rows that still reference the account, table by table."""
    connection = await session.connection()
    keys = await connection.run_sync(_user_foreign_keys)
    references: list[Reference] = []
    for name, column_name in keys:
        statement = sa_select(func.count()).select_from(table(name)).where(column(column_name) == user_id)
        rows = (await connection.execute(statement)).scalar_one()
        if rows:
            references.append(Reference(name, column_name, int(rows)))
    return references


async def remove_user(session: AsyncSession, user: User) -> None:
    """Deletes the account: the package's own rows of it, then each
    registered handler, then the account itself, in one transaction. If
    anything still references it, rolls all of it back and raises
    `StillReferenced`."""
    await session.refresh(user)
    assert user.id is not None
    user_id = user.id
    try:
        await _delete_rows_of(session, user_id, _PACKAGE_ROWS)
        for handler in _removal_handlers:
            await handler(session, user)
        await session.flush()
        references = await references_to(session, user_id)
        if references:
            raise StillReferenced(references)
        await session.delete(user)
        await session.commit()
    except BaseException:
        await session.rollback()
        raise
