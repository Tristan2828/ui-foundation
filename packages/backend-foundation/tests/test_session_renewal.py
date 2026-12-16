"""A sign-in renews while it is used: get_current_user moves a session's
expiry to SESSION_TTL_DAYS from now, at most once a day, and the cookie's
max-age with it. One left unused expires on schedule."""

from collections.abc import AsyncGenerator
from datetime import datetime, timedelta, timezone
from typing import Any

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlmodel import col, select, update
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend.config import SESSION_TTL_DAYS
from foundation_backend.db import get_session
from foundation_backend.models import Session as UserSession
from foundation_backend.models import User
from foundation_backend.routers import auth as auth_router
from foundation_backend.routers.auth import COOKIE_NAME, _aware
from foundation_backend.security import generate_session_token, hash_token
from tests.minimal_app import app

USER_ID = 77
LIFETIME = timedelta(days=SESSION_TTL_DAYS)


@pytest_asyncio.fixture
async def renew_client(session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    session.add(User(id=USER_ID, email="renew@example.com", name="Renew", password_hash="unused"))
    await session.commit()

    async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
        yield session

    app.dependency_overrides[get_session] = override_get_session
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


async def _sign_in(session: AsyncSession, client: AsyncClient, expires_in: timedelta) -> str:
    """A session row expiring `expires_in` from now, and its cookie on `client`."""
    token = generate_session_token()
    session.add(
        UserSession(user_id=USER_ID, token_hash=hash_token(token), expires_at=datetime.now(timezone.utc) + expires_in)
    )
    await session.commit()
    client.cookies.set(COOKIE_NAME, token)
    return token


async def _expires_at(session: AsyncSession, token: str) -> datetime | None:
    session.expire_all()
    row = (await session.exec(select(UserSession).where(UserSession.token_hash == hash_token(token)))).first()
    if row is None:
        return None
    # SQLite drops tzinfo on the way back (see auth._is_expired).
    return row.expires_at.replace(tzinfo=timezone.utc) if row.expires_at.tzinfo is None else row.expires_at


def _session_cookie_header(response: Any) -> str | None:
    for header in response.headers.get_list("set-cookie"):
        if header.startswith(f"{COOKIE_NAME}="):
            return str(header)
    return None


def _session_writes(session: AsyncSession) -> list[str]:
    """Every UPDATE of the sessions table the engine runs from here on."""
    writes: list[str] = []
    engine = session.get_bind()

    @event.listens_for(engine, "before_cursor_execute")
    def _count(_conn: Any, _cursor: Any, statement: str, *_args: Any) -> None:
        if statement.lstrip().upper().startswith("UPDATE SESSIONS"):
            writes.append(statement)

    return writes


async def test_a_session_in_use_is_renewed_to_a_full_lifetime(renew_client: AsyncClient, session: AsyncSession) -> None:
    token = await _sign_in(session, renew_client, timedelta(days=2))

    response = await renew_client.get("/api/auth/me")

    assert response.status_code == 200
    # The route still reads the user after the renewal's commit.
    assert response.json()["email"] == "renew@example.com"
    expires_at = await _expires_at(session, token)
    assert expires_at is not None
    assert abs(expires_at - (datetime.now(timezone.utc) + LIFETIME)) < timedelta(minutes=1)


async def test_the_cookies_max_age_moves_with_the_renewal(renew_client: AsyncClient, session: AsyncSession) -> None:
    token = await _sign_in(session, renew_client, timedelta(days=2))

    response = await renew_client.get("/api/auth/me")

    header = _session_cookie_header(response)
    assert header is not None
    # The same token, good for a full lifetime from now.
    assert header.startswith(f"{COOKIE_NAME}={token};")
    assert f"Max-Age={SESSION_TTL_DAYS * 24 * 60 * 60}" in header
    assert "HttpOnly" in header and "SameSite=lax" in header


async def test_a_session_is_not_renewed_twice_in_a_day(renew_client: AsyncClient, session: AsyncSession) -> None:
    token = await _sign_in(session, renew_client, timedelta(days=2))
    writes = _session_writes(session)

    first = await renew_client.get("/api/auth/me")
    renewed_to = await _expires_at(session, token)
    second = await renew_client.get("/api/auth/me")
    third = await renew_client.get("/api/auth/me")

    assert [first.status_code, second.status_code, third.status_code] == [200, 200, 200]
    assert len(writes) == 1
    assert await _expires_at(session, token) == renewed_to
    assert _session_cookie_header(second) is None and _session_cookie_header(third) is None


async def test_a_session_renewed_within_the_day_is_left_alone(renew_client: AsyncClient, session: AsyncSession) -> None:
    token = await _sign_in(session, renew_client, LIFETIME - timedelta(hours=23))
    before = await _expires_at(session, token)
    writes = _session_writes(session)

    response = await renew_client.get("/api/auth/me")

    assert response.status_code == 200
    assert writes == []
    assert await _expires_at(session, token) == before
    assert _session_cookie_header(response) is None


async def test_a_session_left_unused_expires_on_schedule(renew_client: AsyncClient, session: AsyncSession) -> None:
    token = await _sign_in(session, renew_client, -timedelta(seconds=1))

    response = await renew_client.get("/api/auth/me")

    assert response.status_code == 401
    assert _session_cookie_header(response) is None
    assert await _expires_at(session, token) is None


async def test_a_disabled_accounts_session_is_not_renewed(renew_client: AsyncClient, session: AsyncSession) -> None:
    token = await _sign_in(session, renew_client, timedelta(days=2))
    before = await _expires_at(session, token)
    user = await session.get(User, USER_ID)
    assert user is not None
    user.disabled_at = datetime.now(timezone.utc)
    session.add(user)
    await session.commit()

    response = await renew_client.get("/api/auth/me")

    assert response.status_code == 401
    assert _session_cookie_header(response) is None
    assert await _expires_at(session, token) == before


@pytest.mark.parametrize(("expires_in", "renewed"), [(timedelta(hours=11), True), (timedelta(hours=13), False)])
async def test_a_lifetime_under_two_days_renews_after_half_of_it(
    renew_client: AsyncClient,
    session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
    expires_in: timedelta,
    renewed: bool,
) -> None:
    monkeypatch.setattr(auth_router, "SESSION_TTL_DAYS", 1)
    await _sign_in(session, renew_client, expires_in)

    response = await renew_client.get("/api/auth/me")

    assert response.status_code == 200
    header = _session_cookie_header(response)
    assert (header is not None) == renewed
    if header is not None:
        assert f"Max-Age={24 * 60 * 60}" in header


async def test_requests_at_once_renew_a_session_once(renew_client: AsyncClient, session: AsyncSession) -> None:
    """Two requests both read the row due for renewal; the first renews it,
    and the second's conditional UPDATE finds it no longer due."""
    token = await _sign_in(session, renew_client, timedelta(days=2))
    row = (await session.exec(select(UserSession).where(UserSession.token_hash == hash_token(token)))).one()
    # The row as the second request read it, before the first renewed it.
    seen_by_second = UserSession(
        id=row.id, user_id=USER_ID, token_hash=row.token_hash, expires_at=_aware(row.expires_at)
    )
    renewed_by_first = datetime.now(timezone.utc) + LIFETIME
    await session.exec(
        update(UserSession)
        .where(col(UserSession.id) == seen_by_second.id)
        .values(expires_at=renewed_by_first)
        .execution_options(synchronize_session=False)
    )
    await session.commit()
    writes = _session_writes(session)

    assert await auth_router._renew(seen_by_second, session) is False

    assert len(writes) == 1  # tried, and changed nothing
    assert await _expires_at(session, token) == renewed_by_first
