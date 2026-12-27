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
- a key made with `--only <path>` (one or more) reads those paths and the
  ones under them, by whole segments, and is refused with a 403 anywhere
  else, after the key is found good as a write is. A path written so it
  could mean another (a `.` or `..` segment, an empty one from a double
  slash, a `%` or `\\` left after the server's decoding) is a 403 for
  such a key; a trailing slash is the same path. A key made with no list
  reads every path its user can;
- `last_used_at` is written at most once a minute.
"""

import json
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
NOT_THIS_PATH = "This read key can't read this path"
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


def path_segments(path: str) -> list[str] | None:
    """The segments of a request's path, compared as written (case kept);
    None when the path could be read as another: a `.` or `..` segment, an
    empty one (a double slash, or a leading one), or a `%` or `\\` left
    after the server decoded it once. One trailing slash is dropped."""
    if not path.startswith("/") or "%" in path or "\\" in path:
        return None
    segments = path[1:].split("/")
    if segments == [""]:
        return []
    if segments[-1] == "":
        segments = segments[:-1]
    if any(segment in ("", ".", "..") for segment in segments):
        return None
    return segments


def normalize_only_path(path: str) -> str:
    """A path for `--only`, as stored: `/api/media/shows`. ValueError when it
    isn't one a request could be matched to (no leading slash, nothing
    after it, or a segment `path_segments` refuses)."""
    segments = path_segments(path.strip())
    if not segments:
        raise ValueError(f"{path!r} isn't a path such as /api/media/shows.")
    return "/" + "/".join(segments)


def only_paths_of(key: ReadKey) -> list[str] | None:
    """The paths a key is limited to, or None when it reads every path."""
    return None if key.only_paths is None else list(json.loads(key.only_paths))


def path_is_within(path: str, only: list[str]) -> bool:
    """Whether a request's path is one of `only` or under one, by whole
    segments: `/api/media/shows` holds `/api/media/shows/3` and not
    `/api/media/shows-private`."""
    segments = path_segments(path)
    if segments is None:
        return False
    for allowed in only:
        prefix = allowed.strip("/").split("/")
        if segments[: len(prefix)] == prefix:
            return True
    return False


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

    only = only_paths_of(key)
    # scope["path"]: the path decoded once, as the router matches it.
    if only is not None and not path_is_within(request.scope["path"], only):
        raise HTTPException(status_code=403, detail=NOT_THIS_PATH)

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


async def create_read_key(session: AsyncSession, user: User, label: str, only: list[str] | None = None) -> str:
    """Stores a new key's hash for `user` under `label` and returns the key,
    which is never stored or shown again. Commits. With `only`, the key
    reads those paths and the ones under them and nothing else; without,
    every path its user can. LabelInUse when a key, revoked or not, has the
    label; ValueError for a bad label or path, or an empty `only`."""
    label = label.strip()
    if not label or len(label) > LABEL_MAX_LENGTH:
        raise ValueError(f"A label is 1 to {LABEL_MAX_LENGTH} characters.")
    only_paths: str | None = None
    if only is not None:
        paths = list(dict.fromkeys(normalize_only_path(path) for path in only))
        if not paths:
            raise ValueError("A key limited to paths needs at least one.")
        only_paths = json.dumps(paths)
    existing = await session.exec(select(ReadKey).where(ReadKey.label == label))
    if existing.first() is not None:
        raise LabelInUse(label)
    assert user.id is not None
    key = generate_key()
    session.add(
        ReadKey(
            user_id=user.id,
            label=label,
            key_hash=hash_token(key),
            created_at=datetime.now(timezone.utc),
            only_paths=only_paths,
        )
    )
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
