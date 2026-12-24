#!/usr/bin/env python
"""Scheduled jobs on real Postgres (scripts/check-backend-postgres.sh runs it
after `alembic upgrade head`, against the throwaway database).

pytest runs on SQLite, where the only lock is the process's own. This checks
what only Postgres has: the advisory lock holds across connections (as it
would across processes), the "ran less than `every` ago" check reads
job_runs' timestamps back correctly, old runs are trimmed, and a pooled
connection the server ended is replaced, not failed on.

Usage: check_jobs_live.py   (DATABASE_URL names the database)
"""

import asyncio
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool
from sqlmodel import col, delete, select
from sqlmodel.ext.asyncio.session import AsyncSession

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from foundation_backend import jobs  # noqa: E402
from foundation_backend.config import DATABASE_URL, database_connect_args  # noqa: E402
from foundation_backend.db import engine  # noqa: E402
from foundation_backend.models import JobRunRecord  # noqa: E402

NAME = "live-check"


def check(condition: bool, message: str) -> None:
    if not condition:
        print(f"check-jobs-live: {message}", file=sys.stderr)
        raise SystemExit(1)


async def runs() -> list[JobRunRecord]:
    async with AsyncSession(engine) as session:
        result = await session.exec(
            select(JobRunRecord).where(col(JobRunRecord.job) == NAME).order_by(col(JobRunRecord.id))
        )
        return list(result.all())


async def check_dead_pooled_connection() -> None:
    """Connections the server ended while they sat in the pool (a restart does
    the same to every one) don't fail the next query: the pool tests each
    first and opens a new one."""
    async with engine.connect() as first, engine.connect() as second:
        held = {
            (await first.execute(text("SELECT pg_backend_pid()"))).scalar_one(),
            (await second.execute(text("SELECT pg_backend_pid()"))).scalar_one(),
        }
    # Both are back in the pool now. End every backend this engine holds,
    # from a connection of another engine (the pool is first-in, first-out,
    # so ending one wouldn't be the one the next query takes).
    killer = create_async_engine(DATABASE_URL, connect_args=database_connect_args(), poolclass=NullPool)
    try:
        async with killer.connect() as other:
            for pid in held:
                ended = (await other.execute(text("SELECT pg_terminate_backend(:pid)"), {"pid": pid})).scalar_one()
                check(bool(ended), "a pooled connection's backend couldn't be ended")
    finally:
        await killer.dispose()
    try:
        async with engine.connect() as connection:
            now_pid = (await connection.execute(text("SELECT pg_backend_pid()"))).scalar_one()
    except Exception as exc:  # what a restart does to the next request without a pre-ping: InterfaceError
        check(False, f"a query on a pool whose connections the server ended failed: {type(exc).__name__}")
    check(now_pid not in held, "the query ran on an ended connection's backend")


async def main() -> None:
    check(engine.dialect.name == "postgresql", f"DATABASE_URL is {engine.dialect.name}, not Postgres")
    async with AsyncSession(engine) as session:
        await session.exec(delete(JobRunRecord).where(col(JobRunRecord.job) == NAME))
        await session.commit()

    # The advisory lock, from two connections: the second is refused, and
    # sees the job as running though this process's own lock isn't held.
    held = await jobs._try_pg_lock(engine, NAME)
    check(held is not None, "the first connection didn't get the job's lock")
    assert held is not None
    check(await jobs._try_pg_lock(engine, NAME) is None, "a second connection got a lock another holds")
    check(await jobs.is_running(engine, NAME), "is_running is false while another connection holds the lock")
    await jobs._release_pg_lock(held, NAME)
    check(not await jobs.is_running(engine, NAME), "the lock wasn't released")

    # is_running only reads pg_locks: it never takes the lock itself, or a
    # GET /jobs at the wrong moment would make a scheduled tick skip.
    try_lock = jobs._try_pg_lock

    async def no_lock(*_: object) -> None:
        raise AssertionError("is_running took the job's lock")

    jobs._try_pg_lock = no_lock  # type: ignore[assignment]
    try:
        check(not await jobs.is_running(engine, NAME), "is_running is true with no lock held")
        held = await try_lock(engine, NAME)
        assert held is not None
        check(await jobs.is_running(engine, NAME), "is_running doesn't see the lock in pg_locks")
        check(not await jobs.is_running(engine, f"{NAME}-other"), "is_running sees another job's lock")
        await jobs._release_pg_lock(held, NAME)
    except AssertionError as exc:
        check(False, str(exc))
    finally:
        jobs._try_pg_lock = try_lock

    # A database error after the lock is taken (reading the last run)
    # releases it: the advisory lock too, not only this process's.
    async def boom(*_: object) -> None:
        raise ConnectionError("database gone for a moment")

    async def never(_: AsyncSession) -> str:
        return "never"

    unlucky = jobs.register_job(f"{NAME}-unlucky", every=timedelta(hours=1), run=never)
    last_started = jobs._last_started
    jobs._last_started = boom  # type: ignore[assignment]
    try:
        await jobs.run_scheduled(engine, unlucky)
        check(False, "run_scheduled swallowed the database error")
    except ConnectionError:
        pass
    finally:
        jobs._last_started = last_started
    check(not await jobs.is_running(engine, unlucky.name), "the lock leaked after a database error")
    other = await jobs._try_pg_lock(engine, unlucky.name)
    check(other is not None, "another connection can't take the lock after a database error")
    assert other is not None
    await jobs._release_pg_lock(other, unlucky.name)

    # A run through the whole path: lock, run, record, trim.
    old = datetime.now(timezone.utc) - timedelta(days=31)
    async with AsyncSession(engine) as session:
        session.add(JobRunRecord(job=NAME, trigger="schedule", started_at=old, finished_at=old, outcome="ok"))
        await session.commit()

    async def run(_: AsyncSession) -> str:
        # While it runs, another connection is refused the lock.
        check(await jobs._try_pg_lock(engine, NAME) is None, "the lock wasn't held during the run")
        return "checked"

    job = jobs.register_job(NAME, every=timedelta(hours=1), run=run)
    first = await jobs.run_scheduled(engine, job)
    check((first.outcome, first.summary) == ("ok", "checked"), f"the run ended {first.outcome}: {first.error}")

    # Read back from Postgres: the old run trimmed, the times aware and in order.
    stored = await runs()
    check(len(stored) == 1, f"expected the old run trimmed, found {len(stored)} runs")
    check(stored[0].started_at.tzinfo is not None, "started_at came back without a time zone")
    check(stored[0].finished_at >= stored[0].started_at, "finished_at is before started_at")

    # The next tick, from a process that didn't run it, skips: it ran just now.
    jobs._local.clear()
    second = await jobs.run_scheduled(engine, job)
    check(second.outcome == "skipped", f"a run within the interval wasn't skipped: {second.outcome}")

    async with AsyncSession(engine) as session:
        await session.exec(delete(JobRunRecord).where(col(JobRunRecord.job) == NAME))
        await session.commit()
    await check_dead_pooled_connection()
    await engine.dispose()
    print("check-jobs-live: PASS")


if __name__ == "__main__":
    asyncio.run(main())
