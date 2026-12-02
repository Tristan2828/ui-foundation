"""Disable an account: it can't sign in, and its sessions, AI chats'
connections and reminders stop (foundation_backend.accounts). Its rows
stay. `enable_user` undoes it.

    cd backend && .venv/Scripts/python -m foundation_backend.scripts.disable_user person@example.com

Uses DATABASE_URL etc. from .env, same as the app. Exits 1 when no
account has that email.
"""

import asyncio
import sys

from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import accounts
from foundation_backend.db import engine


async def disable(email: str) -> bool | None:
    """True when disabled now, False when it already was, None when there
    is no such account."""
    async with AsyncSession(engine) as session:
        user = await accounts.find_user(session, email)
        changed = None if user is None else await accounts.disable_user(session, user)
    await engine.dispose()
    return changed


def main() -> int:
    if len(sys.argv) != 2:
        print("usage: python -m foundation_backend.scripts.disable_user <email>", file=sys.stderr)
        return 2
    email = sys.argv[1]
    changed = asyncio.run(disable(email))
    if changed is None:
        print(f"No user with email {email}.", file=sys.stderr)
        return 1
    if changed:
        print(f"Disabled {email}: they can't sign in, and their sessions and AI chats' connections were ended.")
    else:
        print(f"{email} was already disabled; nothing changed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
