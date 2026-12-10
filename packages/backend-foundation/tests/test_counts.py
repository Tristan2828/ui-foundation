"""related_count and count_order (cell pattern 20): the count agrees with
its condition, is zero with no related rows, works as a column property and
in a join through a link table, and sorts as a number with a stable
tiebreak."""

from collections.abc import AsyncGenerator

import pytest_asyncio
from sqlalchemy import inspect
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import column_property
from sqlalchemy.pool import StaticPool
from sqlmodel import Field, SQLModel, col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend.counts import count_order, related_count


class CountProject(SQLModel, table=True):
    __tablename__ = "count_projects"
    id: int | None = Field(default=None, primary_key=True)
    name: str


class CountTask(SQLModel, table=True):
    __tablename__ = "count_tasks"
    id: int | None = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="count_projects.id", index=True)
    done: bool = False


class CountTag(SQLModel, table=True):
    __tablename__ = "count_tags"
    id: int | None = Field(default=None, primary_key=True)
    name: str


class CountTaskTag(SQLModel, table=True):
    __tablename__ = "count_task_tags"
    task_id: int = Field(foreign_key="count_tasks.id", primary_key=True)
    tag_id: int = Field(foreign_key="count_tags.id", primary_key=True)


OPEN_TASK_COUNT = related_count(CountTask, CountTask.project_id, CountProject.id, col(CountTask.done).is_(False))
inspect(CountProject).add_property("open_task_count", column_property(OPEN_TASK_COUNT))
# Through a link table, counting only the tasks still open.
OPEN_TAGGED_COUNT = related_count(
    CountTaskTag,
    CountTaskTag.tag_id,
    CountTag.id,
    col(CountTask.done).is_(False),
    joins=((CountTask, col(CountTask.id) == CountTaskTag.task_id),),
)


@pytest_asyncio.fixture
async def db() -> AsyncGenerator[AsyncSession, None]:
    engine = create_async_engine("sqlite+aiosqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    async with AsyncSession(engine) as session:
        session.add_all(
            [
                CountProject(id=1, name="Kitchen"),
                CountProject(id=2, name="Garden"),
                CountProject(id=3, name="Taxes"),
                CountProject(id=4, name="Attic"),
                CountTag(id=1, name="Outside"),
                CountTag(id=2, name="Paperwork"),
            ]
        )
        await session.commit()
        # Kitchen: 3 open, 1 done. Garden: 1 open. Taxes: none. Attic: 1 open (ties Garden).
        for task_id, project_id, done in [(1, 1, False), (2, 1, False), (3, 1, False), (4, 1, True), (5, 2, False), (6, 4, False), (7, 2, True)]:
            session.add(CountTask(id=task_id, project_id=project_id, done=done))
        await session.commit()
        session.add_all([CountTaskTag(task_id=5, tag_id=1), CountTaskTag(task_id=7, tag_id=1), CountTaskTag(task_id=6, tag_id=1)])
        await session.commit()
        yield session
    await engine.dispose()


async def test_counts_only_the_rows_that_meet_the_condition(db: AsyncSession) -> None:
    rows = (await db.exec(select(CountProject.name, OPEN_TASK_COUNT).order_by(col(CountProject.id)))).all()
    assert [tuple(row) for row in rows] == [("Kitchen", 3), ("Garden", 1), ("Taxes", 0), ("Attic", 1)]


async def test_loads_as_a_column_property(db: AsyncSession) -> None:
    kitchen = (await db.exec(select(CountProject).where(CountProject.id == 1))).one()
    assert kitchen.open_task_count == 3  # type: ignore[attr-defined]


async def test_counts_through_a_link_table(db: AsyncSession) -> None:
    rows = (await db.exec(select(CountTag.name, OPEN_TAGGED_COUNT).order_by(col(CountTag.id)))).all()
    # Outside: tasks 5 and 6 open, 7 done.
    assert [tuple(row) for row in rows] == [("Outside", 2), ("Paperwork", 0)]


async def test_filters_on_the_count(db: AsyncSession) -> None:
    names = (await db.exec(select(CountProject.name).where(OPEN_TASK_COUNT > 0).order_by(col(CountProject.id)))).all()
    assert list(names) == ["Kitchen", "Garden", "Attic"]


async def test_sorts_as_a_number_with_the_tiebreak_ascending(db: AsyncSession) -> None:
    down = select(CountProject.name).order_by(*count_order(OPEN_TASK_COUNT, CountProject.name, CountProject.id, descending=True))
    # Garden and Attic tie at 1: by name, ascending, in either direction.
    assert list((await db.exec(down)).all()) == ["Kitchen", "Attic", "Garden", "Taxes"]
    up = select(CountProject.name).order_by(*count_order(OPEN_TASK_COUNT, CountProject.name, CountProject.id))
    assert list((await db.exec(up)).all()) == ["Taxes", "Attic", "Garden", "Kitchen"]
