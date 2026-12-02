"""Enable an account `disable_user` disabled: it can sign in again
(foundation_backend.accounts).

    cd backend && .venv/Scripts/python -m foundation_backend.scripts.enable_user person@example.com

Uses DATABASE_URL etc. from .env, same as the app. Exits 1 when no
account has that email.
"""

import asyncio
import sys

from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import accounts
from foundation_backend.db import engine


async def enable(email: str) -> bool | None:
    """True when enabled now, False when it wasn't disabled, None when
    there is no such account."""
    async with AsyncSession(engine) as session:
        user = await accounts.find_user(session, email)
        changed = None if user is None else await accounts.enable_user(session, user)
    await engine.dispose()
    return changed


def main() -> int:
    if len(sys.argv) != 2:
        print("usage: python -m foundation_backend.scripts.enable_user <email>", file=sys.stderr)
        return 2
    email = sys.argv[1]
    changed = asyncio.run(enable(email))
    if changed is None:
        print(f"No user with email {email}.", file=sys.stderr)
        return 1
    if changed:
        print(f"Enabled {email}: they can sign in again.")
    else:
        print(f"{email} wasn't disabled; nothing changed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
