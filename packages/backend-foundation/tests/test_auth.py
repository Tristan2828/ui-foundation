"""Register/login/logout/me against the real get_current_user dependency,
signing in through the routes themselves rather than conftest.py's
`client` fixture.
"""

from collections.abc import AsyncGenerator
from datetime import datetime, timedelta, timezone

import pytest
import pytest_asyncio
from fastapi import APIRouter
from fastapi.routing import APIRoute
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncEngine
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend.db import get_session
from tests.minimal_app import app
from foundation_backend.models import Session as UserSession
from foundation_backend.models import User
from foundation_backend import config, security
from foundation_backend.routers import auth as auth_router
from foundation_backend.schemas import PASSWORD_MAX_LENGTH
from foundation_backend.security import generate_session_token, hash_password, hash_token

TEST_EMAIL = "auth-test@example.com"
TEST_PASSWORD = "correct-horse-battery"


@pytest_asyncio.fixture
async def auth_client(session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    session.add(User(id=99, email=TEST_EMAIL, name="Auth Test", password_hash=hash_password(TEST_PASSWORD)))
    await session.commit()

    async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
        yield session

    app.dependency_overrides[get_session] = override_get_session
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


async def test_login_success_sets_cookie_and_returns_user(auth_client: AsyncClient) -> None:
    response = await auth_client.post("/api/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD})
    assert response.status_code == 200
    assert response.json() == {"id": 99, "email": TEST_EMAIL, "name": "Auth Test"}
    assert "session_id" in response.cookies


async def test_a_pbkdf2_hash_is_replaced_with_scrypt_on_sign_in(auth_client: AsyncClient, session: AsyncSession) -> None:
    # Old PBKDF2 hashes: the next sign-in with the right password
    # rewrites them, so old accounts move without a reset.
    from tests.test_password_hash import pbkdf2_hash

    user = await session.get(User, 99)
    assert user is not None
    user.password_hash = pbkdf2_hash(TEST_PASSWORD)
    session.add(user)
    await session.commit()

    wrong = await auth_client.post("/api/auth/login", json={"email": TEST_EMAIL, "password": "wrong-password"})
    assert wrong.status_code == 401
    await session.refresh(user)
    assert user.password_hash.startswith("pbkdf2_sha256$")

    response = await auth_client.post("/api/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD})
    assert response.status_code == 200
    await session.refresh(user)
    assert user.password_hash.startswith("scrypt$")
    assert security.verify_password(TEST_PASSWORD, user.password_hash)

    again = await auth_client.post("/api/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD})
    assert again.status_code == 200


async def test_login_wrong_password_is_401(auth_client: AsyncClient) -> None:
    response = await auth_client.post("/api/auth/login", json={"email": TEST_EMAIL, "password": "wrong-password"})
    assert response.status_code == 401


async def test_login_unknown_email_is_401(auth_client: AsyncClient) -> None:
    response = await auth_client.post(
        "/api/auth/login", json={"email": "nobody@example.com", "password": "whatever1"}
    )
    assert response.status_code == 401


async def test_me_without_cookie_is_401(auth_client: AsyncClient) -> None:
    response = await auth_client.get("/api/auth/me")
    assert response.status_code == 401


async def test_me_with_cookie_returns_user(auth_client: AsyncClient) -> None:
    await auth_client.post("/api/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD})
    response = await auth_client.get("/api/auth/me")
    assert response.status_code == 200
    assert response.json()["email"] == TEST_EMAIL


async def test_logout_clears_session(auth_client: AsyncClient) -> None:
    await auth_client.post("/api/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD})
    logout_response = await auth_client.post("/api/auth/logout")
    assert logout_response.status_code == 204
    me_response = await auth_client.get("/api/auth/me")
    assert me_response.status_code == 401


@pytest_asyncio.fixture
async def register_client(session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    # No pre-seeded user, unlike auth_client — registration needs to be the
    # one creating the first row.
    async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
        yield session

    app.dependency_overrides[get_session] = override_get_session
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


def test_register_and_password_are_routers_of_their_own() -> None:
    # An app with no self-service accounts includes `router` alone and
    # serves no /auth/register.
    def paths(router: APIRouter) -> set[str]:
        return {route.path for route in router.routes if isinstance(route, APIRoute)}

    assert paths(auth_router.router) == {"/auth/login", "/auth/login/totp", "/auth/logout", "/auth/me"}
    assert paths(auth_router.register_router) == {"/auth/register"}
    assert paths(auth_router.password_router) == {"/auth/password"}


async def test_register_creates_user_and_logs_in(register_client: AsyncClient) -> None:
    response = await register_client.post(
        "/api/auth/register",
        json={"email": "new-user@example.com", "name": "New User", "password": "a-strong-password"},
    )
    assert response.status_code == 200
    assert response.json()["email"] == "new-user@example.com"
    assert response.json()["name"] == "New User"
    assert "session_id" in response.cookies

    # Auto-login: no separate POST /auth/login needed to reach an
    # authenticated endpoint.
    me_response = await register_client.get("/api/auth/me")
    assert me_response.status_code == 200
    assert me_response.json()["email"] == "new-user@example.com"


async def test_register_is_limited_per_ip_made_or_refused(
    session: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(config, "REGISTER_MAX_PER_IP", 2)

    async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
        yield session

    app.dependency_overrides[get_session] = override_get_session

    def from_ip(ip: str) -> AsyncClient:
        return AsyncClient(transport=ASGITransport(app=app, client=(ip, 50000)), base_url="http://test")

    body = {"email": "limited@example.com", "name": "Limited", "password": "a-strong-password"}
    try:
        async with from_ip("10.1.0.1") as client:
            assert (await client.post("/api/auth/register", json=body)).status_code == 200
            # A refused one (the email is taken) counts too.
            assert (await client.post("/api/auth/register", json=body)).status_code == 422
            over = await client.post("/api/auth/register", json={**body, "email": "third@example.com"})
            assert over.status_code == 429
            assert 1 <= int(over.headers["retry-after"]) <= config.REGISTER_IP_WINDOW_SECONDS
            assert over.json() == {"detail": auth_router.TOO_MANY_REGISTRATIONS}
        async with from_ip("10.1.0.2") as other:
            assert (await other.post("/api/auth/register", json={**body, "email": "other@example.com"})).status_code == 200
    finally:
        app.dependency_overrides.clear()
    emails = (await session.exec(select(User.email))).all()
    assert "third@example.com" not in emails


async def test_register_hashes_before_its_first_query(
    register_client: AsyncClient, session: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    # The session takes its pooled connection at its first query; the
    # 32 MiB hash mustn't run while it is held.
    order: list[str] = []
    bind = session.bind
    assert isinstance(bind, AsyncEngine)

    def on_query(*_: object) -> None:
        order.append("query")

    def hashing(password: str) -> str:
        order.append("hash")
        return hash_password(password)

    event.listen(bind.sync_engine, "before_cursor_execute", on_query)
    monkeypatch.setattr(auth_router, "hash_password", hashing)
    try:
        response = await register_client.post(
            "/api/auth/register",
            json={"email": "order@example.com", "name": "Order", "password": "a-strong-password"},
        )
    finally:
        event.remove(bind.sync_engine, "before_cursor_execute", on_query)
    assert response.status_code == 200
    assert order[0] == "hash"
    assert order.count("hash") == 1


async def test_register_duplicate_email_is_422_with_field_error(register_client: AsyncClient) -> None:
    await register_client.post(
        "/api/auth/register",
        json={"email": "dupe@example.com", "name": "First", "password": "a-strong-password"},
    )
    response = await register_client.post(
        "/api/auth/register",
        json={"email": "dupe@example.com", "name": "Second", "password": "another-password"},
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert any(issue["loc"][-1] == "email" for issue in detail)


async def test_register_weak_password_is_422(register_client: AsyncClient) -> None:
    response = await register_client.post(
        "/api/auth/register",
        json={"email": "short-pw@example.com", "name": "Someone", "password": "short"},
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert any(issue["loc"][-1] == "password" for issue in detail)


async def test_expired_session_is_401(auth_client: AsyncClient, session: AsyncSession) -> None:
    token = generate_session_token()
    session.add(
        UserSession(
            user_id=99,
            token_hash=hash_token(token),
            expires_at=datetime.now(timezone.utc) - timedelta(days=1),
        )
    )
    await session.commit()
    auth_client.cookies.set("session_id", token)
    response = await auth_client.get("/api/auth/me")
    assert response.status_code == 401


async def test_login_email_is_case_insensitive(auth_client: AsyncClient) -> None:
    response = await auth_client.post(
        "/api/auth/login", json={"email": TEST_EMAIL.upper(), "password": TEST_PASSWORD}
    )
    assert response.status_code == 200
    assert response.json()["email"] == TEST_EMAIL


async def test_register_duplicate_email_differing_only_by_case_is_422(register_client: AsyncClient) -> None:
    first = await register_client.post(
        "/api/auth/register",
        json={"email": "Case@Example.com", "name": "First", "password": "a-strong-password"},
    )
    assert first.json()["email"] == "case@example.com"
    response = await register_client.post(
        "/api/auth/register",
        json={"email": "case@example.com", "name": "Second", "password": "another-password"},
    )
    assert response.status_code == 422


async def _session_count(session: AsyncSession) -> int:
    return len((await session.exec(select(UserSession).where(UserSession.user_id == 99))).all())


async def test_expired_session_is_deleted_when_presented(auth_client: AsyncClient, session: AsyncSession) -> None:
    token = generate_session_token()
    session.add(
        UserSession(user_id=99, token_hash=hash_token(token), expires_at=datetime.now(timezone.utc) - timedelta(days=1))
    )
    await session.commit()
    auth_client.cookies.set("session_id", token)
    await auth_client.get("/api/auth/me")
    assert await _session_count(session) == 0


async def test_login_prunes_the_users_expired_sessions(auth_client: AsyncClient, session: AsyncSession) -> None:
    session.add(
        UserSession(
            user_id=99,
            token_hash=hash_token(generate_session_token()),
            expires_at=datetime.now(timezone.utc) - timedelta(days=1),
        )
    )
    await session.commit()
    await auth_client.post("/api/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD})
    # Only the session login just issued remains.
    assert await _session_count(session) == 1


async def test_login_unknown_email_still_runs_the_password_hash(
    auth_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Not a timing test: it checks the missing-user path does the same work
    # (a scrypt verify) as a wrong password, against the dummy hash.
    calls: list[str] = []

    def spy(password: str, stored: str) -> bool:
        calls.append(stored)
        return security.verify_password(password, stored)

    monkeypatch.setattr(auth_router, "verify_password", spy)
    response = await auth_client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "whatever1"})
    assert response.status_code == 401
    assert calls == [security.DUMMY_PASSWORD_HASH]


async def test_password_longer_than_the_limit_is_a_422(auth_client: AsyncClient) -> None:
    too_long = "x" * (PASSWORD_MAX_LENGTH + 1)
    login = await auth_client.post("/api/auth/login", json={"email": TEST_EMAIL, "password": too_long})
    assert login.status_code == 422
    assert [item["loc"] for item in login.json()["detail"]] == [["body", "password"]]
    register = await auth_client.post(
        "/api/auth/register", json={"email": "long@example.com", "name": "Long", "password": too_long}
    )
    assert register.status_code == 422
    assert [item["loc"] for item in register.json()["detail"]] == [["body", "password"]]


async def test_a_name_with_a_nul_is_a_field_error(auth_client: AsyncClient) -> None:
    body = {"email": "nul@example.com", "name": "a\x00b", "password": TEST_PASSWORD}
    response = await auth_client.post("/api/auth/register", json=body)
    assert response.status_code == 422
    assert "NUL" in response.text


async def test_the_same_email_registered_at_the_same_moment_is_a_field_error(
    auth_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # The other request's row lands after this one's check: the unique
    # index refuses the insert, which answers as the check would.
    real_select = auth_router.select

    def check_misses_it(*entities: object) -> object:
        statement = real_select(*entities)  # type: ignore[call-overload]
        # The whole-row check only; the route's look after the refusal sees the row.
        return statement.where(False) if len(entities) == 1 and entities[0] is User else statement

    monkeypatch.setattr(auth_router, "select", check_misses_it)
    # The hash isn't what's tested: a fast one keeps scrypt off the machine.
    monkeypatch.setattr(auth_router, "hash_password", lambda password: "unused")
    body = {"email": TEST_EMAIL, "name": "Twin", "password": TEST_PASSWORD}
    response = await auth_client.post("/api/auth/register", json=body)
    assert response.status_code == 422
    assert "email already registered" in response.text
