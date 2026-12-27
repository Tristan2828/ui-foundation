"""Read keys limited to paths: read_keys.only_paths
(foundation_backend.read_keys, `create_read_key --only <path>`).

only_paths is a JSON array of strings in text, as job_runs.params is, so
SQLite and Postgres store it alike: the paths a key may read, and the ones
under them by whole segments. Null: the key reads every path its user can.
Every existing key gets null, so it reads as it did.

Commented in the same migration (0005's rule; scripts/check_db_comments.py).
COMMENT ON is Postgres-only, so it is skipped on any other dialect.

Revision ID: 0022
Revises: 0021
Create Date: 2026-12-26

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0022"
down_revision: Union[str, None] = "0021"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COMMENT = (
    "The paths the key may read, and those under them by whole segments, as a JSON array of strings, "
    "e.g. [\"/api/media/shows\"]; any other path is a 403 for the key. Set by create_read_key --only. "
    "Null: the key reads every path its user can."
)


def _quote(value: str) -> str:
    # A SQL string literal: a ' inside the text is doubled, as in 0005.
    return "'" + value.replace("'", "''") + "'"


def upgrade() -> None:
    op.add_column("read_keys", sa.Column("only_paths", sa.Text(), nullable=True))
    if op.get_bind().dialect.name == "postgresql":
        op.execute(f"COMMENT ON COLUMN read_keys.only_paths IS {_quote(COMMENT)}")


def downgrade() -> None:
    op.drop_column("read_keys", "only_paths")
