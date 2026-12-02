"""Retiring an account (#472): accounts.disable_user / enable_user /
remove_user, and the sign-in, sessions, AI chats' tokens, reminders and
push that respect the disabled flag."""

import os
import sqlite3
import subprocess
import sys
from collections.abc import AsyncGenerator
from datetime import datetime, time, timedelta, timezone
from pathlib import Path

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlmodel import Field, SQLModel, col, delete, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import accounts, login_limits, push, reminders
from foundation_backend.db import get_session
from foundation_backend.models import LoginFailure, OAuthClient, OAuthGrant, Session, User
from foundation_backend.push_models import PushSubscription
from foundation_backend.reminders_models import Reminder
from foundation_backend.routers.oauth import authenticate_bearer
from foundation_backend.security import hash_password, hash_token
from foundation_backend.testing.signed_in import session_cookie
from tests.minimal_app import app

EMAIL = "retire@example.com"
PASSWORD = "correct-horse-battery"
USER_ID = 42


class Note(SQLModel, table=True):
    """An app's own table with a foreign key to users and no ON DELETE."""

    __tablename__ = "account_test_notes"

    id: int | None = Field(default=None, primary_key=True)
    owner_id: int = Field(foreign_key="users.id", index=True)
    text: str


@pytest_asyncio.fixture
async def user(session: AsyncSession) -> User:
    account = User(id=USER_ID, email=EMAIL, name="Retiring", password_hash=hash_password(PASSWORD))
    session.add(account)
    await session.commit()
    await session.refresh(account)
    return account


@pytest_asyncio.fixture
async def anon(session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
        yield session

    app.dependency_overrides[get_session] = override_get_session
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest.fixture(autouse=True)
def no_handlers() -> None:
    accounts.clear_removal_handlers()


async def _login(client: AsyncClient, password: str = PASSWORD) -> int:
    response = await client.post("/api/auth/login", json={"email": EMAIL, "password": password})
    return response.status_code


async def test_a_disabled_account_gets_the_wrong_password_answer(
    anon: AsyncClient, session: AsyncSession, user: User
) -> None:
    assert await accounts.disable_user(session, user)
    wrong = await anon.post("/api/auth/login", json={"email": EMAIL, "password": "not-the-password"})
    right = await anon.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD})
    assert right.status_code == 401
    assert right.json() == wrong.json()
    assert "session_id" not in right.cookies
    # Both attempts counted toward the account's limit, as wrong passwords.
    failures = (
        await session.exec(select(LoginFailure).where(LoginFailure.key == login_limits.account_key(EMAIL)))
    ).all()
    assert len(failures) == 2


async def test_disabling_ends_an_open_session_and_enabling_restores_sign_in(
    anon: AsyncClient, session: AsyncSession, user: User
) -> None:
    anon.cookies.update(await session_cookie(session, USER_ID))
    assert (await anon.get("/api/auth/me")).status_code == 200

    assert await accounts.disable_user(session, user)
    assert (await anon.get("/api/auth/me")).status_code == 401
    assert (await session.exec(select(Session).where(Session.user_id == USER_ID))).all() == []
    assert not await accounts.disable_user(session, user)

    assert await accounts.enable_user(session, user)
    assert not await accounts.enable_user(session, user)
    anon.cookies.clear()
    assert await _login(anon) == 200


async def test_a_session_that_outlived_the_disable_is_refused(
    anon: AsyncClient, session: AsyncSession, user: User
) -> None:
    # Disabled by hand, as an app's own SQL might: the session row is still
    # there, and get_current_user refuses it all the same.
    anon.cookies.update(await session_cookie(session, USER_ID))
    user.disabled_at = datetime.now(timezone.utc)
    session.add(user)
    await session.commit()
    assert (await anon.get("/api/auth/me")).status_code == 401


async def _grant(session: AsyncSession, access: str) -> None:
    now = datetime.now(timezone.utc)
    session.add(OAuthClient(client_id="chat", client_name="Chat", redirect_uris="[]", created_at=now))
    session.add(
        OAuthGrant(
            client_id="chat",
            user_id=USER_ID,
            access_hash=hash_token(access),
            refresh_hash=hash_token("refresh"),
            access_expires_at=now + timedelta(hours=1),
            refresh_expires_at=now + timedelta(days=1),
            created_at=now,
        )
    )
    await session.commit()


async def test_ai_chats_tokens_stop_working(session: AsyncSession, user: User) -> None:
    await _grant(session, "access")
    assert await authenticate_bearer("access", session) is not None

    # Even a grant that outlived the disable (set by hand) is refused...
    user.disabled_at = datetime.now(timezone.utc)
    session.add(user)
    await session.commit()
    assert await authenticate_bearer("access", session) is None

    # ...and disable_user deletes it.
    user.disabled_at = None
    session.add(user)
    await session.commit()
    assert await accounts.disable_user(session, user)
    assert (await session.exec(select(OAuthGrant))).all() == []


async def test_reminders_and_push_skip_a_disabled_account(
    session: AsyncSession, user: User, monkeypatch: pytest.MonkeyPatch
) -> None:
    sent: list[int] = []

    async def send_push(_: AsyncSession, user_id: int, *args: object, **kwargs: object) -> push.PushResult:
        sent.append(user_id)
        return push.PushResult(sent=1)

    created = datetime(2026, 10, 1, tzinfo=timezone.utc)
    session.add(Reminder(user_id=USER_ID, title="Theirs", time_of_day=time(7, 30), days="wed", time_zone="UTC", created_at=created))
    session.add(Reminder(user_id=1, title="Others'", time_of_day=time(7, 30), days="wed", time_zone="UTC", created_at=created))
    await session.commit()
    assert await accounts.disable_user(session, user)

    wednesday = datetime(2026, 10, 7, 7, 31, tzinfo=timezone.utc)
    real_send_push = push.send_push
    monkeypatch.setattr(push, "send_push", send_push)
    run = await reminders.run_due_reminders(session, now=wednesday)
    assert sent == [1]
    assert run.disabled == 1
    theirs = (await session.exec(select(Reminder).where(Reminder.user_id == USER_ID))).one()
    assert theirs.last_sent_on is None

    # push.send_push itself sends a disabled account nothing, before any
    # device is looked at (so no push configuration is needed here).
    monkeypatch.setattr(push, "send_push", real_send_push)
    session.add(PushSubscription(user_id=USER_ID, endpoint="https://fcm.googleapis.com/x", p256dh="", auth="", created_at=created))
    await session.commit()
    monkeypatch.setattr(push, "_send_ready", lambda: None)
    assert await push.send_push(session, USER_ID, "Hello") == push.PushResult()


async def test_remove_refuses_while_rows_reference_the_account(session: AsyncSession, user: User) -> None:
    await session_cookie(session, USER_ID)
    session.add(Note(owner_id=USER_ID, text="kept"))
    session.add(Note(owner_id=USER_ID, text="also kept"))
    await session.commit()

    with pytest.raises(accounts.StillReferenced) as refused:
        await accounts.remove_user(session, user)
    assert [str(ref) for ref in refused.value.references] == ["account_test_notes.owner_id (2 rows)"]
    # Nothing changed: the account, its session and its rows are all there.
    assert await session.get(User, USER_ID) is not None
    assert len((await session.exec(select(Session).where(Session.user_id == USER_ID))).all()) == 1
    assert len((await session.exec(select(Note))).all()) == 2


async def test_remove_succeeds_once_a_handler_clears_the_rows(session: AsyncSession, user: User) -> None:
    await session_cookie(session, USER_ID)
    session.add(Note(owner_id=USER_ID, text="goes"))
    session.add(Note(owner_id=1, text="someone else's"))
    created = datetime(2026, 10, 1, tzinfo=timezone.utc)
    session.add(PushSubscription(user_id=USER_ID, endpoint="https://fcm.googleapis.com/x", p256dh="", auth="", created_at=created))
    await session.commit()

    @accounts.register_user_removal
    async def remove_notes(db: AsyncSession, removed: User) -> None:
        await db.exec(delete(Note).where(col(Note.owner_id) == removed.id))

    await accounts.remove_user(session, user)
    assert await session.get(User, USER_ID) is None
    assert (await session.exec(select(Session).where(Session.user_id == USER_ID))).all() == []
    assert (await session.exec(select(PushSubscription))).all() == []
    assert [note.text for note in (await session.exec(select(Note))).all()] == ["someone else's"]


async def test_find_user_matches_as_sign_in_does(session: AsyncSession, user: User) -> None:
    found = await accounts.find_user(session, "  Retire@Example.COM ")
    assert found is not None and found.id == USER_ID
    assert await accounts.find_user(session, "nobody@example.com") is None


def _run_script(name: str, *args: str, database: Path, cwd: Path) -> subprocess.CompletedProcess[str]:
    env = {**os.environ, "DATABASE_URL": f"sqlite+aiosqlite:///{database.as_posix()}"}
    return subprocess.run(
        [sys.executable, "-m", f"foundation_backend.scripts.{name}", *args],
        capture_output=True,
        text=True,
        env=env,
        cwd=cwd,
    )


def test_the_scripts_from_the_command_line(tmp_path: Path) -> None:
    database = tmp_path / "accounts.db"
    connection = sqlite3.connect(database)
    connection.executescript(
        """
        CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, password_hash TEXT,
            totp_secret TEXT, totp_last_step INTEGER, disabled_at TIMESTAMP);
        CREATE TABLE sessions (id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id),
            token_hash TEXT, expires_at TIMESTAMP);
        CREATE TABLE notes (id INTEGER PRIMARY KEY, owner_id INTEGER REFERENCES users(id));
        INSERT INTO users (id, email, name, password_hash) VALUES (1, 'retire@example.com', 'R', 'x');
        INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (1, 'h', '2099-01-01');
        INSERT INTO notes (owner_id) VALUES (1);
        """
    )
    connection.commit()

    def disabled_at() -> object:
        return connection.execute("SELECT disabled_at FROM users WHERE id = 1").fetchone()[0]

    missing = _run_script("disable_user", "nobody@example.com", database=database, cwd=tmp_path)
    assert missing.returncode == 1 and "No user" in missing.stderr

    done = _run_script("disable_user", "Retire@example.com", database=database, cwd=tmp_path)
    assert done.returncode == 0, done.stderr
    assert "Disabled retire@example.com" in done.stdout or "Disabled Retire@example.com" in done.stdout
    assert disabled_at() is not None
    assert connection.execute("SELECT count(*) FROM sessions").fetchone()[0] == 0

    again = _run_script("enable_user", "retire@example.com", database=database, cwd=tmp_path)
    assert again.returncode == 0, again.stderr
    assert disabled_at() is None
    assert _run_script("enable_user", "nobody@example.com", database=database, cwd=tmp_path).returncode == 1

    # No app.main in tmp_path: no handlers, so the note blocks the removal.
    refused = _run_script("remove_user", "retire@example.com", database=database, cwd=tmp_path)
    assert refused.returncode == 1
    assert "notes.owner_id (1 row)" in refused.stderr
    assert connection.execute("SELECT count(*) FROM users").fetchone()[0] == 1

    # A module of the app's own that registers a handler, named with --import.
    (tmp_path / "removal_handlers.py").write_text(
        "from sqlalchemy import text\n"
        "from foundation_backend.accounts import register_user_removal\n"
        "async def drop_notes(session, user):\n"
        "    await session.exec(text('DELETE FROM notes WHERE owner_id = :id').bindparams(id=user.id))\n"
        "register_user_removal(drop_notes)\n"
    )
    removed = _run_script("remove_user", "retire@example.com", "--import", "removal_handlers", database=database, cwd=tmp_path)
    assert removed.returncode == 0, removed.stderr
    assert "1 removal handler" in removed.stdout
    assert connection.execute("SELECT count(*) FROM users").fetchone()[0] == 0
    connection.close()
