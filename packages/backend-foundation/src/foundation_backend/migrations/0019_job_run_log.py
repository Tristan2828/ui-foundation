"""A job's log: job_runs.log.

The lines a run logged with foundation_backend.jobs.log, oldest first,
joined by newlines, at most 2,000 (and one more line saying how many were
dropped). Null when the run logged none. Every existing row gets null.

Commented in the same migration (0005's rule; scripts/check_db_comments.py).
COMMENT ON is Postgres-only, so it is skipped on any other dialect.

Revision ID: 0019
Revises: 0018
Create Date: 2026-12-06

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0019"
down_revision: Union[str, None] = "0018"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COMMENT = (
    "The lines the run logged with jobs.log, oldest first, one per line, at most 2,000. "
    "Null when it logged none."
)


def _quote(value: str) -> str:
    # A SQL string literal: a ' inside the text is doubled, as in 0005.
    return "'" + value.replace("'", "''") + "'"


def upgrade() -> None:
    op.add_column("job_runs", sa.Column("log", sa.Text(), nullable=True))
    if op.get_bind().dialect.name == "postgresql":
        op.execute(f"COMMENT ON COLUMN job_runs.log IS {_quote(COMMENT)}")


def downgrade() -> None:
    op.drop_column("job_runs", "log")
