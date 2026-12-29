"""Make a read key: another app's server sends it to read this app's API as
the account with this email, GET and HEAD only, or with `--scope` to call
the routes a scope of the app names (foundation_backend.read_keys).
Prints the key once; only its hash is stored, so it can't be shown again.

    cd backend && .venv/Scripts/python -m foundation_backend.scripts.create_read_key person@example.com "Reading app"
    cd backend && .venv/Scripts/python -m foundation_backend.scripts.create_read_key person@example.com "Reading app" --only /api/media/shows
    cd backend && .venv/Scripts/python -m foundation_backend.scripts.create_read_key person@example.com "Notes app" --scope notes

The label says what the key is for, and is what `revoke_read_key` ends it
by; a label already used (by a key in use or revoked) is refused. Each
`--only <path>` limits the key to that path and the ones under it, by whole
segments; with none, the key reads every path the account can. Each
`--scope <name>` makes the key open that scope's routes, writes included,
and nothing else; the app names its scopes in code
(`read_keys.register_scopes`), so the app is loaded from `--app`
(app.main:app) to check the name. Not with `--only`. The app
accepts the key only with READ_KEYS_ENABLED=true. Uses DATABASE_URL etc.
from .env, same as the app. Exits 1 when no account has that email, the
account is disabled, the label is taken, a path isn't one or the app has no such scope; 2 on a usage
error.
"""

import argparse
import asyncio
import importlib
import sys

from fastapi import FastAPI
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import accounts, config
from foundation_backend.db import engine
from foundation_backend.read_keys import LabelInUse, create_read_key, scope_routes


def load_app(target: str) -> FastAPI:
    """The app at `module:name`, or ValueError. Loading it doesn't start it."""
    module, _, name = target.partition(":")
    try:
        app = getattr(importlib.import_module(module), name)
    except (ImportError, AttributeError, ValueError) as error:
        raise ValueError(f"Couldn't load the app {target!r}: {error}") from error
    if not isinstance(app, FastAPI):
        raise ValueError(f"{target!r} isn't a FastAPI app.")
    return app


async def create(
    email: str, label: str, only: list[str] | None = None, scopes: list[str] | None = None, app: FastAPI | None = None
) -> str:
    """The new key, or raises LookupError (no such account, or disabled),
    LabelInUse or ValueError (a label too long or empty, a path that isn't
    one, a scope the app doesn't register)."""
    try:
        async with AsyncSession(engine) as session:
            user = await accounts.find_user(session, email)
            if user is None or user.disabled_at is not None:
                raise LookupError(email)
            return await create_read_key(session, user, label, only, scopes=scopes, app=app)
    finally:
        await engine.dispose()


def main() -> int:
    parser = argparse.ArgumentParser(prog="python -m foundation_backend.scripts.create_read_key")
    parser.add_argument("email")
    parser.add_argument("label")
    parser.add_argument(
        "--only",
        action="append",
        metavar="PATH",
        help="a path the key may read, with the ones under it (repeatable); with none, every path",
    )
    parser.add_argument(
        "--scope",
        action="append",
        metavar="NAME",
        help="a scope the app registers, whose routes the key opens, writes included, and no others (repeatable)",
    )
    parser.add_argument("--app", default="app.main:app", metavar="MODULE:NAME", help="the app, read only with --scope")
    try:
        args = parser.parse_args()
    except SystemExit as exit:
        return int(exit.code or 0)
    email, label, only, scopes = args.email, args.label, args.only, args.scope
    try:
        app = load_app(args.app) if scopes else None
        key = asyncio.run(create(email, label, only, scopes, app))
    except LookupError:
        print(f"No account in use with email {email}.", file=sys.stderr)
        return 1
    except LabelInUse:
        print(f"A read key labelled {label!r} exists already; choose another label.", file=sys.stderr)
        return 1
    except ValueError as error:
        print(str(error), file=sys.stderr)
        return 1
    print(f"Read key {label!r} for {email}. It is shown only now; keep it where the reading app's settings are:")
    print(key)
    if only:
        print("It reads only: " + ", ".join(only), file=sys.stderr)
    if scopes and app is not None:
        opened = scope_routes(app)
        print("It opens only:", file=sys.stderr)
        for method, path in dict.fromkeys(route for name in scopes for route in opened[name]):
            print(f"  {method} {path}", file=sys.stderr)
    if not config.READ_KEYS_ENABLED:
        print("This app doesn't accept read keys until READ_KEYS_ENABLED=true.", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
