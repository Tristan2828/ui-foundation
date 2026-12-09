"""Make a read key: another app's server sends it to read this app's API as
the account with this email, GET and HEAD only (foundation_backend.read_keys).
Prints the key once; only its hash is stored, so it can't be shown again.

    cd backend && .venv/Scripts/python -m foundation_backend.scripts.create_read_key person@example.com "Reading app"

The label says what the key is for, and is what `revoke_read_key` ends it
by; a label already used (by a key in use or revoked) is refused. The app
accepts the key only with READ_KEYS_ENABLED=true. Uses DATABASE_URL etc.
from .env, same as the app. Exits 1 when no account has that email, the
account is disabled, or the label is taken.
"""

import asyncio
import sys

from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import accounts, config
from foundation_backend.db import engine
from foundation_backend.read_keys import LabelInUse, create_read_key


async def create(email: str, label: str) -> str:
    """The new key, or raises LookupError (no such account, or disabled),
    LabelInUse or ValueError (a label too long or empty)."""
    try:
        async with AsyncSession(engine) as session:
            user = await accounts.find_user(session, email)
            if user is None or user.disabled_at is not None:
                raise LookupError(email)
            return await create_read_key(session, user, label)
    finally:
        await engine.dispose()


def main() -> int:
    if len(sys.argv) != 3:
        print("usage: python -m foundation_backend.scripts.create_read_key <email> <label>", file=sys.stderr)
        return 2
    email, label = sys.argv[1], sys.argv[2]
    try:
        key = asyncio.run(create(email, label))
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
    if not config.READ_KEYS_ENABLED:
        print("This app doesn't accept read keys until READ_KEYS_ENABLED=true.", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
