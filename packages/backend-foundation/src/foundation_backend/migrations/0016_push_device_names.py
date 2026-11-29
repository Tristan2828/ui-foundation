"""A push device's name: push_subscriptions.name.

What the settings page calls each device that gets notifications. A new
subscription is named from its user agent ("iPhone, Home Screen app",
"Windows, Chrome": foundation_backend.push.device_name), and the user can
rename it (PATCH /api/push/subscriptions/{id}). Rows saved before this
have none ("Unknown device") until the device subscribes again or is
renamed. created_at's comment changes too: subscribing again now keeps it,
so it is when the device was first added.

Commented in the same migration (0005's rule; scripts/check_db_comments.py).
COMMENT ON is Postgres-only, so it is skipped on any other dialect.

Revision ID: 0016
Revises: 0015
Create Date: 2026-11-28

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0016"
down_revision: Union[str, None] = "0015"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COLUMN_COMMENTS = {
    "name": (
        "What the device is called on the settings page: from its user agent when it subscribed "
        "('iPhone, Home Screen app'), or as the user renamed it. Null: subscribed before names, "
        "shown as 'Unknown device'."
    ),
    "created_at": "When the device was first added (timestamptz, UTC). Subscribing again keeps it.",
}
# created_at's comment before this revision, put back by downgrade().
OLD_CREATED_AT = "When the device was subscribed, or last subscribed again (timestamptz, UTC)."


def _quote(value: str) -> str:
    # A SQL string literal: a ' inside the text is doubled, as in 0005.
    return "'" + value.replace("'", "''") + "'"


def upgrade() -> None:
    op.add_column("push_subscriptions", sa.Column("name", sa.String(length=60), nullable=True))
    if op.get_bind().dialect.name == "postgresql":
        for column, comment in COLUMN_COMMENTS.items():
            op.execute(f"COMMENT ON COLUMN push_subscriptions.{column} IS {_quote(comment)}")


def downgrade() -> None:
    op.drop_column("push_subscriptions", "name")
    if op.get_bind().dialect.name == "postgresql":
        op.execute(f"COMMENT ON COLUMN push_subscriptions.created_at IS {_quote(OLD_CREATED_AT)}")
