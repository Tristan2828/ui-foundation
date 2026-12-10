"""Failed sign-in limits: per client IP and per account, counted in the
database (`login_failures`) so they survive a restart and hold across
worker processes. Stdlib only.

The check runs before the password is checked, so an answer over the
limit says nothing about the password. A wrong TOTP code counts as a
failure too. A wrong read key (read_keys.py) counts against its
IP as a wrong password does; it names no account. A session starting
clears that account's failures, never the IP's: a person signing in to
their own account mustn't reset the count for guessing at others'. A right
password alone doesn't clear them when the account has a second step, or a
known password would reset the count for guessing codes.

Each key fits `login_failures.key` (64 characters): a client IP longer than
that (a header the client chose) is kept as its sha256, so the insert
can't fail and drop both failures with it.

The per-account limit lets anyone lock an account out for its window by
failing on purpose. That's the usual trade-off, kept short by the
defaults (docs/deploy.md).
"""

import hashlib
import math
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, Request
from sqlmodel import col, delete, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend.config import (
    CLIENT_IP_HEADER,
    LOGIN_ACCOUNT_WINDOW_SECONDS,
    LOGIN_IP_WINDOW_SECONDS,
    LOGIN_MAX_FAILURES_PER_ACCOUNT,
    LOGIN_MAX_FAILURES_PER_IP,
)
from foundation_backend.models import LoginFailure

IP = "ip"
ACCOUNT = "account"
# login_failures.key's length.
KEY_MAX_LENGTH = 64


def _bounded(key: str) -> str:
    """The key as it is when it fits the column, else its sha256 (64 hex
    characters): still one key per value, never a failed insert."""
    return key if len(key) <= KEY_MAX_LENGTH else hashlib.sha256(key.encode()).hexdigest()


def client_ip(request: Request) -> str:
    # CLIENT_IP_HEADER, when set, is a header the proxy in front always
    # overwrites (docs/deploy.md), so a client can't choose its own key.
    if CLIENT_IP_HEADER:
        value = request.headers.get(CLIENT_IP_HEADER, "").strip()
        if value:
            return _bounded(value)
    # Otherwise right only behind a proxy uvicorn trusts (--proxy-headers,
    # FORWARDED_ALLOW_IPS), as the template's Dockerfile runs it.
    return _bounded(request.client.host) if request.client is not None else "unknown"


def account_key(email: str) -> str:
    """sha256 of the normalized email: an unknown email counts the same as
    a known one, and the table holds no addresses."""
    return hashlib.sha256(email.strip().lower().encode()).hexdigest()


def _aware(moment: datetime) -> datetime:
    # SQLite (the pytest engine) drops tzinfo on the way back; Postgres keeps it.
    return moment if moment.tzinfo is not None else moment.replace(tzinfo=timezone.utc)


def _limits() -> list[tuple[str, int, int]]:
    return [
        (IP, LOGIN_MAX_FAILURES_PER_IP, LOGIN_IP_WINDOW_SECONDS),
        (ACCOUNT, LOGIN_MAX_FAILURES_PER_ACCOUNT, LOGIN_ACCOUNT_WINDOW_SECONDS),
    ]


async def retry_after(session: AsyncSession, ip: str, account: str | None) -> int | None:
    """Seconds until another attempt is allowed, or None if it is now.
    With no account (a read key, which names none), the IP's limit only."""
    now = datetime.now(timezone.utc)
    keys = {IP: ip, ACCOUNT: account}
    wait = 0.0
    for kind, limit, window in _limits():
        if keys[kind] is None:
            continue
        # Compared here, not in SQL: SQLite stores these without a zone.
        result = await session.exec(
            select(LoginFailure.failed_at).where(LoginFailure.kind == kind, LoginFailure.key == keys[kind])
        )
        cutoff = now - timedelta(seconds=window)
        recent = sorted(at for at in map(_aware, result.all()) if at > cutoff)
        if len(recent) >= limit:
            # Allowed again once enough of them fall out of the window to
            # leave one attempt.
            frees_at = recent[len(recent) - limit] + timedelta(seconds=window)
            wait = max(wait, (frees_at - now).total_seconds())
    return max(1, math.ceil(wait)) if wait > 0 else None


async def refuse_if_limited(session: AsyncSession, ip: str, account: str | None) -> None:
    wait = await retry_after(session, ip, account)
    if wait is None:
        return
    minutes = max(1, math.ceil(wait / 60))
    raise HTTPException(
        status_code=429,
        detail=f"Too many sign-in attempts. Try again in {minutes} minute{'s' if minutes != 1 else ''}.",
        headers={"Retry-After": str(wait)},
    )


async def record_failure(session: AsyncSession, ip: str, account: str | None) -> None:
    """Adds one failure for each key and prunes what no window still needs.
    With no account (a wrong read key), the IP's failure only. Commits."""
    now = datetime.now(timezone.utc)
    oldest_needed = now - timedelta(seconds=max(window for _, _, window in _limits()))
    await session.exec(delete(LoginFailure).where(col(LoginFailure.failed_at) < oldest_needed))
    session.add(LoginFailure(kind=IP, key=ip, failed_at=now))
    if account is not None:
        session.add(LoginFailure(kind=ACCOUNT, key=account, failed_at=now))
    await session.commit()


async def clear_failures(session: AsyncSession, account: str) -> None:
    """Forgets this account's failures, and only its: the IP's stay, so
    signing in to an account of one's own never resets the count for
    guessing at another's. Doesn't commit: the session that starts commits it."""
    await session.exec(
        delete(LoginFailure).where(col(LoginFailure.kind) == ACCOUNT, col(LoginFailure.key) == account)
    )
