"""POST /auth/register, POST /auth/login, POST /auth/login/totp,
POST /auth/logout, GET /auth/me — see openapi.yaml operationIds register,
login, loginTotp, logout, getCurrentUser.
Session-cookie auth (same-origin deployment, stdlib-only, zero new
dependency); register reuses login's session-creation path via
`_start_session`.

Two routers, so an app includes only what it offers: `router` (login, the
TOTP step, logout, me), which every app with accounts includes, and
`register_router` (POST /auth/register), which only an app that lets
people make their own account includes. An app that leaves it out also
leaves `/auth/register` out of its contract (`x-optional`), and its login
screen offers no link to it (`LoginRoute registerPath={null}`). The same
goes for `password_router` (POST /auth/password, a signed-in person
changing their own password): an app that keeps passwords the
developer's to set leaves it and `/auth/password` out.
`get_current_user` is exported for reuse as a router-level
`dependencies=[Depends(get_current_user)]` on an app's own routers.
"""

import hmac
from datetime import datetime, timedelta, timezone
from typing import cast

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from sqlmodel import col, delete, or_, select, update
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import config, login_limits, rate_window, totp
from foundation_backend.config import (
    COOKIE_SECURE,
    PENDING_LOGIN_MAX_TRIES,
    PENDING_LOGIN_TTL_SECONDS,
    SESSION_TTL_DAYS,
)
from foundation_backend.db import get_session
from foundation_backend.models import PendingLogin, RecoveryCode, User
from foundation_backend.models import Session as UserSession
from foundation_backend.openapi_responses import RATE_LIMITED, SERVER_ERROR, SIGN_IN_EXPIRED, UNAUTHORIZED, VALIDATION
from foundation_backend.schemas import (
    ChangePasswordRequest,
    LoginNextStep,
    LoginRequest,
    RegisterRequest,
    TotpLoginRequest,
    UserOut,
)
from foundation_backend.security import (
    DUMMY_PASSWORD_HASH,
    generate_session_token,
    hash_password,
    hash_token,
    needs_rehash,
    verify_password,
)

router = APIRouter(tags=["auth"])
register_router = APIRouter(tags=["auth"])
password_router = APIRouter(tags=["auth"])

COOKIE_NAME = "session_id"
# The sign-in waiting for its TOTP code. Sent only to the auth routes.
PENDING_COOKIE_NAME = "pending_login"
PENDING_COOKIE_PATH = "/api/auth"
LOGIN_RESPONSES = {
    202: {"model": LoginNextStep, "description": "The password is right; a TOTP code is next."},
    **UNAUTHORIZED,
    **VALIDATION,
    **RATE_LIMITED,
    **SERVER_ERROR,
}
LOGIN_TOTP_RESPONSES = {**UNAUTHORIZED, **SIGN_IN_EXPIRED, **VALIDATION, **RATE_LIMITED, **SERVER_ERROR}
SIGN_IN_TIMED_OUT = "Your sign-in timed out. Enter your email and password again."
TOO_MANY_CODES = "Too many wrong codes. Enter your email and password again."
REGISTER_RESPONSES = {**VALIDATION, **RATE_LIMITED, **SERVER_ERROR}
TOO_MANY_REGISTRATIONS = "Too many new accounts from here. Try again later."
CHANGE_PASSWORD_RESPONSES = {**UNAUTHORIZED, **VALIDATION, **RATE_LIMITED, **SERVER_ERROR}
WRONG_CURRENT_PASSWORD = "That isn't your current password."


async def get_current_user(
    request: Request,
    session_id: str | None = Cookie(default=None),
    session: AsyncSession = Depends(get_session),
    # Last, so a call by position still fits. A caller outside FastAPI's
    # injection may leave it out: the sign-in then renews without its cookie.
    response: Response = cast(Response, None),
) -> User:
    if session_id is None:
        # A read key, from another app's server (read_keys.py): only with
        # READ_KEYS_ENABLED, and only when no cookie was sent.
        token = _read_key_token(request) if config.READ_KEYS_ENABLED else None
        if token is not None:
            from foundation_backend.read_keys import user_for_key

            return await user_for_key(request, token, session)
        raise HTTPException(status_code=401, detail="Not authenticated")

    stmt = select(UserSession).where(UserSession.token_hash == hash_token(session_id))
    result = await session.exec(stmt)
    user_session = result.first()
    if user_session is None:
        raise HTTPException(status_code=401, detail="Session expired or invalid")

    if _is_expired(user_session):
        await session.delete(user_session)
        await session.commit()
        raise HTTPException(status_code=401, detail="Session expired or invalid")

    user = await session.get(User, user_session.user_id)
    # A disabled account's sessions are deleted when it is disabled
    # (accounts.disable_user); this refuses one that outlived that anyway,
    # so every route behind it, AI chats' consent included, stops at once.
    if user is None or user.disabled_at is not None:
        raise HTTPException(status_code=401, detail="Session expired or invalid")
    if await _renew(user_session, session):
        if response is not None:
            _set_session_cookie(response, session_id)
        # The commit expired the user loaded above; the route reads it.
        await session.refresh(user)
    # For error reporting: a 500 later in this request names the user by id.
    request.state.user_id = user.id
    return user


async def _renew(user_session: UserSession, session: AsyncSession) -> bool:
    """A sign-in in use lives SESSION_TTL_DAYS from its latest use, so a
    person who keeps coming back stays signed in and one who stops is signed
    out on schedule. Moved at most once a day (or half the lifetime, when
    that's shorter): the row is written only when its expiry is that far
    behind a fresh one, in one conditional UPDATE, so requests sent at once
    write it once. Only a row that still exists and hasn't expired gets
    here (a revoked sign-in is a deleted row). True when it moved; the
    caller then moves the cookie with it.

    A route that returns its own Response (a file, a stream) drops the
    cookie set on the shared one: the row moves and the cookie keeps its
    old max-age until the next renewal. An app's first request is
    GET /auth/me, so in practice the cookie moves with the row."""
    now = datetime.now(timezone.utc)
    lifetime = timedelta(days=SESSION_TTL_DAYS)
    due_by = now + lifetime - min(timedelta(days=1), lifetime / 2)
    if _aware(user_session.expires_at) > due_by:
        return False
    renewed = await session.exec(
        update(UserSession)
        .where(
            col(UserSession.id) == user_session.id,
            col(UserSession.expires_at) > now,
            col(UserSession.expires_at) <= due_by,
        )
        .values(expires_at=now + lifetime)
        .execution_options(synchronize_session=False)
    )
    if renewed.rowcount != 1:
        return False
    await session.commit()
    return True


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        COOKIE_NAME,
        token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        max_age=SESSION_TTL_DAYS * 24 * 60 * 60,
    )


def _read_key_token(request: Request) -> str | None:
    """The Bearer token a read key would be, or None. Imported from
    read_keys on first use, so an app without read keys never puts their
    table on its metadata."""
    from foundation_backend.read_keys import bearer_token

    return bearer_token(request)


def _is_expired(user_session: UserSession | PendingLogin) -> bool:
    # SQLite (the pytest fixture engine — see conftest.py) drops tzinfo on
    # round-trip even though the column is declared timezone-aware for
    # Postgres; normalize before comparing so this works under both.
    return _aware(user_session.expires_at) < datetime.now(timezone.utc)


def _aware(moment: datetime) -> datetime:
    return moment if moment.tzinfo is not None else moment.replace(tzinfo=timezone.utc)


async def _start_session(user: User, response: Response, session: AsyncSession) -> User:
    """Issue a session cookie for `user`. Shared by login and register so
    "register auto-logs you in" is literally the same code path as logging
    in, not a second implementation of it.

    Also prunes the user's expired sessions — nothing else removes a session
    that's never presented again, so without this the table only grows.
    """
    assert user.id is not None
    existing = await session.exec(select(UserSession).where(UserSession.user_id == user.id))
    for stale in existing.all():
        if _is_expired(stale):
            await session.delete(stale)

    token = generate_session_token()
    expires_at = datetime.now(timezone.utc) + timedelta(days=SESSION_TTL_DAYS)
    session.add(UserSession(user_id=user.id, token_hash=hash_token(token), expires_at=expires_at))
    await session.commit()
    # commit() expires every object in the session, including `user` (which
    # we only read, never modified) — re-fetch before serializing it, same
    # as create_widget's session.refresh(widget) in routers/widgets.py.
    await session.refresh(user)

    _set_session_cookie(response, token)
    return user


@register_router.post("/auth/register", response_model=UserOut, responses=REGISTER_RESPONSES)
async def register(
    body: RegisterRequest,
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> User:
    # Every try counts, made or not: each costs a hash, and a made one a
    # row for good. Counted in this worker's memory (rate_window.py).
    wait = rate_window.hit(
        "register",
        login_limits.client_ip(request),
        config.REGISTER_MAX_PER_IP,
        config.REGISTER_IP_WINDOW_SECONDS,
    )
    if wait is not None:
        raise HTTPException(status_code=429, detail=TOO_MANY_REGISTRATIONS, headers={"Retry-After": str(wait)})

    # scrypt (32 MiB) is deliberately slow work; run inline in an async
    # handler it stalls every other request on the event loop. Before the
    # first query: the session takes its pooled connection then, and
    # mustn't hold it across the hash.
    password_hash = await run_in_threadpool(hash_password, body.password)

    stmt = select(User).where(User.email == body.email)
    result = await session.exec(stmt)
    if result.first() is not None:
        raise _email_taken()

    user = User(email=body.email, name=body.name, password_hash=password_hash)
    session.add(user)
    try:
        await session.commit()
    except IntegrityError:
        # The same email registered at the same moment: the unique index
        # refused the second, which answers as the check above does. Any
        # other refusal is a fault, raised as it is.
        await session.rollback()
        if (await session.exec(select(User.id).where(User.email == body.email))).first() is None:
            raise
        raise _email_taken() from None
    await session.refresh(user)

    return await _start_session(user, response, session)


def _email_taken() -> RequestValidationError:
    # Shaped like FastAPI's own RequestValidationError so it lands on the
    # same 422/ValidationErrorBody path every other field error uses — a
    # duplicate email is a validation failure, not a 409.
    return RequestValidationError(
        [{"loc": ("body", "email"), "msg": "email already registered", "type": "value_error.email_exists"}]
    )


@router.post("/auth/login", response_model=UserOut, responses=LOGIN_RESPONSES)
async def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_session),
) -> User | JSONResponse:
    ip = login_limits.client_ip(request)
    account = login_limits.account_key(body.email)
    # Before the password: an answer over the limit says nothing about it.
    await login_limits.refuse_if_limited(session, ip, account)

    stmt = select(User).where(User.email == body.email)
    result = await session.exec(stmt)
    user = result.first()
    # A missing user still runs the hash, against a dummy, so the response
    # time doesn't reveal whether the email has an account.
    stored = user.password_hash if user is not None else DUMMY_PASSWORD_HASH
    verified = await run_in_threadpool(verify_password, body.password, stored)
    # A disabled account answers exactly as a wrong password does, after the
    # same hash and counted the same, so neither the answer nor its time
    # says the account exists.
    if not verified or user is None or user.disabled_at is not None:
        await login_limits.record_failure(session, ip, account)
        # Deliberately generic — never confirm whether the email exists.
        raise HTTPException(status_code=401, detail="Invalid email or password")

    # An old PBKDF2 hash, or scrypt at older settings: the
    # password is known now, so it's rehashed and saved by the commit below
    # (both paths commit).
    if needs_rehash(user.password_hash):
        user.password_hash = await run_in_threadpool(hash_password, body.password)
        session.add(user)

    if user.totp_secret is not None:
        # No session yet, and the failures stay: a known password mustn't
        # reset the count for guessing codes.
        return await _start_pending_login(user, session)

    await login_limits.clear_failures(session, account)
    return await _start_session(user, response, session)


async def _start_pending_login(user: User, session: AsyncSession) -> JSONResponse:
    """The 202: a single-use pending sign-in, its token in a cookie only the
    auth routes see, and only its hash in the database (as for sessions)."""
    assert user.id is not None
    existing = await session.exec(select(PendingLogin).where(PendingLogin.user_id == user.id))
    for stale in existing.all():
        if _is_expired(stale):
            await session.delete(stale)
    token = generate_session_token()
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=PENDING_LOGIN_TTL_SECONDS)
    session.add(PendingLogin(user_id=user.id, token_hash=hash_token(token), expires_at=expires_at))
    await session.commit()

    answer = JSONResponse(status_code=202, content=LoginNextStep(next="totp").model_dump(by_alias=True))
    answer.set_cookie(
        PENDING_COOKIE_NAME,
        token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="strict",
        max_age=PENDING_LOGIN_TTL_SECONDS,
        path=PENDING_COOKIE_PATH,
    )
    return answer


@router.post("/auth/login/totp", response_model=UserOut, responses=LOGIN_TOTP_RESPONSES)
async def login_totp(
    body: TotpLoginRequest,
    request: Request,
    response: Response,
    pending_login: str | None = Cookie(default=None),
    session: AsyncSession = Depends(get_session),
) -> User:
    pending = await _live_pending_login(pending_login, session)
    user = await session.get(User, pending.user_id)
    if user is None or user.totp_secret is None or user.disabled_at is not None:
        await session.delete(pending)
        await session.commit()
        raise HTTPException(status_code=410, detail=SIGN_IN_TIMED_OUT)

    ip = login_limits.client_ip(request)
    account = login_limits.account_key(user.email)
    await login_limits.refuse_if_limited(session, ip, account)

    # Each check takes a try first, in one statement, so requests sent at
    # once can't share a try: past the last, the sign-in is over. (On
    # Postgres the row stays locked until this request commits.)
    pending_id = pending.id
    claimed = await session.exec(
        update(PendingLogin)
        .where(col(PendingLogin.id) == pending_id, col(PendingLogin.tries) < PENDING_LOGIN_MAX_TRIES)
        .values(tries=col(PendingLogin.tries) + 1)
        .execution_options(synchronize_session=False)
    )
    if claimed.rowcount != 1:
        await session.rollback()
        raise HTTPException(status_code=410, detail=SIGN_IN_TIMED_OUT)
    tries = (await session.exec(select(PendingLogin.tries).where(PendingLogin.id == pending_id))).one()

    if not await _accept_code(session, user, body.code, await _recovery_codes(user, session)):
        out_of_tries = tries >= PENDING_LOGIN_MAX_TRIES
        if out_of_tries:
            await session.exec(delete(PendingLogin).where(col(PendingLogin.id) == pending_id))
        # Counts toward the IP and account limits; commits the try too.
        await login_limits.record_failure(session, ip, account)
        if out_of_tries:
            raise HTTPException(status_code=410, detail=TOO_MANY_CODES)
        raise HTTPException(status_code=401, detail="That code isn't right. Check it and try again.")

    await session.exec(delete(PendingLogin).where(col(PendingLogin.id) == pending_id))
    await login_limits.clear_failures(session, account)
    response.delete_cookie(PENDING_COOKIE_NAME, path=PENDING_COOKIE_PATH)
    return await _start_session(user, response, session)


async def _live_pending_login(token: str | None, session: AsyncSession) -> PendingLogin:
    """The pending sign-in the cookie names, or a 410: start again."""
    if token is None:
        raise HTTPException(status_code=410, detail=SIGN_IN_TIMED_OUT)
    result = await session.exec(select(PendingLogin).where(PendingLogin.token_hash == hash_token(token)))
    pending = result.first()
    if pending is None:
        raise HTTPException(status_code=410, detail=SIGN_IN_TIMED_OUT)
    if _is_expired(pending):
        await session.delete(pending)
        await session.commit()
        raise HTTPException(status_code=410, detail=SIGN_IN_TIMED_OUT)
    return pending


async def _recovery_codes(user: User, session: AsyncSession) -> list[RecoveryCode]:
    result = await session.exec(select(RecoveryCode).where(RecoveryCode.user_id == user.id))
    return list(result.all())


async def _accept_code(session: AsyncSession, user: User, code: str, recovery_codes: list[RecoveryCode]) -> bool:
    """A TOTP code for a step not used before, or an unused recovery code.
    Marks it used in the same statement that checks it is still unused, so
    two requests sent at once can't both use it; the caller commits."""
    assert user.totp_secret is not None and user.id is not None
    if totp.is_totp_code(code):
        step = totp.verify(user.totp_secret, code, user.totp_last_step)
        if step is None:
            return False
        marked = await session.exec(
            update(User)
            .where(
                col(User.id) == user.id,
                or_(col(User.totp_last_step).is_(None), col(User.totp_last_step) < step),
            )
            .values(totp_last_step=step)
            .execution_options(synchronize_session=False)
        )
        return marked.rowcount == 1
    code_hash = totp.hash_recovery_code(code)
    for recovery in recovery_codes:
        if recovery.used_at is None and hmac.compare_digest(recovery.code_hash, code_hash):
            marked = await session.exec(
                update(RecoveryCode)
                .where(col(RecoveryCode.id) == recovery.id, col(RecoveryCode.used_at).is_(None))
                .values(used_at=datetime.now(timezone.utc))
                .execution_options(synchronize_session=False)
            )
            return marked.rowcount == 1
    return False


@router.post("/auth/logout", status_code=204, responses=SERVER_ERROR)
async def logout(
    response: Response,
    session_id: str | None = Cookie(default=None),
    session: AsyncSession = Depends(get_session),
) -> None:
    if session_id is not None:
        stmt = select(UserSession).where(UserSession.token_hash == hash_token(session_id))
        result = await session.exec(stmt)
        user_session = result.first()
        if user_session is not None:
            await session.delete(user_session)
            await session.commit()
    response.delete_cookie(COOKIE_NAME)


@router.get("/auth/me", response_model=UserOut, responses={**UNAUTHORIZED, **SERVER_ERROR})
async def me(user: User = Depends(get_current_user)) -> User:
    return user


@password_router.post("/auth/password", status_code=204, responses=CHANGE_PASSWORD_RESPONSES)
async def change_password(
    body: ChangePasswordRequest,
    request: Request,
    user: User = Depends(get_current_user),
    session_id: str | None = Cookie(default=None),
    session: AsyncSession = Depends(get_session),
) -> None:
    """A signed-in person replaces their own password. A wrong current
    password counts against the sign-in limits, as a wrong one at
    /auth/login does, so a session left open can't be used to guess it. It
    is a field error (422), not a 401: a 401 means signed out, and the
    client ends its session on one.

    On success every other session of the account ends, and any sign-in
    waiting for its TOTP code: a password someone else knew stops working
    everywhere but here. TOTP, when on, stays on: it is the account's, not
    the password's."""
    assert user.id is not None and session_id is not None
    ip = login_limits.client_ip(request)
    account = login_limits.account_key(user.email)
    await login_limits.refuse_if_limited(session, ip, account)

    if not await run_in_threadpool(verify_password, body.current_password, user.password_hash):
        await login_limits.record_failure(session, ip, account)
        raise RequestValidationError(
            [{"loc": ("body", "currentPassword"), "msg": WRONG_CURRENT_PASSWORD, "type": "value_error.wrong_password"}]
        )

    user.password_hash = await run_in_threadpool(hash_password, body.new_password)
    session.add(user)
    await session.exec(
        delete(UserSession).where(
            col(UserSession.user_id) == user.id, col(UserSession.token_hash) != hash_token(session_id)
        )
    )
    await session.exec(delete(PendingLogin).where(col(PendingLogin.user_id) == user.id))
    await session.commit()
