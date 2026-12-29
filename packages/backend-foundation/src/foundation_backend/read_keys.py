"""Read keys: a key another app's server sends to read this app's API as
one of its users, `Authorization: Bearer rk_…`, or, made for a scope, to
call the routes that scope names, writes among them. Off unless
READ_KEYS_ENABLED; the app's docs/deploy.md "Read keys" says how one is
made and ended.

A key is made by `python -m foundation_backend.scripts.create_read_key
<email> <label>`, which prints it once; only its sha256 is stored
(`read_keys`, read_keys_models.py). `revoke_read_key <label>` ends it.

`get_current_user` (routers/auth.py) calls `user_for_key` when a request
has no session cookie and does have a Bearer header. The rules:

- a key with no scope reads and never writes: any method but GET or HEAD is
  a 403, after the key is found good, so a write is refused even with a
  good key;
- a key made with `--scope <name>` (one or more) opens exactly the routes
  those scopes name, each by the method named, and is a 403 anywhere else,
  reads included. The app names its scopes in code (`register_scopes`). The
  check compares the route the router matched, never the address's text. A
  scope the app no longer registers opens nothing, until its name is
  registered again: a removed scope's keys are revoked, its name not reused;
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
import re
import secrets
from collections.abc import Collection, Iterable, Iterator, Mapping
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from fastapi import FastAPI, HTTPException, Request
from fastapi.routing import APIRoute, iter_route_contexts
from sqlmodel import col, select
from sqlmodel.ext.asyncio.session import AsyncSession
from starlette.routing import BaseRoute, Mount, Router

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
NOT_THIS_ROUTE = "This key can't use this route"
LABEL_MAX_LENGTH = 100

# A route of the app's own, as it is served: its method and its whole path
# as the app declares it, `("PATCH", "/api/notes/{note_id}")`.
ScopeRoute = tuple[str, str]
_SCOPE_NAME = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")
_SCOPE_NAME_MAX_LENGTH = 64
# Where register_scopes keeps an app's scopes, on its `state`.
_SCOPES_STATE = "foundation_read_key_scopes"
# The routers no scope may name a route of, wherever the app serves them.
_REFUSED_MODULES = frozenset(f"foundation_backend.routers.{name}" for name in ("auth", "mcp", "oauth"))


@dataclass(frozen=True)
class _OpenRoute:
    method: str
    path: str
    # The route object the router puts in a request's scope. Compared by
    # identity, with `path`: one router included under two prefixes serves
    # the same object at two paths.
    route: APIRoute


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


def register_scopes(app: FastAPI, scopes: Mapping[str, Iterable[ScopeRoute]]) -> None:
    """Names the scopes a key of this app may be made for, each the routes it
    opens: `{"notes": [("GET", "/api/notes"), ("PATCH", "/api/notes/{note_id}")]}`.
    Called in the app's main module after its last include_router. Raises
    ValueError, so the app doesn't start, for a name already registered or
    not lower-case words joined by hyphens, a scope with no routes, a route
    the app doesn't have (its path as declared, prefix included, and that
    method), a sign-in, AI chats' or OAuth one, or one whose router is also
    mounted. A mount added after this call isn't seen."""
    registered: dict[str, tuple[_OpenRoute, ...]] = dict(_scopes_of(app))
    served = [context for context in iter_route_contexts(app.routes) if isinstance(context.original_route, APIRoute)]
    mounted = list(_mounted_routes(app.routes))
    for name, routes in scopes.items():
        if not _SCOPE_NAME.fullmatch(name) or len(name) > _SCOPE_NAME_MAX_LENGTH:
            raise ValueError(
                f"{name!r} isn't a scope's name: lower-case words joined by hyphens, at most "
                f"{_SCOPE_NAME_MAX_LENGTH} characters."
            )
        if name in registered:
            raise ValueError(f"The read key scope {name!r} is registered twice.")
        opened: list[_OpenRoute] = []
        for method, path in routes:
            method = method.upper()
            found = [context for context in served if context.path == path and method in (context.methods or ())]
            if not found:
                raise ValueError(f"The read key scope {name!r} names a route the app doesn't have: {method} {path}")
            if path_refuses_keys(path) or any(
                getattr(context.endpoint, "__module__", None) in _REFUSED_MODULES for context in found
            ):
                raise ValueError(f"The read key scope {name!r} names a route no key may open: {method} {path}")
            if any(context.original_route is route for context in found for route in mounted):
                raise ValueError(
                    f"The read key scope {name!r} names a route whose router is also mounted, so a key would "
                    f"open it at the mount's address too: {method} {path}"
                )
            for context in found:
                assert isinstance(context.original_route, APIRoute)
                opened.append(_OpenRoute(method, path, context.original_route))
        if not opened:
            raise ValueError(f"The read key scope {name!r} names no routes.")
        registered[name] = tuple(opened)
    setattr(app.state, _SCOPES_STATE, registered)


def _mounted_routes(routes: Iterable[BaseRoute]) -> Iterator[BaseRoute]:
    """The routes of every router mounted (`app.mount("/x", router)`) rather
    than included. A mounted app of its own has its own scopes, so it isn't
    one of these."""
    for context in iter_route_contexts(list(routes)):
        mount = context.original_route
        if isinstance(mount, Mount) and isinstance(mount.app, Router):
            yield from (inner.original_route for inner in iter_route_contexts(mount.app.routes))
            yield from _mounted_routes(mount.app.routes)


def _scopes_of(app: FastAPI) -> Mapping[str, tuple[_OpenRoute, ...]]:
    scopes: Mapping[str, tuple[_OpenRoute, ...]] = getattr(app.state, _SCOPES_STATE, {})
    return scopes


def scope_routes(app: FastAPI) -> dict[str, list[ScopeRoute]]:
    """The scopes an app registered, each with its routes: for an app's test
    of what a key opens, and create_read_key's own check."""
    return {
        name: list(dict.fromkeys((opened.method, opened.path) for opened in routes))
        for name, routes in _scopes_of(app).items()
    }


def scopes_of(key: ReadKey) -> list[str] | None:
    """The scopes a key was made for, or None for a key that only reads."""
    return None if key.scopes is None else list(json.loads(key.scopes))


def _matched_path(request: Request) -> str | None:
    """The path of the route this request matched, as the app declares it,
    the prefixes it was included under in it; None outside a route.

    FastAPI puts the route as its own router declares it (no prefix) in
    `scope["route"]`, and the route as served beside it. Without the second,
    this is the bare path, which `_scope_opens` compares with the served
    one: a prefixed route is then refused, never mistaken for another."""
    route = request.scope.get("route")
    served = request.scope.get("fastapi", {}).get("effective_route_context")
    if served is not None and getattr(served, "original_route", None) is route:
        route = served
    path = getattr(route, "path", None)
    return path if isinstance(path, str) else None


def _scope_opens(request: Request, names: Collection[str]) -> bool:
    """Whether one of the scopes in `names`, as the app registers them now,
    names the route this request matched, by its method."""
    registered = _scopes_of(request.app)
    route, path = request.scope.get("route"), _matched_path(request)
    return any(
        opened.route is route and opened.path == path and opened.method == request.method
        for name in names
        for opened in registered.get(name, ())
    )


def _aware(moment: datetime) -> datetime:
    # SQLite (the pytest engine) drops tzinfo on the way back; Postgres keeps it.
    return moment if moment.tzinfo is not None else moment.replace(tzinfo=timezone.utc)


async def user_for_key(request: Request, token: str, session: AsyncSession) -> User:
    """The user a read key acts as, or an HTTPException: 401 (wrong,
    revoked, a refused path, a disabled account), 403 (a good key, not a
    read, or outside its scopes or paths), 429 (too many wrong keys from
    this IP)."""
    # The path as the router matched it, and the matched route's own.
    if path_refuses_keys(request.scope["path"]) or path_refuses_keys(_matched_path(request) or ""):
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

    scopes = scopes_of(key)
    if scopes is not None:
        # Its scopes are the whole of what it opens, reads included.
        if not _scope_opens(request, scopes):
            raise HTTPException(status_code=403, detail=NOT_THIS_ROUTE)
    else:
        if request.method.upper() not in READ_METHODS:
            raise HTTPException(status_code=403, detail=READ_ONLY)
        only = only_paths_of(key)
        # scope["path"]: the path decoded once, as the router matches it.
        if only is not None and not path_is_within(request.scope["path"], only):
            raise HTTPException(status_code=403, detail=NOT_THIS_PATH)

    key_id, label = key.id, key.label
    now = datetime.now(timezone.utc)
    if key.last_used_at is None or now - _aware(key.last_used_at) >= LAST_USED_EVERY:
        key.last_used_at = now
        session.add(key)
        await session.commit()
        await session.refresh(user)

    request.state.user_id = user.id
    # The key's id, for an app that wants to tell a key's reads apart.
    request.state.read_key_id = key_id
    # Its label, which the write log names it by (audit.audit_dependency).
    request.state.read_key_label = label
    return user


async def create_read_key(
    session: AsyncSession,
    user: User,
    label: str,
    only: list[str] | None = None,
    *,
    scopes: list[str] | None = None,
    app: FastAPI | None = None,
) -> str:
    """Stores a new key's hash for `user` under `label` and returns the key,
    which is never stored or shown again. Commits. With `only`, the key
    reads those paths and the ones under them and nothing else; without,
    every path its user can. With `scopes`, names `app` registered
    (`register_scopes`), it opens those scopes' routes and nothing else, and
    may write where they do. LabelInUse when a key, revoked or not, has the
    label; ValueError for a bad label or path, an empty `only` or `scopes`,
    both at once, or a scope `app` doesn't register."""
    label = label.strip()
    if not label or len(label) > LABEL_MAX_LENGTH:
        raise ValueError(f"A label is 1 to {LABEL_MAX_LENGTH} characters.")
    only_paths: str | None = None
    if only is not None:
        paths = list(dict.fromkeys(normalize_only_path(path) for path in only))
        if not paths:
            raise ValueError("A key limited to paths needs at least one.")
        only_paths = json.dumps(paths)
    scope_names: str | None = None
    if scopes is not None:
        if only is not None:
            raise ValueError("A key is limited to paths or made for scopes, not both.")
        names = list(dict.fromkeys(scopes))
        if not names:
            raise ValueError("A key made for scopes needs at least one.")
        known = _scopes_of(app) if app is not None else {}
        for name in names:
            if name not in known:
                raise ValueError(f"The app registers no read key scope {name!r}.")
        scope_names = json.dumps(names)
        # No path at all, so code that reads only_paths and knows no scopes
        # (the app rolled back) refuses the key. Code older than only_paths
        # reads neither and lets the key read everything: revoke scoped keys,
        # or turn READ_KEYS_ENABLED off, before rolling back to it.
        only_paths = "[]"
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
            scopes=scope_names,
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
