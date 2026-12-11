"""Initial schema: categories, widgets — matches openapi.yaml's Widget
schema exactly (six Phase 4 field types) and seeds the same three
categories as src/mocks/data.ts. The demo's widgets are not part of the
chain: backend/scripts/seed_demo.py writes them to a development database.

Revision ID: 0001
Revises:
Create Date: 2026-09-16

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import ENUM as PGEnum

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# create_type=False: the type is created explicitly below (checkfirst=True,
# so re-running upgrade() after a partial failure doesn't error) — without
# this flag, create_table's own enum-creation side effect duplicates it
# ("type widgetstatus already exists"). Generic sa.Enum silently ignores
# create_type (it's not a recognized kwarg there) — this needs the
# postgres-specific ENUM class for the flag to actually take effect.
widget_status = PGEnum("draft", "active", "archived", name="widgetstatus", create_type=False)


def upgrade() -> None:
    widget_status.create(op.get_bind(), checkfirst=True)

    categories = op.create_table(
        "categories",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=100), nullable=False),
    )

    op.create_table(
        "widgets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("category_id", sa.Integer(), sa.ForeignKey("categories.id"), nullable=False),
        sa.Column("status", widget_status, nullable=False, server_default="draft"),
        sa.Column("available_from", sa.DateTime(timezone=True), nullable=False),
        sa.Column("assignee_email", sa.String(), nullable=True),
        sa.Column("price", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("description", sa.String(length=2000), nullable=False),
    )
    op.create_index("ix_widgets_category_id", "widgets", ["category_id"])
    op.create_index("ix_widgets_status", "widgets", ["status"])

    op.bulk_insert(
        categories,
        [
            {"id": 1, "name": "Electronics"},
            {"id": 2, "name": "Furniture"},
            {"id": 3, "name": "Stationery"},
        ],
    )
    # Seeded rows use explicit ids — keep the sequence in step with them.
    op.execute("SELECT setval('categories_id_seq', 3)")


def downgrade() -> None:
    op.drop_table("widgets")
    op.drop_table("categories")
    widget_status.drop(op.get_bind(), checkfirst=True)
