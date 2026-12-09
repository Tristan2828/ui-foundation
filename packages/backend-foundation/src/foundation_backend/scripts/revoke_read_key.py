"""End a read key (foundation_backend.read_keys): from now on it is refused
as an unknown key is. Its row stays, revoked, so its label isn't reused.

    cd backend && .venv/Scripts/python -m foundation_backend.scripts.revoke_read_key "Reading app"

Uses DATABASE_URL etc. from .env, same as the app. Exits 1 when no key in
use has that label.
"""

import asyncio
import sys

from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend.db import engine
from foundation_backend.read_keys import revoke_read_key


async def revoke(label: str) -> bool:
    try:
        async with AsyncSession(engine) as session:
            return await revoke_read_key(session, label)
    finally:
        await engine.dispose()


def main() -> int:
    if len(sys.argv) != 2:
        print("usage: python -m foundation_backend.scripts.revoke_read_key <label>", file=sys.stderr)
        return 2
    label = sys.argv[1]
    if not asyncio.run(revoke(label)):
        print(f"No read key in use is labelled {label!r}.", file=sys.stderr)
        return 1
    print(f"Revoked read key {label!r}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
