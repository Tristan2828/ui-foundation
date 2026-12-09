"""Read keys: another app's server reading this one's API as a user
(foundation_backend.read_keys, READ_KEYS_ENABLED).

read_keys: one row per key, made by scripts.create_read_key and ended by
scripts.revoke_read_key. Only the key's sha256 is stored.

Commented in the same migration (0005's rule; scripts/check_db_comments.py).
COMMENT ON is Postgres-only, so it is skipped on any other dialect.

Revision ID: 0021
Revises: 0020
Create Date: 2026-12-08

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0021"
down_revision: Union[str, None] = "0020"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE_COMMENT = (
    "One row per read key: a key another app's server sends (Authorization: Bearer rk_...) to read this "
    "app's API as a user, GET and HEAD only. Made by python -m foundation_backend.scripts.create_read_key, "
    "ended by revoke_read_key; accepted only with READ_KEYS_ENABLED=true."
)
COLUMN_COMMENTS = {
    "id": "Primary key.",
    "user_id": "The user (users.id) the key reads as. Deleted with the user.",
    "label": "What the key is for, usually the name of the app reading with it. Unique, revoked keys included.",
    "key_hash": "sha256 of the key, hex. The key itself is never stored and can't be shown again.",
    "created_at": "When the key was made (timestamptz, UTC).",
    "last_used_at": "The last request the key was accepted on, written at most once a minute (timestamptz, UTC). Null: never used.",
    "revoked_at": "When the key was revoked (timestamptz, UTC). Null: in use.",
}


def _quote(value: str) -> str:
    # A SQL string literal: a ' inside the text is doubled, as in 0005.
    return "'" + value.replace("'", "''") + "'"


def upgrade() -> None:
    op.create_table(
        "read_keys",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("label", sa.String(length=100), nullable=False, unique=True),
        sa.Column("key_hash", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_read_keys_user_id", "read_keys", ["user_id"])
    op.create_index("ix_read_keys_key_hash", "read_keys", ["key_hash"], unique=True)
    if op.get_bind().dialect.name == "postgresql":
        op.execute(f"COMMENT ON TABLE read_keys IS {_quote(TABLE_COMMENT)}")
        for column, comment in COLUMN_COMMENTS.items():
            op.execute(f"COMMENT ON COLUMN read_keys.{column} IS {_quote(comment)}")


def downgrade() -> None:
    op.drop_index("ix_read_keys_key_hash", table_name="read_keys")
    op.drop_index("ix_read_keys_user_id", table_name="read_keys")
    op.drop_table("read_keys")
