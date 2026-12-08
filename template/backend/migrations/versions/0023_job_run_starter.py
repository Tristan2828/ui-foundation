"""Who started a job's run, and with which parameters: job_runs.user_id
and job_runs.params.

user_id is the users.id of the signed-in person whose POST
/api/jobs/{name}/run started the run (or whom the app's code named in
start_job); null for a scheduled run, a skipped one, or one started from
code with no user. Not a foreign key, as audit_log.user_id isn't: the run
outlives the account. No index: runs are few and read by job.

params is the run's checked parameters as a JSON object in text, as
audit_log's before and after are, so SQLite and Postgres store it alike.
A scheduled run records its defaults; a job that takes none, and a
skipped run, null. Every existing row gets null in both.

Commented in the same migration (0005's rule; scripts/check_db_comments.py).
COMMENT ON is Postgres-only, so it is skipped on any other dialect.

Revision ID: 0023
Revises: 0022
Create Date: 2026-12-07

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0023"
down_revision: Union[str, None] = "0022"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COMMENTS = {
    "user_id": (
        "The users.id of the signed-in person whose POST /api/jobs/{name}/run started the run. "
        "Null for a scheduled run, a skipped one, or one started from code with no user. "
        "Not a foreign key: the run outlives the account."
    ),
    "params": (
        "The run's checked parameters as a JSON object, e.g. {\"scope\": \"all\"}; a scheduled run's are "
        "the job's defaults. Null for a job that takes none, or a skipped run."
    ),
}


def _quote(value: str) -> str:
    # A SQL string literal: a ' inside the text is doubled, as in 0005.
    return "'" + value.replace("'", "''") + "'"


def upgrade() -> None:
    op.add_column("job_runs", sa.Column("user_id", sa.Integer(), nullable=True))
    op.add_column("job_runs", sa.Column("params", sa.Text(), nullable=True))
    if op.get_bind().dialect.name == "postgresql":
        for column, comment in COMMENTS.items():
            op.execute(f"COMMENT ON COLUMN job_runs.{column} IS {_quote(comment)}")


def downgrade() -> None:
    op.drop_column("job_runs", "params")
    op.drop_column("job_runs", "user_id")
