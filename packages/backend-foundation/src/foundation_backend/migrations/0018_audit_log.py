"""The audit log takes an app's own writes: mcp_audit_log becomes audit_log.

The table AI chats' writes were logged in is renamed, and its client_id
may now be null: a null means the write was made in the app itself, by the
person signed in (foundation_backend.audit). Every row is kept. A new index
on (entity, record_id, id) reads one record's history. The comments are
restated for both sources.

The model reads audit_log, so this runs before the version that has it
serves (a chat's write fails on the old name).

Commented in the same migration (0005's rule; scripts/check_db_comments.py).
COMMENT ON, and renaming the primary key's index and the id sequence, are
Postgres-only, so they are skipped on any other dialect.

Revision ID: 0018
Revises: 0017
Create Date: 2026-12-06

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0018"
down_revision: Union[str, None] = "0017"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE_COMMENT = (
    "Every record a person or an AI chat created, changed, deleted or restored: who, when, which chat if one, "
    "and the fields before and after. Written by the app in the same transaction as the write (a chat's own "
    "record: just after it). Never pruned."
)
COLUMN_COMMENTS = {
    "id": "Primary key.",
    "user_id": "The user who made the change, or whom the chat acted as (users.id). Not a foreign key: the log outlives the account.",
    "client_id": (
        "The chat that made the change (oauth_clients.client_id, kept after the chat is gone). "
        "Null: made in the app itself, by the person signed in."
    ),
    "action": "'create', 'update', 'delete' or 'restore'.",
    "entity": "The entity's URL name, e.g. 'widgets'.",
    "record_id": "The record's id.",
    "at": "When the write happened (UTC).",
    "before": (
        "JSON object of the changed fields as they were, named as the API names them; null for a create. "
        "A delete or restore holds the whole record."
    ),
    "after": (
        "JSON object of the changed fields as they are now (every field for a create). "
        "A delete or restore holds the whole record."
    ),
}

OLD_TABLE_COMMENT = (
    "Every record an AI chat created or changed through MCP: who, when, which chat, and the "
    "fields before and after. Written by the app; never pruned."
)


def _quote(value: str) -> str:
    # A SQL string literal: a ' inside the text is doubled, as in 0005.
    return "'" + value.replace("'", "''") + "'"


def upgrade() -> None:
    postgres = op.get_bind().dialect.name == "postgresql"
    op.drop_index("ix_mcp_audit_log_user_id", table_name="mcp_audit_log")
    op.rename_table("mcp_audit_log", "audit_log")
    if postgres:
        op.execute("ALTER INDEX IF EXISTS mcp_audit_log_pkey RENAME TO audit_log_pkey")
        op.execute("ALTER SEQUENCE IF EXISTS mcp_audit_log_id_seq RENAME TO audit_log_id_seq")
    op.create_index("ix_audit_log_user_id", "audit_log", ["user_id"])
    with op.batch_alter_table("audit_log") as batch:
        batch.alter_column("client_id", existing_type=sa.String(length=64), nullable=True)
    op.create_index("ix_audit_log_entity_record", "audit_log", ["entity", "record_id", "id"])
    if postgres:
        op.execute(f"COMMENT ON TABLE audit_log IS {_quote(TABLE_COMMENT)}")
        for column, comment in COLUMN_COMMENTS.items():
            op.execute(f"COMMENT ON COLUMN audit_log.{column} IS {_quote(comment)}")


def downgrade() -> None:
    postgres = op.get_bind().dialect.name == "postgresql"
    op.drop_index("ix_audit_log_entity_record", table_name="audit_log")
    # The app's own rows are kept: '' marks them, as no chat has that id.
    op.execute("UPDATE audit_log SET client_id = '' WHERE client_id IS NULL")
    with op.batch_alter_table("audit_log") as batch:
        batch.alter_column("client_id", existing_type=sa.String(length=64), nullable=False)
    op.drop_index("ix_audit_log_user_id", table_name="audit_log")
    if postgres:
        op.execute("ALTER SEQUENCE IF EXISTS audit_log_id_seq RENAME TO mcp_audit_log_id_seq")
        op.execute("ALTER INDEX IF EXISTS audit_log_pkey RENAME TO mcp_audit_log_pkey")
    op.rename_table("audit_log", "mcp_audit_log")
    op.create_index("ix_mcp_audit_log_user_id", "mcp_audit_log", ["user_id"])
    if postgres:
        op.execute(f"COMMENT ON TABLE mcp_audit_log IS {_quote(OLD_TABLE_COMMENT)}")
