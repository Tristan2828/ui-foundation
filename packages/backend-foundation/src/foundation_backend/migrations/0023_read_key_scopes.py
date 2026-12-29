"""Keys that may write, for named routes only: read_keys.scopes
(foundation_backend.read_keys, `create_read_key --scope <name>`), and
audit_log.read_key, which key a logged write was made with
(foundation_backend.audit).

scopes is a JSON array of strings in text, as only_paths is: the scopes,
named in the app's code, whose routes the key opens. Null: the key only
reads. Every existing key gets null, so it reads as it did. A key made for
scopes holds an empty only_paths, so ui-foundation-backend 6.76.0 or later
refuses it everywhere, as it does on this table after its downgrade. An
older release doesn't read only_paths and lets the key read everything:
before rolling back that far, revoke scoped keys or set
READ_KEYS_ENABLED=false. read_key holds the key's label, never the key.

An app without the read_keys table (it never turned read keys on) takes
out the lines that name read_keys and keeps audit_log's.

Commented in the same migration (0005's rule; scripts/check_db_comments.py).
COMMENT ON is Postgres-only, so it is skipped on any other dialect.

Revision ID: 0023
Revises: 0022
Create Date: 2026-12-29

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0023"
down_revision: Union[str, None] = "0022"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# (table, column): the comment after this revision, and before it (None: a
# column this revision adds).
COMMENTS: dict[tuple[str, str], tuple[str, str | None]] = {
    ("audit_log", "read_key"): (
        "The label of the key another app's server made the change with (read_keys.label), never the key itself; "
        "kept after the key is revoked or gone. Null: made without a key.",
        None,
    ),
    ("audit_log", "client_id"): (
        "The chat that made the change (oauth_clients.client_id, kept after the chat is gone). "
        "Null: made in the app itself, by the person signed in, or with a key (read_key).",
        "The chat that made the change (oauth_clients.client_id, kept after the chat is gone). "
        "Null: made in the app itself, by the person signed in.",
    ),
    ("read_keys", "scopes"): (
        "The scopes the key was made for, by the names the app's code registers, as a JSON array of strings, "
        "e.g. [\"notes\"]: the key opens the routes they name, writes included, and any other route is a 403. "
        "Set by create_read_key --scope. Null: the key only reads.",
        None,
    ),
    ("read_keys", "only_paths"): (
        "The paths the key may read, and those under them by whole segments, as a JSON array of strings, "
        "e.g. [\"/api/media/shows\"]; any other path is a 403 for the key. Set by create_read_key --only. "
        "Null: the key reads every path its user can. [] for a key made for scopes (scopes decides).",
        "The paths the key may read, and those under them by whole segments, as a JSON array of strings, "
        "e.g. [\"/api/media/shows\"]; any other path is a 403 for the key. Set by create_read_key --only. "
        "Null: the key reads every path its user can.",
    ),
}


def _quote(value: str) -> str:
    # A SQL string literal: a ' inside the text is doubled, as in 0005.
    return "'" + value.replace("'", "''") + "'"


def _comment(which: int) -> None:
    if op.get_bind().dialect.name != "postgresql":
        return
    for (table, column), comments in COMMENTS.items():
        text = comments[which]
        if text is not None:
            op.execute(f"COMMENT ON COLUMN {table}.{column} IS {_quote(text)}")


def upgrade() -> None:
    op.add_column("audit_log", sa.Column("read_key", sa.String(length=100), nullable=True))
    op.add_column("read_keys", sa.Column("scopes", sa.Text(), nullable=True))
    _comment(0)


def downgrade() -> None:
    op.drop_column("read_keys", "scopes")
    op.drop_column("audit_log", "read_key")
    _comment(1)
