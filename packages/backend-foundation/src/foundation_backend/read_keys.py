"""Read keys: a key another app's server sends to read this app's API as
one of its users, `Authorization: Bearer rk_…`. Off unless
READ_KEYS_ENABLED; the app's docs/deploy.md "Read keys" says how one is
made and ended.

A key is made by `python -m foundation_backend.scripts.create_read_key
<email> <label>`, which prints it once; only its sha256 is stored
(`read_keys`, read_keys_models.py). `revoke_read_key <label>` ends it.

`get_current_user` (routers/auth.py) calls `user_for_key` when a request
has no session cookie and does have a Bearer header. The rules:

- a key reads and never writes: any method but GET or HEAD is a 403, after
  the key is found good, so a write is refused even with a good key;
- a key never opens the sign-in routes, AI chats' or their OAuth
  (`/auth/*`, `/mcp`, `/oauth/*`, `/.well-known/*`, with or without the
  `/api` prefix): there it is a 401, as if it weren't sent;
- a wrong or revoked key is a 401, as no session is, and counts against
  the client's IP in the sign-in limits (login_limits.py) as a wrong
  password does; over the limit, a key is refused with the same 429
  before it is looked up;
- a key of a disabled account is a 401;
- `last_used_at` is written at most once a minute.
"""

import secrets
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, Request
from sqlmodel import col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import login_limits
from foundation_backend.models import User
from foundation_backend.read_keys_models import ReadKey
from foundation_backend.security import hash_token

KEY_PREFIX = "rk_"
READ_METHODS = frozenset({"GET", "HEAD"})
# Path segments (after an optional leading "api") a key never opens.
_REFUSED_FIRST_SEGMENTS = frozenset({"auth", "mcp", "oauth", ".well-known"})
LAST_USED_EVERY = timedelta(minutes=1)
READ_ONLY = "Read keys can only read"
LABEL_MAX_LENGTH = 100


class LabelInUse(Exception):
    """create_read_key refused: a key (in use or revoked) has that label."""


def generate_key() -> str:
    """`rk_` and 32 random bytes, URL-safe base64."""
    return KEY_PREFIX + secrets.token_urlsafe(32)


def bearer_token(request: Request) -> str | None:
    """The token of an `Authorization: Bearer …` header, or None."""
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    token = token.strip()
    if scheme.lower() != "bearer" or not token:
        return None
    return token


def path_refuses_keys(path: str) -> bool:
    """Whether a key may never open this path: the sign-in routes, AI chats'
    and their OAuth, at the app's root or under /api."""
    segments = [segment.lower() for segment in path.split("/") if segment]
    if segments and segments[0] == "api":
        segments = segments[1:]
    return bool(segments) and segments[0] in _REFUSED_FIRST_SEGMENTS


def _aware(moment: datetime) -> datetime:
    # SQLite (the pytest engine) drops tzinfo on the way back; Postgres keeps it.
    return moment if moment.tzinfo is not None else moment.replace(tzinfo=timezone.utc)


async def user_for_key(request: Request, token: str, session: AsyncSession) -> User:
    """The user a read key acts as, or an HTTPException: 401 (wrong,
    revoked, a refused path, a disabled account), 403 (a good key, not a
    read), 429 (too many wrong keys from this IP)."""
    if path_refuses_keys(request.url.path):
        raise HTTPException(status_code=401, detail="Not authenticated")

    ip = login_limits.client_ip(request)
    await login_limits.refuse_if_limited(session, ip, None)

    result = await session.exec(
        select(ReadKey).where(ReadKey.key_hash == hash_token(token), col(ReadKey.revoked_at).is_(None))
    )
    key = result.first()
    if key is None:
        await login_limits.record_failure(session, ip, None)
        raise HTTPException(status_code=401, detail="Not authenticated")

    user = await session.get(User, key.user_id)
    if user is None or user.disabled_at is not None:
        raise HTTPException(status_code=401, detail="Not authenticated")

    if request.method.upper() not in READ_METHODS:
        raise HTTPException(status_code=403, detail=READ_ONLY)

    key_id = key.id
    now = datetime.now(timezone.utc)
    if key.last_used_at is None or now - _aware(key.last_used_at) >= LAST_USED_EVERY:
        key.last_used_at = now
        session.add(key)
        await session.commit()
        await session.refresh(user)

    request.state.user_id = user.id
    # The key's id, for an app that wants to tell a key's reads apart.
    request.state.read_key_id = key_id
    return user


async def create_read_key(session: AsyncSession, user: User, label: str) -> str:
    """Stores a new key's hash for `user` under `label` and returns the key,
    which is never stored or shown again. Commits. LabelInUse when a key,
    revoked or not, has the label."""
    label = label.strip()
    if not label or len(label) > LABEL_MAX_LENGTH:
        raise ValueError(f"A label is 1 to {LABEL_MAX_LENGTH} characters.")
    existing = await session.exec(select(ReadKey).where(ReadKey.label == label))
    if existing.first() is not None:
        raise LabelInUse(label)
    assert user.id is not None
    key = generate_key()
    session.add(ReadKey(user_id=user.id, label=label, key_hash=hash_token(key), created_at=datetime.now(timezone.utc)))
    await session.commit()
    return key


async def revoke_read_key(session: AsyncSession, label: str) -> bool:
    """Revokes the key with `label`. Commits. False when there is no such
    key in use (none with the label, or it was revoked already)."""
    result = await session.exec(
        select(ReadKey).where(ReadKey.label == label.strip(), col(ReadKey.revoked_at).is_(None))
    )
    key = result.first()
    if key is None:
        return False
    key.revoked_at = datetime.now(timezone.utc)
    session.add(key)
    await session.commit()
    return True
