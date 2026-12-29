"""Read keys (foundation_backend.read_keys): another app's server reading
this one's API as a user with `Authorization: Bearer rk_…`. Each rule has
its test: off by default, a good key reads, a wrong or revoked key is a
401, any write is a 403, the sign-in routes, AI chats' and their OAuth
never take one, bad keys count in the sign-in limits, only the hash is
stored, last_used_at is written at most once a minute, and a key made
with `--only` reads those paths by whole segments and nothing else, however
the path is written."""

import os
import sqlite3
import subprocess
import sys
from collections.abc import AsyncGenerator, Callable
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
import pytest_asyncio
from fastapi import APIRouter, Depends, FastAPI
from httpx import ASGITransport, AsyncClient
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import accounts, config, read_keys
from foundation_backend.db import get_session
from foundation_backend.errors import register_error_handlers
from foundation_backend.models import LoginFailure, User
from foundation_backend.read_keys_models import ReadKey
from foundation_backend.routers import auth
from foundation_backend.routers.auth import get_current_user
from foundation_backend.security import hash_token
from foundation_backend.testing.signed_in import session_cookie

USER_ID = 7
OTHER_ID = 8
LABEL = "Reading app"

# An app's own routes, every method, behind get_current_user; and probes
# on the paths a key may never open, behind it too.
records = APIRouter()


@records.api_route("/records", methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"])
async def any_method(user: User = Depends(get_current_user)) -> dict[str, int | None]:
    return {"userId": user.id}


probes = APIRouter()
for _path in ("/api/auth/probe", "/auth/probe", "/mcp", "/mcp/probe", "/oauth/probe", "/api/oauth/probe", "/.well-known/probe", "/API/Auth/probe"):

    @probes.get(_path)
    async def _probe(user: User = Depends(get_current_user)) -> dict[str, int | None]:
        return {"userId": user.id}


app = FastAPI()
register_error_handlers(app)
app.include_router(auth.router, prefix="/api")
app.include_router(records, prefix="/api")
app.include_router(probes)


# Every other path answers, whatever its method, so a 403 is the key's own
# limit and never a missing route: `//api/media/shows` reaches here too.
@app.api_route("/{rest:path}", methods=["GET", "HEAD", "POST", "DELETE"])
async def everything_else(rest: str, user: User = Depends(get_current_user)) -> dict[str, int | str | None]:
    return {"userId": user.id, "rest": rest}

ClientFor = Callable[..., AsyncClient]


@pytest.fixture(autouse=True)
def enabled(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(config, "READ_KEYS_ENABLED", True)


@pytest_asyncio.fixture
async def key(session: AsyncSession) -> str:
    """A key for user 7, made as the script makes it."""
    session.add(User(id=USER_ID, email="reader@example.com", name="Reader", password_hash="unused"))
    session.add(User(id=OTHER_ID, email="other@example.com", name="Other", password_hash="unused"))
    await session.commit()
    user = await session.get(User, USER_ID)
    assert user is not None
    return await read_keys.create_read_key(session, user, LABEL)


@pytest_asyncio.fixture
async def client_for(session: AsyncSession) -> AsyncGenerator[ClientFor, None]:
    """A client from an IP, with a Bearer key or none."""

    async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
        yield session

    app.dependency_overrides[get_session] = override_get_session
    clients: list[AsyncClient] = []

    def make(bearer: str | None = None, ip: str = "10.9.0.1", cookies: dict[str, str] | None = None) -> AsyncClient:
        headers = {"Authorization": f"Bearer {bearer}"} if bearer is not None else {}
        client = AsyncClient(
            transport=ASGITransport(app=app, client=(ip, 50000)), base_url="http://test", headers=headers, cookies=cookies
        )
        clients.append(client)
        return client

    yield make
    for client in clients:
        await client.aclose()
    app.dependency_overrides.clear()


async def _row(session: AsyncSession) -> ReadKey:
    session.expire_all()
    row = (await session.exec(select(ReadKey).where(ReadKey.label == LABEL))).one()
    return row


# --- Making a key ---------------------------------------------------------


async def test_a_key_is_rk_and_32_random_bytes_and_only_its_hash_is_stored(key: str, session: AsyncSession) -> None:
    assert key.startswith("rk_") and len(key) == 3 + 43
    row = await _row(session)
    assert row.key_hash == hash_token(key)
    assert row.user_id == USER_ID and row.last_used_at is None and row.revoked_at is None
    assert key not in (row.label, row.key_hash)


async def test_a_label_is_used_once_even_after_revoking(key: str, session: AsyncSession) -> None:
    other = await session.get(User, OTHER_ID)
    assert other is not None
    with pytest.raises(read_keys.LabelInUse):
        await read_keys.create_read_key(session, other, LABEL)
    assert await read_keys.revoke_read_key(session, LABEL)
    with pytest.raises(read_keys.LabelInUse):
        await read_keys.create_read_key(session, other, LABEL)
    with pytest.raises(ValueError):
        await read_keys.create_read_key(session, other, "  ")


# --- Reading with one -----------------------------------------------------


async def test_a_good_key_reads_as_its_user(key: str, client_for: ClientFor) -> None:
    response = await client_for(key).get("/api/records")
    assert response.status_code == 200
    assert response.json() == {"userId": USER_ID}


async def test_head_reads_too(key: str, client_for: ClientFor) -> None:
    assert (await client_for(key).head("/api/records")).status_code == 200


async def test_off_by_default_a_good_key_is_ignored(
    key: str, client_for: ClientFor, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(config, "READ_KEYS_ENABLED", False)
    assert (await client_for(key).get("/api/records")).status_code == 401


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"])
async def test_a_good_key_never_writes(key: str, client_for: ClientFor, method: str) -> None:
    response = await client_for(key).request(method, "/api/records")
    assert response.status_code == 403
    assert read_keys.READ_ONLY in response.text


async def test_a_wrong_key_is_a_401(key: str, client_for: ClientFor) -> None:
    for wrong in (key[:-1] + ("A" if key[-1] != "A" else "B"), "rk_nothing", "not-even-a-read-key"):
        assert (await client_for(wrong).get("/api/records")).status_code == 401


async def test_a_wrong_key_on_a_write_is_a_401_not_a_403(key: str, client_for: ClientFor) -> None:
    assert (await client_for("rk_wrong").post("/api/records")).status_code == 401


async def test_a_revoked_key_is_a_401(key: str, client_for: ClientFor, session: AsyncSession) -> None:
    assert (await client_for(key).get("/api/records")).status_code == 200
    assert await read_keys.revoke_read_key(session, LABEL)
    assert (await client_for(key).get("/api/records")).status_code == 401
    assert not await read_keys.revoke_read_key(session, LABEL)


async def test_a_disabled_accounts_key_is_a_401(key: str, client_for: ClientFor, session: AsyncSession) -> None:
    user = await session.get(User, USER_ID)
    assert user is not None
    await accounts.disable_user(session, user)
    assert (await client_for(key).get("/api/records")).status_code == 401


@pytest.mark.parametrize(
    "path",
    ["/api/auth/me", "/api/auth/probe", "/auth/probe", "/mcp", "/mcp/probe", "/oauth/probe", "/api/oauth/probe", "/.well-known/probe", "/API/Auth/probe"],
)
async def test_sign_in_ai_chats_and_oauth_never_take_a_key(key: str, client_for: ClientFor, path: str) -> None:
    response = await client_for(key).get(path)
    assert response.status_code == 401


def test_the_refused_paths() -> None:
    for path in ("/api/auth/me", "/auth/login", "/mcp", "/api/mcp", "/oauth/token", "/.well-known/oauth-authorization-server", "//api//auth/me"):
        assert read_keys.path_refuses_keys(path), path
    for path in ("/api/records", "/api/authors", "/api/notes/auth", "/", "/api"):
        assert not read_keys.path_refuses_keys(path), path


async def test_a_session_cookie_wins_over_a_key(key: str, client_for: ClientFor, session: AsyncSession) -> None:
    cookies = await session_cookie(session, OTHER_ID)
    client = client_for(key, cookies=cookies)
    response = await client.get("/api/records")
    assert response.json() == {"userId": OTHER_ID}
    # And a signed-in person still writes: the key's rule is the key's.
    assert (await client.post("/api/records")).status_code == 200


# --- A key limited to paths -----------------------------------------------

SHOWS = "/api/media/shows"
LIMITED = "Shows app"


@pytest_asyncio.fixture
async def limited(key: str, session: AsyncSession) -> str:
    """A key for user 7 that reads /api/media/shows and /api/media/films only."""
    user = await session.get(User, USER_ID)
    assert user is not None
    return await read_keys.create_read_key(session, user, LIMITED, [SHOWS, "/api/media/films/"])


async def test_a_limited_key_stores_its_paths(limited: str, session: AsyncSession) -> None:
    session.expire_all()
    row = (await session.exec(select(ReadKey).where(ReadKey.label == LIMITED))).one()
    assert read_keys.only_paths_of(row) == [SHOWS, "/api/media/films"]
    assert read_keys.only_paths_of(await _row(session)) is None


@pytest.mark.parametrize("path", [SHOWS, SHOWS + "/", SHOWS + "/3", SHOWS + "/3/episodes", "/api/media/films",
     # An encoded letter, or a slash the server decodes into one inside.
     "/api/media/show%73", "/api/media/shows%2F3"])
async def test_a_limited_key_reads_its_paths_and_those_under_them(limited: str, client_for: ClientFor, path: str) -> None:
    response = await client_for(limited).get(path)
    assert response.status_code == 200, path
    assert response.json()["userId"] == USER_ID


@pytest.mark.parametrize(
    "path",
    [
        "/api/records",
        "/api/media/shows-private",
        "/api/media/showsx/3",
        "/api/media/Shows",
        "/api/media",
        "/api/media/",
        # A double slash, before, inside and after the prefix.
        "//api/media/shows",
        "/api//media/shows",
        "/api/media//shows",
        "/api/media/shows//3",
        # `..` and `.`, encoded so the client sends them as written.
        "/api/media/shows/%2E%2E/shows-private",
        "/api/media/shows/%2e%2e/%2e%2e/records",
        "/api/media/shows/%2E/3",
        # An encoded slash or a twice-encoded letter.
        "/api/media/shows%2F..%2Fshows-private",
        "/api/media/shows/%252e%252e/shows-private",
        "/api/media/shows/%5C..%5Cshows-private",
    ],
)
async def test_a_limited_key_is_a_403_anywhere_else(limited: str, client_for: ClientFor, path: str) -> None:
    response = await client_for(limited).get(path)
    assert response.status_code == 403, path
    assert read_keys.NOT_THIS_PATH in response.text


async def test_a_limited_key_still_never_writes_or_signs_in(limited: str, client_for: ClientFor) -> None:
    assert (await client_for(limited).post(SHOWS)).status_code == 403
    assert read_keys.READ_ONLY in (await client_for(limited).delete(SHOWS + "/3")).text
    assert (await client_for(limited).get("/api/auth/me")).status_code == 401


async def test_a_wrong_key_on_a_limited_path_is_a_401_not_a_403(limited: str, client_for: ClientFor) -> None:
    assert (await client_for("rk_wrong").get("/api/records")).status_code == 401


async def test_a_key_with_no_list_reads_every_path(key: str, client_for: ClientFor) -> None:
    for path in (SHOWS, "/api/media/shows-private", "/api/records"):
        assert (await client_for(key).get(path)).status_code == 200, path


async def test_a_refused_path_doesnt_count_as_a_use(limited: str, client_for: ClientFor, session: AsyncSession) -> None:
    assert (await client_for(limited).get("/api/records")).status_code == 403
    session.expire_all()
    row = (await session.exec(select(ReadKey).where(ReadKey.label == LIMITED))).one()
    assert row.last_used_at is None


def test_whole_segments_and_paths_written_another_way() -> None:
    only = [SHOWS]
    assert read_keys.path_is_within(SHOWS, only)
    assert read_keys.path_is_within(SHOWS + "/", only)
    assert read_keys.path_is_within(SHOWS + "/3", only)
    for path in (
        "/api/media/shows-private",
        "/api/media",
        "/api/media/shows/../shows-private",
        "/api/media/shows/./3",
        "/api/media/shows/..",
        "//api/media/shows",
        "/api//media/shows",
        "/api/media/shows//",
        "/api/media/shows/%2e%2e",
        "/api/media/shows\\..\\x",
        "api/media/shows",
        "",
    ):
        assert not read_keys.path_is_within(path, only), path


async def test_a_limited_keys_paths_are_checked_when_it_is_made(key: str, session: AsyncSession) -> None:
    user = await session.get(User, USER_ID)
    assert user is not None
    for bad in ([], ["api/media"], ["/"], ["/api/../auth"], ["/api//media"], ["/api/%2e%2e"], ["  "]):
        with pytest.raises(ValueError):
            await read_keys.create_read_key(session, user, "Bad paths", bad)
    assert not (await session.exec(select(ReadKey).where(ReadKey.label == "Bad paths"))).all()


# --- The sign-in limits ---------------------------------------------------


async def test_wrong_keys_count_against_the_ip_and_lock_it_out(
    key: str, client_for: ClientFor, session: AsyncSession
) -> None:
    ip = "10.9.1.1"
    for _ in range(config.LOGIN_MAX_FAILURES_PER_IP):
        assert (await client_for("rk_guess", ip=ip).get("/api/records")).status_code == 401
    failures = (await session.exec(select(LoginFailure).where(LoginFailure.key == ip))).all()
    assert len(failures) == config.LOGIN_MAX_FAILURES_PER_IP and all(f.kind == "ip" for f in failures)
    # No account is named, so none is counted.
    assert not (await session.exec(select(LoginFailure).where(LoginFailure.kind == "account"))).all()

    # Over the limit: a guess, the good key, and a password from that IP.
    limited = await client_for("rk_guess", ip=ip).get("/api/records")
    assert limited.status_code == 429 and "retry-after" in limited.headers
    assert (await client_for(key, ip=ip).get("/api/records")).status_code == 429
    login = await client_for(ip=ip).post("/api/auth/login", json={"email": "reader@example.com", "password": "wrong-password-1"})
    assert login.status_code == 429
    # Another IP is untouched.
    assert (await client_for(key, ip="10.9.1.2").get("/api/records")).status_code == 200


async def test_wrong_passwords_lock_out_keys_from_that_ip_too(
    key: str, client_for: ClientFor, monkeypatch: pytest.MonkeyPatch
) -> None:
    ip = "10.9.2.1"
    monkeypatch.setattr("foundation_backend.routers.auth.verify_password", lambda password, stored: False)
    for _ in range(config.LOGIN_MAX_FAILURES_PER_IP):
        login = await client_for(ip=ip).post("/api/auth/login", json={"email": "reader@example.com", "password": "wrong-password-1"})
        assert login.status_code == 401
    assert (await client_for(key, ip=ip).get("/api/records")).status_code == 429


async def test_a_good_key_doesnt_clear_the_count(key: str, client_for: ClientFor) -> None:
    ip = "10.9.3.1"
    for _ in range(config.LOGIN_MAX_FAILURES_PER_IP - 1):
        await client_for("rk_guess", ip=ip).get("/api/records")
    assert (await client_for(key, ip=ip).get("/api/records")).status_code == 200
    assert (await client_for("rk_guess", ip=ip).get("/api/records")).status_code == 401
    assert (await client_for("rk_guess", ip=ip).get("/api/records")).status_code == 429


# --- last_used_at ---------------------------------------------------------


async def test_last_used_at_is_written_at_most_once_a_minute(
    key: str, client_for: ClientFor, session: AsyncSession
) -> None:
    before = datetime.now(timezone.utc)
    assert (await client_for(key).get("/api/records")).status_code == 200
    first = (await _row(session)).last_used_at
    assert first is not None and first.replace(tzinfo=timezone.utc) >= before - timedelta(seconds=1)

    assert (await client_for(key).get("/api/records")).status_code == 200
    assert (await _row(session)).last_used_at == first

    row = await _row(session)
    row.last_used_at = datetime.now(timezone.utc) - timedelta(minutes=2)
    session.add(row)
    await session.commit()
    assert (await client_for(key).get("/api/records")).status_code == 200
    later = (await _row(session)).last_used_at
    assert later is not None and later.replace(tzinfo=timezone.utc) >= before


async def test_a_refused_write_doesnt_count_as_a_use(key: str, client_for: ClientFor, session: AsyncSession) -> None:
    assert (await client_for(key).delete("/api/records")).status_code == 403
    assert (await _row(session)).last_used_at is None


# --- Removing the account -------------------------------------------------


async def test_removing_the_account_removes_its_keys(key: str, session: AsyncSession) -> None:
    user = await session.get(User, USER_ID)
    assert user is not None
    await accounts.remove_user(session, user)
    assert not (await session.exec(select(ReadKey))).all()


# --- The scripts ----------------------------------------------------------


def _run_script(name: str, *args: str, database: Path, cwd: Path) -> subprocess.CompletedProcess[str]:
    env = {**os.environ, "DATABASE_URL": f"sqlite+aiosqlite:///{database.as_posix()}", "READ_KEYS_ENABLED": "true"}
    return subprocess.run(
        [sys.executable, "-m", f"foundation_backend.scripts.{name}", *args], capture_output=True, text=True, env=env, cwd=cwd
    )


def test_the_scripts_from_the_command_line(tmp_path: Path) -> None:
    database = tmp_path / "keys.db"
    connection = sqlite3.connect(database)
    connection.executescript(
        """
        CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, password_hash TEXT,
            totp_secret TEXT, totp_last_step INTEGER, disabled_at TIMESTAMP);
        CREATE TABLE read_keys (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
            label VARCHAR(100) NOT NULL UNIQUE, key_hash VARCHAR(64) NOT NULL UNIQUE,
            created_at TIMESTAMP NOT NULL, last_used_at TIMESTAMP, revoked_at TIMESTAMP, only_paths TEXT, scopes TEXT);
        INSERT INTO users (id, email, name, password_hash) VALUES (1, 'reader@example.com', 'R', 'x');
        INSERT INTO users (id, email, name, password_hash, disabled_at) VALUES (2, 'gone@example.com', 'G', 'x', '2026-01-01');
        """
    )
    connection.commit()

    made = _run_script("create_read_key", "Reader@example.com", LABEL, database=database, cwd=tmp_path)
    assert made.returncode == 0, made.stderr
    printed = [line for line in made.stdout.splitlines() if line.startswith("rk_")]
    assert len(printed) == 1
    stored = connection.execute("SELECT user_id, key_hash, revoked_at, only_paths FROM read_keys").fetchall()
    assert stored == [(1, hash_token(printed[0]), None, None)]
    assert printed[0] not in database.read_bytes().decode("latin-1")

    taken = _run_script("create_read_key", "reader@example.com", LABEL, database=database, cwd=tmp_path)
    assert taken.returncode == 1 and "exists already" in taken.stderr
    for email in ("nobody@example.com", "gone@example.com"):
        refused = _run_script("create_read_key", email, "Another", database=database, cwd=tmp_path)
        assert refused.returncode == 1 and "No account in use" in refused.stderr
    assert connection.execute("SELECT count(*) FROM read_keys").fetchone()[0] == 1

    only = _run_script(
        "create_read_key", "reader@example.com", LIMITED, "--only", "/api/media/shows", "--only", "/api/media/films/",
        database=database, cwd=tmp_path,
    )
    assert only.returncode == 0, only.stderr
    paths = connection.execute("SELECT only_paths FROM read_keys WHERE label = ?", (LIMITED,)).fetchone()[0]
    assert paths == '["/api/media/shows", "/api/media/films"]'
    bad = _run_script("create_read_key", "reader@example.com", "Bad", "--only", "/api/../auth", database=database, cwd=tmp_path)
    assert bad.returncode == 1 and "isn't a path" in bad.stderr
    assert connection.execute("SELECT count(*) FROM read_keys").fetchone()[0] == 2

    revoked = _run_script("revoke_read_key", LABEL, database=database, cwd=tmp_path)
    assert revoked.returncode == 0, revoked.stderr
    assert connection.execute("SELECT revoked_at FROM read_keys").fetchone()[0] is not None
    again = _run_script("revoke_read_key", LABEL, database=database, cwd=tmp_path)
    assert again.returncode == 1 and "No read key in use" in again.stderr
    assert _run_script("create_read_key", "reader@example.com", database=database, cwd=tmp_path).returncode == 2
    connection.close()
