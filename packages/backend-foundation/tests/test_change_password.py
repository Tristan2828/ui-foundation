"""POST /auth/password: a signed-in person changing their own password,
signed in through the routes themselves, on two clients so "every other
session ends, this one stays" is two real sessions.
"""

from collections.abc import AsyncGenerator, Awaitable, Callable
from datetime import datetime, timedelta, timezone

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import login_limits
from foundation_backend.db import get_session
from foundation_backend.models import LoginFailure, PendingLogin, User
from foundation_backend.models import Session as UserSession
from foundation_backend.security import hash_password, verify_password
from tests.minimal_app import app

EMAIL = "change-password@example.com"
PASSWORD = "correct-horse-battery"
NEW_PASSWORD = "a-brand-new-password"
USER_ID = 77

SignedIn = Callable[[], Awaitable[AsyncClient]]


@pytest_asyncio.fixture
async def signed_in(session: AsyncSession) -> AsyncGenerator[SignedIn, None]:
    """Each call is a new browser that has signed in with PASSWORD."""
    session.add(User(id=USER_ID, email=EMAIL, name="Change Password", password_hash=hash_password(PASSWORD)))
    await session.commit()

    async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
        yield session

    app.dependency_overrides[get_session] = override_get_session
    clients: list[AsyncClient] = []

    async def sign_in() -> AsyncClient:
        client = AsyncClient(transport=ASGITransport(app=app), base_url="http://test")
        clients.append(client)
        response = await client.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD})
        assert response.status_code == 200
        return client

    yield sign_in
    for client in clients:
        await client.aclose()
    app.dependency_overrides.clear()


async def change(client: AsyncClient, current: str = PASSWORD, new: str = NEW_PASSWORD) -> int:
    response = await client.post("/api/auth/password", json={"currentPassword": current, "newPassword": new})
    return response.status_code


async def stored_hash(session: AsyncSession) -> str:
    user = await session.get(User, USER_ID)
    assert user is not None
    await session.refresh(user)
    return user.password_hash


async def test_success_ends_the_other_sessions_and_keeps_this_one(signed_in: SignedIn, session: AsyncSession) -> None:
    here = await signed_in()
    elsewhere = await signed_in()

    assert await change(here) == 204

    assert (await here.get("/api/auth/me")).status_code == 200
    assert (await elsewhere.get("/api/auth/me")).status_code == 401
    sessions = (await session.exec(select(UserSession).where(UserSession.user_id == USER_ID))).all()
    assert len(sessions) == 1
    assert verify_password(NEW_PASSWORD, await stored_hash(session))

    fresh = AsyncClient(transport=ASGITransport(app=app), base_url="http://test")
    async with fresh:
        old = await fresh.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD})
        assert old.status_code == 401
        new = await fresh.post("/api/auth/login", json={"email": EMAIL, "password": NEW_PASSWORD})
        assert new.status_code == 200


async def test_a_wrong_current_password_is_a_field_error_and_changes_nothing(
    signed_in: SignedIn, session: AsyncSession
) -> None:
    here = await signed_in()
    elsewhere = await signed_in()
    before = await stored_hash(session)

    response = await here.post(
        "/api/auth/password", json={"currentPassword": "not-the-password", "newPassword": NEW_PASSWORD}
    )

    # 422, never 401: the client ends its session on a 401.
    assert response.status_code == 422
    assert [issue["loc"] for issue in response.json()["detail"]] == [["body", "currentPassword"]]
    assert await stored_hash(session) == before
    assert (await here.get("/api/auth/me")).status_code == 200
    assert (await elsewhere.get("/api/auth/me")).status_code == 200
    # Counted as a failed sign-in, for both the IP and the account.
    kinds = sorted((await session.exec(select(LoginFailure.kind))).all())
    assert kinds == ["account", "ip"]


async def test_a_too_short_new_password_is_a_field_error_and_counts_no_failure(
    signed_in: SignedIn, session: AsyncSession
) -> None:
    here = await signed_in()
    before = await stored_hash(session)

    response = await here.post("/api/auth/password", json={"currentPassword": PASSWORD, "newPassword": "short"})

    assert response.status_code == 422
    assert [issue["loc"] for issue in response.json()["detail"]] == [["body", "newPassword"]]
    assert await stored_hash(session) == before
    assert (await session.exec(select(LoginFailure))).all() == []


async def test_signed_out_is_401() -> None:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        assert await change(client) == 401


async def test_wrong_current_passwords_hit_the_sign_in_limits(
    signed_in: SignedIn, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(login_limits, "LOGIN_MAX_FAILURES_PER_ACCOUNT", 3)
    here = await signed_in()
    for _ in range(3):
        assert await change(here, current="not-the-password") == 422

    # Over the limit even with the right password, as at /auth/login: the
    # answer says nothing about it.
    response = await here.post("/api/auth/password", json={"currentPassword": PASSWORD, "newPassword": NEW_PASSWORD})
    assert response.status_code == 429
    assert int(response.headers["Retry-After"]) >= 1
    # The same account limit as signing in.
    sign_in = await here.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD})
    assert sign_in.status_code == 429


async def test_a_sign_in_waiting_for_its_code_ends_and_totp_stays_on(
    signed_in: SignedIn, session: AsyncSession
) -> None:
    here = await signed_in()
    user = await session.get(User, USER_ID)
    assert user is not None
    user.totp_secret = "JBSWY3DPEHPK3PXP"
    session.add(user)
    session.add(
        PendingLogin(
            user_id=USER_ID, token_hash="pending", expires_at=datetime.now(timezone.utc) + timedelta(minutes=5)
        )
    )
    await session.commit()

    assert await change(here) == 204

    assert (await session.exec(select(PendingLogin))).all() == []
    user = await session.get(User, USER_ID)
    assert user is not None
    await session.refresh(user)
    assert user.totp_secret == "JBSWY3DPEHPK3PXP"
