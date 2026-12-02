"""A disabled account: users.disabled_at.

When the account was disabled (python -m foundation_backend.scripts.disable_user),
or null while it can sign in. A disabled account's sign-in answers as a
wrong password does, its sessions and AI chats' connections end, and its
reminders stop (foundation_backend.accounts). Its rows stay.

Commented in the same migration (0005's rule; scripts/check_db_comments.py).
COMMENT ON is Postgres-only, so it is skipped on any other dialect.

Revision ID: 0020
Revises: 0019
Create Date: 2026-12-01

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0020"
down_revision: Union[str, None] = "0019"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COMMENT = (
    "When the account was disabled (timestamptz, UTC; scripts.disable_user). Null: it can sign in. "
    "A disabled account can't sign in and its sessions are ended; its rows stay."
)


def _quote(value: str) -> str:
    # A SQL string literal: a ' inside the text is doubled, as in 0005.
    return "'" + value.replace("'", "''") + "'"


def upgrade() -> None:
    op.add_column("users", sa.Column("disabled_at", sa.DateTime(timezone=True), nullable=True))
    if op.get_bind().dialect.name == "postgresql":
        op.execute(f"COMMENT ON COLUMN users.disabled_at IS {_quote(COMMENT)}")


def downgrade() -> None:
    op.drop_column("users", "disabled_at")
