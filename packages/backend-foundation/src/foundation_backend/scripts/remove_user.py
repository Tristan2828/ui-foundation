"""Remove an account and the package's rows of it, once nothing else
references it (foundation_backend.accounts.remove_user). Disabling
(`disable_user`) is the usual way to retire one; this is for when the
person's rows should go too.

    cd backend && .venv/Scripts/python -m foundation_backend.scripts.remove_user person@example.com

The app's own rows are the app's: it registers a handler with
`accounts.register_user_removal` that reassigns, anonymises or deletes
them. This imports the app's `app.main` first (when there is one, from
the working directory), so a handler registered in any module `main.py`
imports is found; `--import <module>` (repeatable) names others instead.
While a row still references the account it refuses, changes nothing,
and lists the tables (exit 1). Exits 1 when no account has that email.

Uses DATABASE_URL etc. from .env, same as the app.
"""

import argparse
import asyncio
import importlib
import importlib.util
import os
import sys

from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import accounts
from foundation_backend.db import engine

DEFAULT_MODULE = "app.main"


def import_handlers(modules: list[str]) -> list[str]:
    """Imports the modules that register removal handlers; returns the ones
    imported. With none named, `app.main` if it can be found."""
    if not modules:
        if os.getcwd() not in sys.path:
            sys.path.insert(0, os.getcwd())
        try:
            found = importlib.util.find_spec(DEFAULT_MODULE) is not None
        except ModuleNotFoundError:
            found = False
        modules = [DEFAULT_MODULE] if found else []
    for name in modules:
        importlib.import_module(name)
    return modules


async def remove(email: str) -> str | None:
    """None when removed; otherwise why not."""
    try:
        async with AsyncSession(engine) as session:
            user = await accounts.find_user(session, email)
            if user is None:
                return f"No user with email {email}."
            try:
                await accounts.remove_user(session, user)
            except accounts.StillReferenced as refused:
                lines = "\n".join(f"  {reference}" for reference in refused.references)
                return (
                    f"Not removed: rows still reference {email}, so nothing changed.\n{lines}\n"
                    "Register a handler (foundation_backend.accounts.register_user_removal) that "
                    "reassigns, anonymises or deletes them, or disable the account instead "
                    "(foundation_backend.scripts.disable_user)."
                )
    finally:
        await engine.dispose()
    return None


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m foundation_backend.scripts.remove_user")
    parser.add_argument("email")
    parser.add_argument(
        "--import",
        dest="modules",
        action="append",
        default=[],
        metavar="MODULE",
        help=f"a module that registers removal handlers (default: {DEFAULT_MODULE}, when found)",
    )
    args = parser.parse_args(argv)
    imported = import_handlers(args.modules)
    handlers = len(accounts.removal_handlers())
    print(f"Imported {', '.join(imported) or 'no app module'}: {handlers} removal handler{'s' if handlers != 1 else ''}.")
    problem = asyncio.run(remove(args.email))
    if problem is not None:
        print(problem, file=sys.stderr)
        return 1
    print(f"Removed {args.email} and their sessions, connections and devices.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
