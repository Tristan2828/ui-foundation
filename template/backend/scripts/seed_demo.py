"""The Widgets demo's rows, for a development database only.

The same three widgets as src/mocks/data.ts, with their tags, extra
categories, checklist items and pairings, so the real backend and MSW show
the same demo. They belong to the seeded dev user (migration 0002,
SEED_USER_EMAIL), and are written only while that user has no widgets, so
running this again does nothing.

Not a migration: an app's migration chain runs in production too, and demo
rows don't belong there. backend/scripts/dev.sh and
scripts/check-backend-live.sh run it after `alembic upgrade head`. Reads
DATABASE_URL like the app does. Refuses with APP_ENV=production.

    cd backend && .venv/Scripts/python scripts/seed_demo.py
"""

import asyncio
import sys
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.ext.asyncio import create_async_engine
from sqlmodel import func, select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.config import APP_ENV, DATABASE_URL, SEED_USER_EMAIL, database_connect_args
from app.models import (
    User,
    Widget,
    WidgetChecklistItem,
    WidgetExtraCategoryLink,
    WidgetPairing,
    WidgetStatus,
    WidgetTag,
    WidgetTagLink,
)


def demo_widgets(owner_id: int) -> list[Widget]:
    """The demo's widgets, each with its rows in the other widget tables."""
    return [
        Widget(
            name="Wireless Mouse",
            category_id=1,
            status=WidgetStatus.active,
            available_from=datetime(2026, 1, 15, tzinfo=timezone.utc),
            assignee_email="alice@example.com",
            price=Decimal("24.99"),
            description="A basic wireless mouse with a 2.4GHz USB receiver.",
            owner_id=owner_id,
            tag_links=[WidgetTagLink(tag=WidgetTag.fragile)],
            extra_category_links=[WidgetExtraCategoryLink(category_id=3)],
            checklist_items=[
                WidgetChecklistItem(position=0, text="Charge the battery", done=True),
                WidgetChecklistItem(position=1, text="Pair the receiver", done=False),
            ],
            pairing_items=[
                WidgetPairing(position=0, category_id=3, note="Desk sets"),
                WidgetPairing(position=1, category_id=2, note=""),
            ],
        ),
        Widget(
            name="Standing Desk",
            category_id=2,
            status=WidgetStatus.draft,
            available_from=datetime(2026, 3, 1, tzinfo=timezone.utc),
            assignee_email=None,
            price=Decimal("349.00"),
            description="Electric height-adjustable desk, 120x60cm top.",
            owner_id=owner_id,
            tag_links=[WidgetTagLink(tag=WidgetTag.bulky), WidgetTagLink(tag=WidgetTag.featured)],
            extra_category_links=[WidgetExtraCategoryLink(category_id=1), WidgetExtraCategoryLink(category_id=3)],
        ),
        Widget(
            name="Fountain Pen",
            category_id=3,
            status=WidgetStatus.archived,
            available_from=datetime(2025, 6, 1, tzinfo=timezone.utc),
            assignee_email="bob@example.com",
            price=Decimal("12.50"),
            description="Fine-nib fountain pen, discontinued.",
            owner_id=owner_id,
        ),
    ]


async def seed(session: AsyncSession) -> str:
    """Writes the demo for the seeded user, if they have no widgets yet. Says what it did."""
    email = SEED_USER_EMAIL.lower()
    owner = (await session.exec(select(User).where(User.email == email))).first()
    if owner is None or owner.id is None:
        return f"no user {email} (migration 0002 seeds one); nothing written"
    count = (await session.exec(select(func.count()).select_from(Widget).where(Widget.owner_id == owner.id))).one()
    if count:
        return f"{email} already has {count} widget(s); nothing written"
    widgets = demo_widgets(owner.id)
    session.add_all(widgets)
    await session.commit()
    return f"wrote {len(widgets)} demo widgets for {email}"


async def main() -> int:
    if APP_ENV == "production":
        print("seed_demo: APP_ENV is production; the demo is for a development database", file=sys.stderr)
        return 1
    engine = create_async_engine(DATABASE_URL, connect_args=database_connect_args())
    try:
        async with AsyncSession(engine) as session:
            print(f"seed_demo: {await seed(session)}")
    finally:
        await engine.dispose()
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
