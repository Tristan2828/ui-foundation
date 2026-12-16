"""foundation_backend.jobs and foundation_backend.routers.jobs — scheduled jobs.

On SQLite, so the lock under test is this process's. The advisory lock
across processes, and job_runs' timestamps on Postgres, are
scripts/check_jobs_live.py's (run by scripts/check-backend-postgres.sh).
"""

import asyncio
from collections.abc import AsyncGenerator, Iterator
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pytest
import pytest_asyncio
from pydantic import BaseModel, Field
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from sqlmodel import SQLModel, col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import jobs, recurrence
from foundation_backend.db import get_session
from foundation_backend.error_reporting import ErrorContext
from foundation_backend.models import JobRunRecord, User
from foundation_backend.testing.signed_in import session_cookie
from foundation_backend.routers import jobs as jobs_router
from foundation_backend.routers.jobs import get_jobs_engine
from tests.minimal_app import app


@pytest_asyncio.fixture
async def engine(tmp_path: Path) -> AsyncGenerator[AsyncEngine, None]:
    # A file, not :memory:: a run cancelled mid-query (stop_jobs) drops its
    # connection, and a new in-memory connection would be an empty database.
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'jobs.db'}")
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    yield engine
    await engine.dispose()


@pytest.fixture(autouse=True)
def no_jobs_left_behind() -> Iterator[None]:
    before = dict(jobs.JOBS)
    yield
    jobs.JOBS.clear()
    jobs.JOBS.update(before)
    jobs._local.clear()


@pytest.fixture
def reported(monkeypatch: pytest.MonkeyPatch) -> list[tuple[BaseException, ErrorContext | None]]:
    seen: list[tuple[BaseException, ErrorContext | None]] = []
    monkeypatch.setattr(jobs, "report_error", lambda exc, context=None: seen.append((exc, context)))
    return seen


async def _runs(engine: AsyncEngine, name: str) -> list[JobRunRecord]:
    async with AsyncSession(engine) as session:
        result = await session.exec(
            select(JobRunRecord).where(col(JobRunRecord.job) == name).order_by(col(JobRunRecord.id))
        )
        return list(result.all())


def _says(summary: str) -> jobs.JobFn:
    async def run(_: AsyncSession) -> str:
        return summary

    return run


# ---------------------------------------------------------------- register


def test_register_refuses_a_name_that_cannot_be_in_a_url_or_is_taken() -> None:
    async def run(_: AsyncSession) -> None:
        return None

    jobs.register_job("sync-feeds", every=timedelta(minutes=5), run=run)
    for bad in ["Sync", "sync feeds", "", "-x", "sync/feeds"]:
        with pytest.raises(ValueError, match="lowercase"):
            jobs.register_job(bad, every=timedelta(minutes=5), run=run)
    with pytest.raises(ValueError, match="already registered"):
        jobs.register_job("sync-feeds", every=timedelta(minutes=5), run=run)
    with pytest.raises(ValueError, match="more than zero"):
        jobs.register_job("other", every=timedelta(0), run=run)


# ---------------------------------------------------------------- running


async def test_a_run_is_recorded_with_what_the_job_said(engine: AsyncEngine) -> None:
    seen: list[AsyncSession] = []

    async def run(session: AsyncSession) -> str:
        seen.append(session)
        user = await session.get(User, 1)
        return "  12 new  " if user is None else "unexpected"

    job = jobs.register_job("count", every=timedelta(minutes=5), run=run)
    row = await jobs.run_scheduled(engine, job)
    assert (row.outcome, row.trigger, row.summary, row.error) == ("ok", "schedule", "12 new", None)
    assert len(seen) == 1
    assert [r.outcome for r in await _runs(engine, "count")] == ["ok"]
    assert not await jobs.is_running(engine, "count")


async def test_a_failure_is_recorded_and_reported_and_raises_nothing(
    engine: AsyncEngine, reported: list[tuple[BaseException, ErrorContext | None]]
) -> None:
    async def run(_: AsyncSession) -> None:
        raise RuntimeError("the feed answered 503 for https://feeds.example/x?token=secret")

    job = jobs.register_job("broken", every=timedelta(minutes=5), run=run)
    row = await jobs.run_scheduled(engine, job)
    assert row.outcome == "failed"
    # Scrubbed like an error report: the query string is cut.
    assert row.error == "RuntimeError: the feed answered 503 for https://feeds.example/x"
    assert len(reported) == 1
    context = reported[0][1]
    assert context is not None and context.tags == {"job": "broken", "trigger": "schedule"}
    # The lock is released: the next run isn't blocked by this one.
    assert not await jobs.is_running(engine, "broken")


async def test_a_run_past_its_timeout_is_a_failure(
    engine: AsyncEngine, reported: list[tuple[BaseException, ErrorContext | None]]
) -> None:
    async def run(_: AsyncSession) -> None:
        await asyncio.sleep(5)

    job = jobs.register_job("slow", every=timedelta(minutes=5), run=run, timeout=timedelta(milliseconds=50))
    row = await jobs.run_scheduled(engine, job)
    assert (row.outcome, row.error) == ("failed", "Timed out after 0.05 s.")
    assert isinstance(reported[0][0], TimeoutError)


async def test_a_timeout_inside_the_job_is_its_own_failure(
    engine: AsyncEngine, reported: list[tuple[BaseException, ErrorContext | None]]
) -> None:
    async def run(_: AsyncSession) -> None:
        raise TimeoutError("the feed didn't answer")

    job = jobs.register_job("feed", every=timedelta(minutes=5), run=run)
    row = await jobs.run_scheduled(engine, job)
    assert (row.outcome, row.error) == ("failed", "TimeoutError: the feed didn't answer")


async def test_one_run_at_a_time(engine: AsyncEngine) -> None:
    release = asyncio.Event()

    async def run(_: AsyncSession) -> str:
        await release.wait()
        return "done"

    job = jobs.register_job("long", every=timedelta(minutes=5), run=run)
    task = await jobs.start_job(engine, job)
    assert await jobs.is_running(engine, "long")

    # The schedule skips rather than waits; another manual run is refused.
    skipped = await jobs.run_scheduled(engine, job)
    assert (skipped.outcome, skipped.summary) == ("skipped", "Already running.")
    with pytest.raises(jobs.AlreadyRunning):
        await jobs.start_job(engine, job)

    release.set()
    finished = await task
    assert (finished.outcome, finished.trigger, finished.summary) == ("ok", "manual", "done")
    assert [r.outcome for r in await _runs(engine, "long")] == ["skipped", "ok"]
    assert not await jobs.is_running(engine, "long")


async def test_a_scheduled_run_skips_when_another_process_just_ran_it(engine: AsyncEngine) -> None:
    calls: list[int] = []

    async def run(_: AsyncSession) -> None:
        calls.append(1)

    job = jobs.register_job("once", every=timedelta(minutes=5), run=run)
    now = datetime.now(timezone.utc)
    async with AsyncSession(engine) as session:
        session.add(
            JobRunRecord(
                job="once", trigger="schedule", started_at=now - timedelta(minutes=1),
                finished_at=now - timedelta(minutes=1), outcome="ok",
            )
        )
        await session.commit()

    row = await jobs.run_scheduled(engine, job)
    assert row.outcome == "skipped"
    assert row.summary is not None and row.summary.startswith("Ran 6")
    assert calls == []

    # A manual run isn't held to the schedule.
    await (await jobs.start_job(engine, job))
    assert calls == [1]


async def test_a_database_error_before_the_run_releases_the_lock(
    engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Reading the last run fails once (a pool timeout, a failover): that
    # tick is lost, the job isn't left "Already running" until a restart.
    job = jobs.register_job("unlucky", every=timedelta(minutes=5), run=_says("ran"))
    real = jobs._last_started
    failures = [ConnectionError("database gone for a moment")]

    async def last_started(engine: AsyncEngine, name: str) -> datetime | None:
        if failures:
            raise failures.pop()
        return await real(engine, name)

    monkeypatch.setattr(jobs, "_last_started", last_started)
    with pytest.raises(ConnectionError):
        await jobs.run_scheduled(engine, job)
    assert not await jobs.is_running(engine, "unlucky")

    row = await jobs.run_scheduled(engine, job)
    assert (row.outcome, row.summary) == ("ok", "ran")


async def test_runs_past_the_keep_window_are_trimmed(engine: AsyncEngine) -> None:
    job = jobs.register_job("tidy", every=timedelta(minutes=5), run=_says("ok"))
    old = datetime.now(timezone.utc) - timedelta(days=31)
    async with AsyncSession(engine) as session:
        for name in ["tidy", "other"]:
            session.add(JobRunRecord(job=name, trigger="schedule", started_at=old, finished_at=old, outcome="ok"))
        await session.commit()

    await jobs.run_scheduled(engine, job)
    assert len(await _runs(engine, "tidy")) == 1  # the old one is gone, the new one kept
    assert len(await _runs(engine, "other")) == 1  # another job's runs are its own


# ---------------------------------------------------------------- schedule


async def test_the_schedule_goes_on_after_failures(
    engine: AsyncEngine, reported: list[tuple[BaseException, ErrorContext | None]]
) -> None:
    async def run(_: AsyncSession) -> None:
        raise RuntimeError("always")

    jobs.register_job("flaky", every=timedelta(milliseconds=200), run=run, run_at_start=True)
    schedules = jobs.start_jobs(engine)
    try:
        for _ in range(200):
            if len(await _runs(engine, "flaky")) >= 3:
                break
            await asyncio.sleep(0.01)
    finally:
        await jobs.stop_jobs(schedules)
    runs = await _runs(engine, "flaky")
    assert len(runs) >= 3
    assert {r.outcome for r in runs} == {"failed"}
    assert all(task.done() for task in schedules)


async def test_the_schedule_goes_on_when_a_run_cannot_be_recorded(
    engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch, reported: list[tuple[BaseException, ErrorContext | None]]
) -> None:
    ticks: list[str] = []
    real = jobs.run_scheduled

    async def run_scheduled(engine: AsyncEngine, job: jobs.Job) -> JobRunRecord:
        ticks.append(job.name)
        if len(ticks) == 1:
            raise ConnectionError("database down")
        return await real(engine, job)

    monkeypatch.setattr(jobs, "run_scheduled", run_scheduled)
    jobs.register_job("steady", every=timedelta(milliseconds=20), run=_says("fine"), run_at_start=True)
    schedules = jobs.start_jobs(engine)
    try:
        for _ in range(200):
            if len(ticks) >= 2:
                break
            await asyncio.sleep(0.01)
    finally:
        await jobs.stop_jobs(schedules)
    assert len(ticks) >= 2
    assert isinstance(reported[0][0], ConnectionError)


async def test_a_job_that_ran_recently_does_not_run_at_start(engine: AsyncEngine) -> None:
    jobs.register_job("later", every=timedelta(hours=1), run=_says("x"))
    await _add_run(engine, "later", datetime.now(timezone.utc) - timedelta(minutes=1), "ok")
    schedules = jobs.start_jobs(engine)
    await asyncio.sleep(0.05)
    await jobs.stop_jobs(schedules)
    assert [r.outcome for r in await _runs(engine, "later")] == ["ok"]


# ------------------------------------------------- the first wait after start
#
# Fake time: `_now` is fixed, the jitter is a known number, and the loop's
# sleep records how long it was asked to wait instead of waiting.

NOW = datetime.now(timezone.utc).replace(microsecond=0)
JITTER = 7.0
DAY = timedelta(days=1)


class _Stop(Exception):
    """Ends a schedule's loop from inside its sleep."""


@pytest.fixture
def fake_time(monkeypatch: pytest.MonkeyPatch) -> list[float]:
    """The waits the loop asked for. The first returns at once (time jumps
    to the tick); the second stops the loop."""
    waits: list[float] = []

    async def sleep(delay: float) -> None:
        waits.append(delay)
        if len(waits) > 1:
            raise _Stop

    monkeypatch.setattr(jobs, "_now", lambda: NOW)
    monkeypatch.setattr(jobs, "_jitter", lambda job: JITTER)
    monkeypatch.setattr(jobs, "_sleep", sleep)
    return waits


async def _add_run(engine: AsyncEngine, name: str, started_at: datetime, outcome: jobs.Outcome) -> None:
    async with AsyncSession(engine) as session:
        session.add(
            JobRunRecord(job=name, trigger="schedule", started_at=started_at, finished_at=started_at, outcome=outcome)
        )
        await session.commit()


async def _start(engine: AsyncEngine, job: jobs.Job) -> None:
    """One process starting: its loop's first wait, then its first tick."""
    with pytest.raises(_Stop):
        await jobs._loop(engine, job)


async def test_a_job_overdue_at_start_runs_within_its_jitter(engine: AsyncEngine, fake_time: list[float]) -> None:
    calls: list[int] = []

    async def run(_: AsyncSession) -> None:
        calls.append(1)

    job = jobs.register_job("daily-sync", every=DAY, run=run)
    await _add_run(engine, "daily-sync", NOW - DAY - timedelta(hours=3), "ok")
    await _start(engine, job)
    assert fake_time[0] == JITTER
    assert calls == [1]
    assert [r.outcome for r in await _runs(engine, "daily-sync")] == ["ok", "ok"]
    # Then the ordinary interval from this run.
    assert fake_time[1] == DAY.total_seconds() + JITTER


async def test_a_job_that_ran_recently_waits_out_the_rest(engine: AsyncEngine, fake_time: list[float]) -> None:
    job = jobs.register_job("daily-sync", every=DAY, run=_says("x"))
    await _add_run(engine, "daily-sync", NOW - timedelta(hours=20), "ok")
    assert await jobs._first_delay(engine, job) == timedelta(hours=4).total_seconds() + JITTER


async def test_a_weekly_job_redeployed_daily_still_runs_weekly(engine: AsyncEngine, fake_time: list[float]) -> None:
    # Six restarts a day apart wait out the week; the seventh finds it due.
    week = timedelta(days=7)
    job = jobs.register_job("weekly-sync", every=week, run=_says("x"))
    await _add_run(engine, "weekly-sync", NOW - timedelta(days=6, hours=23), "ok")
    assert await jobs._first_delay(engine, job) == timedelta(hours=1).total_seconds() + JITTER


async def test_a_job_never_run_runs_within_its_jitter(engine: AsyncEngine, fake_time: list[float]) -> None:
    job = jobs.register_job("weekly-sync", every=timedelta(days=7), run=_says("first"))
    await _start(engine, job)
    assert fake_time[0] == JITTER
    assert [(r.outcome, r.summary) for r in await _runs(engine, "weekly-sync")] == [("ok", "first")]


async def test_a_job_whose_runs_aged_out_runs_within_its_jitter(engine: AsyncEngine, fake_time: list[float]) -> None:
    # Only another job's runs are kept: this one's are past the keep window.
    job = jobs.register_job("weekly-sync", every=timedelta(days=7), run=_says("x"))
    await _add_run(engine, "other-sync", NOW - timedelta(hours=1), "ok")
    assert await jobs._first_delay(engine, job) == JITTER


async def test_a_skipped_tick_is_not_a_run(engine: AsyncEngine, fake_time: list[float]) -> None:
    job = jobs.register_job("daily-sync", every=DAY, run=_says("x"))
    await _add_run(engine, "daily-sync", NOW - timedelta(days=2), "ok")
    await _add_run(engine, "daily-sync", NOW - timedelta(minutes=5), "skipped")
    assert await jobs._first_delay(engine, job) == JITTER


async def test_a_failed_run_counts_so_a_failing_job_is_not_retried_at_every_start(
    engine: AsyncEngine, fake_time: list[float]
) -> None:
    job = jobs.register_job("daily-sync", every=DAY, run=_says("x"))
    await _add_run(engine, "daily-sync", NOW - timedelta(days=2), "ok")
    await _add_run(engine, "daily-sync", NOW - timedelta(hours=18), "failed")
    assert await jobs._first_delay(engine, job) == timedelta(hours=6).total_seconds() + JITTER


async def test_a_run_by_hand_counts(engine: AsyncEngine, fake_time: list[float]) -> None:
    job = jobs.register_job("daily-sync", every=DAY, run=_says("x"))
    await (await jobs.start_job(engine, job))  # started "now", by the fake clock
    assert await jobs._first_delay(engine, job) == DAY.total_seconds() + JITTER


async def test_a_start_in_the_future_waits_no_more_than_every(engine: AsyncEngine, fake_time: list[float]) -> None:
    job = jobs.register_job("daily-sync", every=DAY, run=_says("x"))
    await _add_run(engine, "daily-sync", NOW + timedelta(hours=5), "ok")
    assert await jobs._first_delay(engine, job) == DAY.total_seconds() + JITTER


async def test_run_at_start_runs_within_its_jitter_even_after_a_recent_run(
    engine: AsyncEngine, fake_time: list[float]
) -> None:
    # Unchanged: the tick comes at once, and the skip check decides.
    job = jobs.register_job("warm-cache", every=DAY, run=_says("x"), run_at_start=True)
    await _add_run(engine, "warm-cache", NOW - timedelta(hours=1), "ok")
    await _start(engine, job)
    assert fake_time[0] == JITTER
    runs = await _runs(engine, "warm-cache")
    assert [r.outcome for r in runs] == ["ok", "skipped"]
    assert runs[1].summary == "Ran 3600 s ago, in another process."


async def test_job_runs_unreadable_at_start_waits_a_whole_interval(
    engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch, fake_time: list[float]
) -> None:
    async def down(engine: AsyncEngine, name: str) -> datetime | None:
        raise ConnectionError("database down")

    monkeypatch.setattr(jobs, "_last_started", down)
    job = jobs.register_job("daily-sync", every=DAY, run=_says("x"))
    assert await jobs._first_delay(engine, job) == DAY.total_seconds() + JITTER


async def test_processes_starting_together_run_an_overdue_job_once(engine: AsyncEngine, fake_time: list[float]) -> None:
    calls: list[int] = []

    async def run(_: AsyncSession) -> None:
        calls.append(1)

    job = jobs.register_job("daily-sync", every=DAY, run=run)
    await _add_run(engine, "daily-sync", NOW - timedelta(days=3), "ok")
    # Two schedules of the same job at once, as two replicas starting after a
    # deploy: both find it overdue; the lock or the skip check stops one.
    waits: dict[asyncio.Task[object] | None, list[float]] = {}

    async def sleep(delay: float) -> None:
        mine = waits.setdefault(asyncio.current_task(), [])
        mine.append(delay)
        if len(mine) > 1:
            raise _Stop

    with pytest.MonkeyPatch.context() as mp:
        mp.setattr(jobs, "_sleep", sleep)
        results = await asyncio.gather(jobs._loop(engine, job), jobs._loop(engine, job), return_exceptions=True)
    assert all(isinstance(r, _Stop) for r in results)
    assert [w[0] for w in waits.values()] == [JITTER, JITTER]
    assert calls == [1]
    assert sorted(r.outcome for r in (await _runs(engine, "daily-sync"))[1:]) == ["ok", "skipped"]


# ---------------------------------------------------------------- the API


@pytest_asyncio.fixture
async def api(engine: AsyncEngine) -> AsyncGenerator[AsyncClient, None]:
    async def session_override() -> AsyncGenerator[AsyncSession, None]:
        async with AsyncSession(engine) as session:
            yield session

    # Signed in for real (foundation_backend.testing.signed_in), not a stand-in user.
    async with AsyncSession(engine) as session:
        session.add(User(id=1, email="test@example.com", name="Test User", password_hash="unused"))
        await session.commit()
        cookies = await session_cookie(session, 1)
    app.dependency_overrides[get_jobs_engine] = lambda: engine
    app.dependency_overrides[get_session] = session_override
    # These tests are about running jobs, so user 1 may (the default is no one).
    jobs_router.allow_jobs(run=jobs_router.any_signed_in_user)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", cookies=cookies) as client:
            yield client
    finally:
        jobs_router.allow_jobs(run=jobs_router.nobody)
        app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def signed_in(engine: AsyncEngine) -> AsyncGenerator[AsyncClient, None]:
    """Signed in as user 1 with the app's default: nobody allowed."""

    async def session_override() -> AsyncGenerator[AsyncSession, None]:
        async with AsyncSession(engine) as session:
            yield session

    async with AsyncSession(engine) as session:
        session.add(User(id=1, email="test@example.com", name="Test User", password_hash="unused"))
        session.add(User(id=2, email="admin@example.com", name="Admin", password_hash="unused"))
        await session.commit()
        cookies = await session_cookie(session, 1)
    app.dependency_overrides[get_jobs_engine] = lambda: engine
    app.dependency_overrides[get_session] = session_override
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", cookies=cookies) as client:
            yield client
    finally:
        jobs_router.allow_jobs(run=jobs_router.nobody)
        app.dependency_overrides.clear()


async def _failing_run_with_a_log(engine: AsyncEngine) -> None:
    async def run(_: AsyncSession) -> None:
        jobs.log("CHANGED row 7: secret")
        raise RuntimeError("row 7 broke")

    job = jobs.register_job("fill", every=None, run=run, params=_Scope)
    await jobs.start_job(engine, job, params=_Scope(scope="all"), user_id=2)
    await asyncio.gather(*jobs._manual)


async def test_by_default_no_one_runs_a_job_by_hand(signed_in: AsyncClient, engine: AsyncEngine) -> None:
    jobs.register_job("by-hand", every=None, run=_says("x"))
    jobs.register_job("timed", every=timedelta(hours=1), run=_says("x"))
    for name in ("by-hand", "timed"):
        refused = await signed_in.post(f"/api/jobs/{name}/run", json={"params": None})
        assert refused.status_code == 403
        assert refused.json() == {"detail": f"This account may not run {name}."}
        assert await _runs(engine, name) == []
    # An unknown job is still a 404, whoever asks.
    assert (await signed_in.post("/api/jobs/nothing/run")).status_code == 404


async def test_by_default_a_runs_details_are_hidden_but_not_how_it_ended(
    signed_in: AsyncClient, engine: AsyncEngine
) -> None:
    await _failing_run_with_a_log(engine)
    for answer in ((await signed_in.get("/api/jobs")).json()[0], (await signed_in.get("/api/jobs/fill")).json()):
        last = answer["lastRun"]
        assert (last["outcome"], last["trigger"], last["userId"]) == ("failed", "manual", 2)
        assert (last["log"], last["error"], last["params"]) == ([], None, None)


async def test_allow_jobs_names_who_may_run_and_who_may_read(signed_in: AsyncClient, engine: AsyncEngine) -> None:
    await _failing_run_with_a_log(engine)
    # Reading, not running: user 1 sees the details and still can't run it.
    jobs_router.allow_jobs(run=jobs_router.nobody, read=lambda user, job: user.id == 1)
    last = (await signed_in.get("/api/jobs/fill")).json()["lastRun"]
    assert last["log"] == ["CHANGED row 7: secret"]
    assert last["params"] == {"scope": "all"}
    assert "row 7 broke" in last["error"]
    assert (await signed_in.post("/api/jobs/fill/run")).status_code == 403

    # A rule per job: another user, or another job, is still refused.
    jobs.register_job("other", every=None, run=_says("x"))
    jobs_router.allow_jobs(run=lambda user, job: user.id == 1 and job.name == "fill")
    assert (await signed_in.post("/api/jobs/other/run")).status_code == 403
    assert (await signed_in.post("/api/jobs/fill/run")).status_code == 202
    await asyncio.gather(*jobs._manual)
    # read left out follows run.
    assert (await signed_in.get("/api/jobs/fill")).json()["lastRun"]["log"] == ["CHANGED row 7: secret"]
    assert (await signed_in.get("/api/jobs/other")).json()["lastRun"] is None


async def test_get_jobs_lists_each_schedule_and_its_last_run(api: AsyncClient, engine: AsyncEngine) -> None:
    job = jobs.register_job("sync-feeds", every=timedelta(minutes=15), run=_says("12 new"))
    assert (await api.get("/api/jobs")).json() == [
        {
            "name": "sync-feeds",
            "everySeconds": 900,
            "timeoutSeconds": 300,
            "running": False,
            "progress": None,
            "lastRun": None,
        }
    ]
    await jobs.run_scheduled(engine, job)
    await jobs.run_scheduled(engine, job)  # skipped: it just ran; not the last run
    listed = (await api.get("/api/jobs")).json()
    assert listed[0]["lastRun"]["outcome"] == "ok"
    assert listed[0]["lastRun"]["summary"] == "12 new"
    assert set(listed[0]["lastRun"]) == {
        "trigger", "startedAt", "finishedAt", "outcome", "error", "summary", "log", "userId", "params",
    }
    assert listed[0]["lastRun"]["log"] == []
    # A scheduled run of a job with no params: nobody started it, nothing given.
    assert (listed[0]["lastRun"]["userId"], listed[0]["lastRun"]["params"]) == (None, None)


async def test_post_runs_a_job_now_and_refuses_a_second_while_it_runs(api: AsyncClient, engine: AsyncEngine) -> None:
    release = asyncio.Event()

    async def run(_: AsyncSession) -> str:
        await release.wait()
        return "done"

    jobs.register_job("now", every=timedelta(hours=1), run=run)
    started = await api.post("/api/jobs/now/run")
    assert started.status_code == 202
    assert started.json()["running"] is True

    again = await api.post("/api/jobs/now/run")
    assert again.status_code == 409
    assert again.json() == {"detail": "now is already running."}

    release.set()
    await asyncio.gather(*jobs._manual)
    listed = (await api.get("/api/jobs")).json()
    assert listed[0]["running"] is False
    assert (listed[0]["lastRun"]["trigger"], listed[0]["lastRun"]["summary"]) == ("manual", "done")


async def test_post_an_unknown_job_is_a_404(api: AsyncClient) -> None:
    response = await api.post("/api/jobs/nothing/run")
    assert response.status_code == 404
    assert response.json() == {"detail": "No job named 'nothing'."}


async def test_jobs_need_a_session(engine: AsyncEngine) -> None:
    jobs.register_job("private", every=timedelta(hours=1), run=_says("x"))
    app.dependency_overrides[get_jobs_engine] = lambda: engine
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as anonymous:
            assert (await anonymous.get("/api/jobs")).status_code == 401
            assert (await anonymous.post("/api/jobs/private/run")).status_code == 401
    finally:
        app.dependency_overrides.clear()
    assert await _runs(engine, "private") == []


# ---------------------------------------------------------------- by hand, params, progress, log


class _Scope(BaseModel):
    scope: str = Field(default="new", pattern="^(new|all)$")


class _Needs(BaseModel):
    limit: int


def test_a_job_run_only_by_hand_is_never_scheduled() -> None:
    jobs.register_job("by-hand", every=None, run=_says("x"))
    jobs.register_job("timed", every=timedelta(hours=1), run=_says("x"))
    with pytest.raises(ValueError, match="needs a schedule"):
        jobs.register_job("eager", every=None, run=_says("x"), run_at_start=True)
    # A scheduled run takes the defaults, so its params must have them all.
    with pytest.raises(ValueError, match="every field needs one"):
        jobs.register_job("timed-needs", every=timedelta(hours=1), run=_says("x"), params=_Needs)
    jobs.register_job("by-hand-needs", every=None, run=_says("x"), params=_Needs)


async def test_start_jobs_skips_a_job_run_only_by_hand(engine: AsyncEngine) -> None:
    ran: list[str] = []

    async def run(_: AsyncSession) -> None:
        ran.append("by-hand")

    jobs.register_job("by-hand", every=None, run=run)
    timed = jobs.register_job("timed", every=timedelta(hours=1), run=_says("x"))
    schedules = jobs.start_jobs(engine)
    try:
        assert [task.get_name() for task in schedules] == ["job:timed"]
    finally:
        await jobs.stop_jobs(schedules)
    with pytest.raises(ValueError, match="only by hand"):
        await jobs.run_scheduled(engine, jobs.JOBS["by-hand"])
    assert ran == [] and timed.every is not None


async def test_params_reach_the_run_checked(engine: AsyncEngine) -> None:
    seen: list[BaseModel | None] = []

    async def run(_: AsyncSession) -> None:
        seen.append(jobs.params())

    job = jobs.register_job("scoped", every=None, run=run, params=_Scope)
    await jobs.start_job(engine, job, params={"scope": "all"})
    await asyncio.gather(*jobs._manual)
    await jobs.start_job(engine, job)
    await asyncio.gather(*jobs._manual)
    assert seen == [_Scope(scope="all"), _Scope(scope="new")]
    with pytest.raises(ValueError):
        await jobs.start_job(engine, job, params={"scope": "some"})
    plain = jobs.register_job("plain", every=None, run=run)
    with pytest.raises(ValueError, match="takes no parameters"):
        await jobs.start_job(engine, plain, params={"scope": "all"})
    # Nothing started for the refused ones; outside a run there are none.
    assert len(await _runs(engine, "scoped")) == 2 and await _runs(engine, "plain") == []
    assert jobs.params() is None


async def test_report_and_log_are_no_ops_outside_a_run() -> None:
    jobs.report(1, 2, "x")
    jobs.log("nobody hears this")
    assert jobs._progress == {}


async def test_the_log_is_kept_to_its_cap_and_says_how_many_were_dropped(engine: AsyncEngine) -> None:
    async def run(_: AsyncSession) -> str:
        for n in range(jobs.MAX_LOG_LINES + 3):
            jobs.log(f"line {n}")
        return "lots"

    job = jobs.register_job("chatty", every=None, run=run)
    await jobs.start_job(engine, job)
    (row,) = await asyncio.gather(*jobs._manual)
    assert row.log is not None
    lines = row.log.split("\n")
    assert len(lines) == jobs.MAX_LOG_LINES + 1
    assert (lines[0], lines[-2]) == ("line 0", f"line {jobs.MAX_LOG_LINES - 1}")
    assert lines[-1] == f"... 3 more lines not kept (at most {jobs.MAX_LOG_LINES})."
    assert row.summary == "lots"


async def test_a_run_stopped_by_shutdown_leaves_a_failed_row_with_its_log(engine: AsyncEngine) -> None:
    started = asyncio.Event()

    async def run(_: AsyncSession) -> None:
        jobs.log("FAILED feed one")
        jobs.report(1, 3, "feed two")
        started.set()
        await asyncio.Event().wait()

    job = jobs.register_job("long", every=None, run=run)
    await jobs.start_job(engine, job)
    await started.wait()
    await jobs.stop_jobs([])
    (row,) = await _runs(engine, "long")
    assert (row.outcome, row.trigger, row.error, row.log) == ("failed", "manual", jobs.STOPPED, "FAILED feed one")
    assert jobs.progress("long") is None
    assert not await jobs.is_running(engine, "long")


async def test_get_one_job_shows_progress_and_log_while_running_and_kept_after(
    api: AsyncClient, engine: AsyncEngine
) -> None:
    step = asyncio.Event()
    release = asyncio.Event()

    async def run(_: AsyncSession) -> str:
        scope = jobs.params()
        assert isinstance(scope, _Scope)
        jobs.report(0, 2)
        jobs.log(f"CHANGED feed one ({scope.scope})")
        jobs.report(1, 2, "feed two")
        step.set()
        await release.wait()
        jobs.log("FAILED feed two")
        jobs.report(2, 2)
        return "2 feeds"

    jobs.register_job("fill", every=None, run=run, params=_Scope, timeout=timedelta(hours=1))
    idle = (await api.get("/api/jobs/fill")).json()
    assert idle == {
        "name": "fill",
        "everySeconds": None,
        "timeoutSeconds": 3600,
        "running": False,
        "progress": None,
        "lastRun": None,
    }

    started = await api.post("/api/jobs/fill/run", json={"params": {"scope": "all"}})
    assert started.status_code == 202
    await step.wait()
    running = (await api.get("/api/jobs/fill")).json()
    assert running["running"] is True
    assert running["progress"] == {"done": 1, "total": 2, "note": "feed two"}

    release.set()
    await asyncio.gather(*jobs._manual)
    done = (await api.get("/api/jobs/fill")).json()
    assert (done["running"], done["progress"]) == (False, None)
    assert done["lastRun"]["summary"] == "2 feeds"
    assert done["lastRun"]["log"] == ["CHANGED feed one (all)", "FAILED feed two"]


async def test_post_checks_params_against_the_job(api: AsyncClient, engine: AsyncEngine) -> None:
    seen: list[BaseModel | None] = []

    async def run(_: AsyncSession) -> None:
        seen.append(jobs.params())

    jobs.register_job("scoped", every=None, run=run, params=_Scope)
    jobs.register_job("needs", every=None, run=run, params=_Needs)
    jobs.register_job("plain", every=None, run=run)

    # No body, or one without params: the model's defaults.
    assert (await api.post("/api/jobs/scoped/run")).status_code == 202
    await asyncio.gather(*jobs._manual)
    assert (await api.post("/api/jobs/scoped/run", json={})).status_code == 202
    await asyncio.gather(*jobs._manual)
    assert seen == [_Scope(), _Scope()]

    bad = await api.post("/api/jobs/scoped/run", json={"params": {"scope": "some"}})
    assert bad.status_code == 422
    (error,) = bad.json()["detail"]
    assert error["loc"] == ["body", "params", "scope"]
    assert set(error) == {"loc", "msg", "type"}

    missing = await api.post("/api/jobs/needs/run")
    assert missing.status_code == 422
    assert missing.json()["detail"][0]["loc"] == ["body", "params", "limit"]

    unexpected = await api.post("/api/jobs/plain/run", json={"params": {"scope": "all"}})
    assert unexpected.status_code == 422
    assert unexpected.json()["detail"] == [
        {"loc": ["body", "params"], "msg": "Job 'plain' takes no parameters.", "type": "value_error"}
    ]
    assert (await api.post("/api/jobs/plain/run")).status_code == 202
    await asyncio.gather(*jobs._manual)
    assert len(seen) == 3
    assert await _runs(engine, "needs") == []


async def test_get_an_unknown_job_is_a_404(api: AsyncClient) -> None:
    response = await api.get("/api/jobs/nothing")
    assert response.status_code == 404
    assert response.json() == {"detail": "No job named 'nothing'."}


# ---------------------------------------------------------------- who started a run, and with what


async def test_a_run_started_through_the_api_keeps_its_starter_and_params(
    api: AsyncClient, engine: AsyncEngine
) -> None:
    jobs.register_job("fill", every=None, run=_says("done"), params=_Scope)
    started = await api.post("/api/jobs/fill/run", json={"params": {"scope": "all"}})
    assert started.status_code == 202
    await asyncio.gather(*jobs._manual)
    (row,) = await _runs(engine, "fill")
    assert (row.trigger, row.user_id, row.params) == ("manual", 1, '{"scope": "all"}')
    last = (await api.get("/api/jobs/fill")).json()["lastRun"]
    assert (last["userId"], last["params"]) == (1, {"scope": "all"})

    # No body: the defaults it ran with are what it keeps.
    assert (await api.post("/api/jobs/fill/run")).status_code == 202
    await asyncio.gather(*jobs._manual)
    last = (await api.get("/api/jobs/fill")).json()["lastRun"]
    assert (last["userId"], last["params"]) == (1, {"scope": "new"})


async def test_a_scheduled_run_keeps_no_starter_and_its_defaults(engine: AsyncEngine) -> None:
    job = jobs.register_job("scoped-timer", every=timedelta(hours=1), run=_says("x"), params=_Scope)
    row = await jobs.run_scheduled(engine, job)
    assert (row.trigger, row.outcome, row.user_id, row.params) == ("schedule", "ok", None, '{"scope": "new"}')


async def test_a_job_with_no_params_keeps_null_params_but_its_starter(engine: AsyncEngine) -> None:
    job = jobs.register_job("plain", every=None, run=_says("x"))
    await jobs.start_job(engine, job, user_id=7)
    (row,) = await asyncio.gather(*jobs._manual)
    assert (row.user_id, row.params) == (7, None)
    # Started from code with no user: neither.
    await jobs.start_job(engine, job)
    (row,) = await asyncio.gather(*jobs._manual)
    assert (row.user_id, row.params) == (None, None)


async def test_a_skipped_tick_keeps_neither(engine: AsyncEngine) -> None:
    job = jobs.register_job("scoped-timer", every=timedelta(hours=1), run=_says("x"), params=_Scope)
    await jobs.run_scheduled(engine, job)
    skipped = await jobs.run_scheduled(engine, job)
    assert (skipped.outcome, skipped.user_id, skipped.params) == ("skipped", None, None)


async def test_a_failed_run_keeps_its_starter_and_params(
    engine: AsyncEngine, reported: list[tuple[BaseException, ErrorContext | None]]
) -> None:
    async def run(_: AsyncSession) -> None:
        raise RuntimeError("feed down")

    job = jobs.register_job("breaks", every=None, run=run, params=_Scope)
    await jobs.start_job(engine, job, params={"scope": "all"}, user_id=3)
    (row,) = await asyncio.gather(*jobs._manual)
    assert (row.outcome, row.user_id, row.params) == ("failed", 3, '{"scope": "all"}')


async def test_a_stopped_run_keeps_its_starter_and_params(engine: AsyncEngine) -> None:
    started = asyncio.Event()

    async def run(_: AsyncSession) -> None:
        started.set()
        await asyncio.Event().wait()

    job = jobs.register_job("long", every=None, run=run, params=_Scope)
    await jobs.start_job(engine, job, params={"scope": "all"}, user_id=5)
    await started.wait()
    await jobs.stop_jobs([])
    (row,) = await _runs(engine, "long")
    assert (row.outcome, row.error, row.user_id, row.params) == ("failed", jobs.STOPPED, 5, '{"scope": "all"}')


# ------------------------------------------------- at=: set times in a zone
#
# A fake clock that moves: each sleep jumps it forward by the wait, as a
# real one would, and the loop stops after `ticks` waits.

CHICAGO = "America/Chicago"
# A Wednesday, in Central Daylight Time (UTC-5).
WEDNESDAY = datetime(2026, 10, 21, 15, 0, tzinfo=timezone.utc)
# Sunday the 25th, 18:00 CDT, and the next, 18:00 CST after the clocks fell back on Nov 1.
SUNDAY_CDT = datetime(2026, 10, 25, 23, 0, tzinfo=timezone.utc)
SUNDAY_CST = datetime(2026, 11, 2, 0, 0, tzinfo=timezone.utc)
AT_JITTER = 3.0


def _has_zone(name: str) -> bool:
    try:
        recurrence.zone(name)
    except ValueError:
        return False
    return True


# A Windows venv has no time zone database until tzdata is installed; CI's Linux has one.
needs_zones = pytest.mark.skipif(not _has_zone(CHICAGO), reason="No time zone database: pip install tzdata")


class _Clock:
    def __init__(self, now: datetime, ticks: int) -> None:
        self.now = now
        self.ticks = ticks
        self.waits: list[float] = []
        self.woke: list[datetime] = []

    async def sleep(self, delay: float) -> None:
        self.waits.append(delay)
        if len(self.waits) > self.ticks:
            raise _Stop
        self.now += timedelta(seconds=delay)
        self.woke.append(self.now)


@pytest.fixture
def clock(monkeypatch: pytest.MonkeyPatch) -> _Clock:
    c = _Clock(WEDNESDAY, ticks=1)
    monkeypatch.setattr(jobs, "_now", lambda: c.now)
    monkeypatch.setattr(jobs, "_jitter", lambda job: AT_JITTER)
    monkeypatch.setattr(jobs, "_sleep", c.sleep)
    return c


def _sunday_post() -> jobs.Job:
    return jobs.register_job("weekly-post", at=jobs.on_days("sun", "18:00", CHICAGO), run=_says("posted"))


@needs_zones
def test_register_takes_every_or_at_never_both_or_neither() -> None:
    sunday = jobs.on_days("sun", "18:00", CHICAGO)
    with pytest.raises(ValueError, match="not both"):
        jobs.register_job("both", every=timedelta(hours=1), at=sunday, run=_says("x"))
    with pytest.raises(ValueError, match="not both"):
        jobs.register_job("both", every=None, at=sunday, run=_says("x"))
    with pytest.raises(ValueError, match="give every="):
        jobs.register_job("neither", run=_says("x"))
    assert "both" not in jobs.JOBS and "neither" not in jobs.JOBS
    job = jobs.register_job("weekly-post", at=sunday, run=_says("x"))
    assert (job.every, job.at, job.scheduled) == (None, sunday, True)


@needs_zones
def test_register_refuses_a_bad_at_or_keep() -> None:
    with pytest.raises(ValueError, match="Unknown time zone"):
        jobs.on_days("sun", "18:00", "Mars/Olympus")
    with pytest.raises(ValueError, match="days must be"):
        jobs.on_days("sunday", "18:00", CHICAGO)
    again = recurrence.Recurrence(
        rule="FREQ=DAILY", start=date(2026, 1, 1), times=["09:00"], time_zone=CHICAGO, from_completion=True
    )
    with pytest.raises(ValueError, match="not from completion"):
        jobs.register_job("again", at=again, run=_says("x"))
    with pytest.raises(ValueError, match="keep must be"):
        jobs.register_job("kept", every=timedelta(hours=1), run=_says("x"), keep=timedelta(0))

    class _Needs(BaseModel):
        scope: str

    with pytest.raises(ValueError, match="defaults"):
        jobs.register_job("needs", at=jobs.on_days("sun", "18:00", CHICAGO), run=_says("x"), params=_Needs)


def test_an_existing_every_job_registers_as_before() -> None:
    job = jobs.register_job("sync-feeds", every=timedelta(minutes=15), run=_says("x"))
    assert (job.every, job.at, job.keep, job.scheduled) == (timedelta(minutes=15), None, None, True)
    by_hand = jobs.register_job("by-hand", every=None, run=_says("x"))
    assert (by_hand.at, by_hand.scheduled) == (None, False)
    assert jobs.keeps(job) == timedelta(days=jobs.config.JOB_RUNS_KEEP_DAYS)


@needs_zones
def test_at_is_due_at_the_local_time_across_a_dst_change() -> None:
    job = _sunday_post()
    assert jobs.next_due(job, WEDNESDAY) == SUNDAY_CDT
    # A week on in local time is a week and an hour in UTC: 18:00 stays 18:00.
    assert jobs.next_due(job, SUNDAY_CDT) == SUNDAY_CST
    assert SUNDAY_CST - SUNDAY_CDT == timedelta(days=7, hours=1)
    for due in (SUNDAY_CDT, SUNDAY_CST):
        local = due.astimezone(recurrence.zone(CHICAGO))
        assert (local.weekday(), local.hour, local.minute) == (6, 18, 0)


@needs_zones
async def test_an_at_job_never_run_waits_for_its_time(engine: AsyncEngine, clock: _Clock) -> None:
    job = _sunday_post()
    await _start(engine, job)
    assert clock.waits[0] == (SUNDAY_CDT - WEDNESDAY).total_seconds() + AT_JITTER
    (row,) = await _runs(engine, "weekly-post")
    assert (row.outcome, row.summary) == ("ok", "posted")
    assert jobs._now() - timedelta(seconds=AT_JITTER) == SUNDAY_CDT


@needs_zones
async def test_an_at_job_lands_on_time_each_week_with_no_drift(engine: AsyncEngine, clock: _Clock) -> None:
    clock.ticks = 3

    async def slow(_: AsyncSession) -> str:
        clock.now += timedelta(minutes=7)  # a run that takes a while
        return "posted"

    job = jobs.register_job("weekly-post", at=jobs.on_days("sun", "18:00", CHICAGO), run=slow)
    await _start(engine, job)
    # Each tick wakes at 18:00 Chicago plus the jitter, however long the run before took.
    assert clock.woke == [
        SUNDAY_CDT + timedelta(seconds=AT_JITTER),
        SUNDAY_CST + timedelta(seconds=AT_JITTER),
        SUNDAY_CST + timedelta(days=7, seconds=AT_JITTER),
    ]
    assert [r.outcome for r in await _runs(engine, "weekly-post")] == ["ok", "ok", "ok"]


@needs_zones
async def test_an_at_job_missed_while_down_runs_once_then_keeps_its_times(
    engine: AsyncEngine, clock: _Clock
) -> None:
    # Down for three Sundays: one run soon after start, not three.
    clock.now = SUNDAY_CST + timedelta(days=17)  # Wednesday Nov 18
    clock.ticks = 2
    calls: list[int] = []

    async def run(_: AsyncSession) -> None:
        calls.append(1)

    job = jobs.register_job("weekly-post", at=jobs.on_days("sun", "18:00", CHICAGO), run=run)
    await _add_run(engine, "weekly-post", SUNDAY_CDT, "ok")
    await _start(engine, job)
    assert clock.waits[0] == AT_JITTER
    next_sunday = datetime(2026, 11, 23, 0, 0, tzinfo=timezone.utc)
    assert clock.woke[1] == next_sunday + timedelta(seconds=AT_JITTER)
    assert calls == [1, 1]


@needs_zones
async def test_an_at_job_that_ran_since_its_time_waits_for_the_next(engine: AsyncEngine, clock: _Clock) -> None:
    job = _sunday_post()
    clock.now = SUNDAY_CDT + timedelta(days=3)
    await _add_run(engine, "weekly-post", SUNDAY_CDT + timedelta(seconds=2), "ok")
    assert await jobs._first_delay_at(engine, job) == (SUNDAY_CST - clock.now).total_seconds() + AT_JITTER


@needs_zones
async def test_an_at_tick_skips_when_another_process_ran_this_time(engine: AsyncEngine, clock: _Clock) -> None:
    job = _sunday_post()
    clock.now = SUNDAY_CDT + timedelta(seconds=4)
    await _add_run(engine, "weekly-post", SUNDAY_CDT + timedelta(seconds=1), "ok")
    skipped = await jobs.run_scheduled(engine, job)
    assert skipped.outcome == "skipped"
    # A run before the time doesn't count for it.
    clock.now = SUNDAY_CST + timedelta(seconds=4)
    assert (await jobs.run_scheduled(engine, job)).outcome == "ok"


@needs_zones
async def test_an_at_job_whose_rule_has_ended_stops(engine: AsyncEngine, clock: _Clock) -> None:
    ended = recurrence.Recurrence(
        rule="FREQ=WEEKLY;BYDAY=SU;UNTIL=20261001", start=date(2026, 1, 4), times=["18:00"], time_zone=CHICAGO
    )
    job = jobs.register_job("old-post", at=ended, run=_says("x"))
    await jobs._loop(engine, job)  # returns: no _Stop, no wait
    assert clock.waits == []
    assert jobs.every_seconds(job) is None


@needs_zones
def test_every_seconds_of_an_at_job_is_the_span_to_its_following_time(clock: _Clock) -> None:
    post = _sunday_post()
    # The week the clocks fall back is an hour longer.
    assert jobs.every_seconds(post) == int(timedelta(days=7, hours=1).total_seconds())
    clock.now = SUNDAY_CST + timedelta(days=1)
    assert jobs.every_seconds(post) == int(timedelta(days=7).total_seconds())
    every = jobs.register_job("sync-feeds", every=timedelta(minutes=15), run=_says("x"))
    assert jobs.every_seconds(every) == 900
    assert jobs.every_seconds(jobs.register_job("by-hand", every=None, run=_says("x"))) is None


@needs_zones
async def test_start_jobs_schedules_an_at_job(engine: AsyncEngine) -> None:
    _sunday_post()
    jobs.register_job("by-hand", every=None, run=_says("x"))
    schedules = jobs.start_jobs(engine)
    try:
        assert [t.get_name() for t in schedules] == ["job:weekly-post"]
    finally:
        await jobs.stop_jobs(schedules)


# ------------------------------------------------- keep=: a job's own trim


async def _add_runs_at(engine: AsyncEngine, started: datetime, *names: str) -> None:
    for name in names:
        await _add_run(engine, name, started, "ok")


async def test_keep_trims_only_its_own_jobs_runs(engine: AsyncEngine) -> None:
    busy = jobs.register_job("busy", every=timedelta(minutes=15), run=_says("tick"), keep=timedelta(days=2))
    jobs.register_job("record", every=timedelta(days=1), run=_says("x"))
    three_days = datetime.now(timezone.utc) - timedelta(days=3)
    await _add_runs_at(engine, three_days, "busy", "record")
    await jobs.run_scheduled(engine, busy)
    assert [r.summary for r in await _runs(engine, "busy")] == ["tick"]  # the 3-day-old one is gone
    assert len(await _runs(engine, "record")) == 1  # JOB_RUNS_KEEP_DAYS (30) still keeps it


async def test_keep_can_keep_a_jobs_runs_longer_than_the_setting(engine: AsyncEngine) -> None:
    audit = jobs.register_job("audit", every=timedelta(days=1), run=_says("x"), keep=timedelta(days=3650))
    plain = jobs.register_job("plain", every=timedelta(days=1), run=_says("x"))
    old = datetime.now(timezone.utc) - timedelta(days=100)
    await _add_runs_at(engine, old, "audit", "plain")
    await jobs.run_scheduled(engine, audit)
    await jobs.run_scheduled(engine, plain)
    assert len(await _runs(engine, "audit")) == 2  # kept: inside its ten years
    assert len(await _runs(engine, "plain")) == 1  # trimmed at JOB_RUNS_KEEP_DAYS, as before
