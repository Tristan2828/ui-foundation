"""Scheduled jobs: work that runs every so often inside the
app's own process, such as pulling from an outside service or a nightly
cleanup.

    async def sync_feeds(session: AsyncSession) -> str | None:
        ...
        return f"{added} new"

    register_job("sync-feeds", every=timedelta(minutes=15), run=sync_feeds)

A job runs on one of two schedules:

- `every=`: an interval, counted from each run's start (plus a jitter, so
  it drifts by up to a minute a run).
- `at=`: set times in a time zone, with no drift: `on_days("sun",
  "18:00", "America/Chicago")` for Sunday at 6 pm there, or any
  recurrence.Recurrence (the reminders' rules: an nth weekday, a month
  day, several times a day). Each run is due at the rule's next time,
  read in its zone, so a DST change moves the UTC instant and not the
  local time. A time missed while the app was down runs once, soon after
  it starts, however many were missed; a job with no run kept waits for
  its next time.

        register_job("weekly-post", at=on_days("sun", "18:00", "America/Chicago"), run=post)

Registered jobs start from main.py's lifespan when JOBS_ENABLED (on by
default with APP_ENV=production, off otherwise, so tests and a dev server
run a job only when asked). What every job gets without writing it:

- **One run at a time, across processes.** A lock per job in this process,
  and on Postgres an advisory lock (`pg_try_advisory_lock`) held on its own
  connection for the run. A second process skips rather than waits.
- **Once per interval, across processes.** A scheduled run that finds the
  job started less than `every` ago (another replica, or the process before
  a reload) skips too; an `at=` job skips when it already started since its
  last due time. Each process waits `every` after its own run (or until the
  rule's next time), plus a jitter, so jobs started together don't fire on
  the same second.
- **A restart keeps the schedule.** The first wait after start is counted
  from the job's last run in job_runs, not from the start: an overdue job,
  or one with no run kept, runs within its jitter, and one that ran
  recently waits out the rest of `every`. So a daily job still runs daily
  when the app is redeployed more often than that.
- **Every run is a row in job_runs**: started, finished, outcome (ok,
  failed, skipped), the error, the job's own summary ("12 new"), who
  started it (user_id: the signed-in user of POST /api/jobs/{name}/run,
  null for a scheduled run) and the checked parameters it ran with
  (params, JSON; a scheduled run's defaults, null for a job that takes
  none). Rows older than config.JOB_RUNS_KEEP_DAYS are trimmed after each
  run; `keep=` sets that job's own (a busy job's runs trimmed sooner, a
  job whose runs are a record kept longer), and no other job's.
- **A failure never stops the schedule.** An exception or the timeout is
  logged, sent through report_error and recorded; the next run is on time.
- **Run it now:** POST /api/jobs/{name}/run (409 while it's running);
  GET /api/jobs lists each job's schedule and last run, GET
  /api/jobs/{name} one job's (routers/jobs.py).

A job registered with `every=None` runs only by hand: start_jobs never
schedules it. From inside any run:

- **Parameters:** register_job(..., params=<a pydantic model>). POST
  /api/jobs/{name}/run takes {"params": {...}}, checked against it (an
  empty body is its defaults); `params()` is the checked model.
- **Progress:** `report(done, total, note)`, kept in this process's memory
  while the run goes and shown as the job's `progress` in GET.
- **A log:** `log(line)`, kept with the run (job_runs.log), at most
  MAX_LOG_LINES lines and one more saying how many were dropped.

All three are no-ops outside a run (`params()` is None), so code a job
shares with a script can call them.

A run cancelled by stop_jobs (the app shutting down) is recorded as
failed, "Stopped when the app shut down.", with its log so far.

Not here, by decision: cron expressions, queues, retries with backoff, a
separate worker process.
"""

import asyncio
import contextvars
import hashlib
import json
import logging
import random
import re
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from typing import Final, Literal

from pydantic import BaseModel
from sqlalchemy import func, text
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine
from sqlmodel import col, delete, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import config, recurrence
from foundation_backend.error_reporting import ErrorContext, report_error, scrub
from foundation_backend.models import JobRunRecord

logger = logging.getLogger("app.jobs")

JobFn = Callable[[AsyncSession], Awaitable[str | None]]
Trigger = Literal["schedule", "manual"]
Outcome = Literal["ok", "failed", "skipped"]

MAX_SUMMARY = 500
MAX_LOG_LINES = 2000
STOPPED = "Stopped when the app shut down."
# How long a cancelled run gets to write its row.
_STOPPED_RECORD_SECONDS = 5.0
MAX_JITTER_SECONDS = 60.0
_NAME = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")


@dataclass(frozen=True)
class Job:
    name: str
    # None: run only by hand, or on `at`'s times.
    every: timedelta | None
    run: JobFn
    run_at_start: bool
    timeout: timedelta
    # The model a run's parameters are checked against; None takes none.
    params: type[BaseModel] | None = None
    # Set times in a zone, instead of `every`.
    at: recurrence.Recurrence | None = None
    # How long this job's job_runs rows are kept; None: JOB_RUNS_KEEP_DAYS.
    keep: timedelta | None = None

    @property
    def scheduled(self) -> bool:
        """Whether start_jobs runs it: an interval or set times, not by hand only."""
        return self.every is not None or self.at is not None


JOBS: dict[str, Job] = {}


class _Unset:
    """`every` left out, which only `at=` may do."""


_UNSET: Final = _Unset()
# Where an `at=` rule built here starts: any day before every run.
_AT_START = date(2000, 1, 3)


def on_days(days: str, time_of_day: str | time, time_zone: str) -> recurrence.Recurrence:
    """An `at=` schedule: these weekdays ("sun", "mon,wed,fri"), at this
    time ("18:00"), in this IANA zone ("America/Chicago", "UTC"). The
    reminders' weekday rule (recurrence.from_weekdays)."""
    return recurrence.from_weekdays(days, time_of_day, time_zone, start=_AT_START)


def register_job(
    name: str,
    *,
    every: timedelta | None | _Unset = _UNSET,
    at: recurrence.Recurrence | None = None,
    run: JobFn,
    run_at_start: bool = False,
    timeout: timedelta = timedelta(minutes=5),
    params: type[BaseModel] | None = None,
    keep: timedelta | None = None,
) -> Job:
    """Adds a job. `run` gets a session of its own and returns a short
    summary of what it did, or None. Its schedule is one of:

    - `every=`: an interval from each run's start;
    - `at=`: set times in a zone (on_days(), or any recurrence.Recurrence);
    - `every=None`: run only by hand (POST /jobs/{name}/run, start_job).

    `run_at_start`: the first run comes soon after startup (after the
    jitter) rather than at the schedule's next time. `params`: a pydantic
    model a run's parameters are checked against, read in the run with
    params(); a scheduled run gets its defaults. `keep`: how long this
    job's runs are kept in job_runs, instead of JOB_RUNS_KEEP_DAYS."""
    if not _NAME.match(name):
        raise ValueError(f"Job name {name!r} must be lowercase letters, digits and dashes (it's in a URL).")
    if name in JOBS:
        raise ValueError(f"A job named {name!r} is already registered.")
    if at is not None and not isinstance(every, _Unset):
        raise ValueError(f"Job {name!r}: give every= or at=, not both.")
    if at is None and isinstance(every, _Unset):
        raise ValueError(
            f"Job {name!r}: give every= (an interval), at= (set times) or every=None (run only by hand)."
        )
    interval = None if isinstance(every, _Unset) else every
    if (interval is not None and interval <= timedelta(0)) or timeout <= timedelta(0):
        raise ValueError(f"Job {name!r}: every and timeout must be more than zero.")
    if keep is not None and keep <= timedelta(0):
        raise ValueError(f"Job {name!r}: keep must be more than zero.")
    if at is not None and at.from_completion:
        raise ValueError(f"Job {name!r}: an at= rule repeats on its schedule, not from completion.")
    if interval is None and at is None and run_at_start:
        raise ValueError(f"Job {name!r}: run_at_start needs a schedule; with every=None it runs only by hand.")
    if (interval is not None or at is not None) and params is not None:
        try:
            params.model_validate({})
        except ValueError:
            raise ValueError(
                f"Job {name!r}: a scheduled run takes its params' defaults, so every field needs one."
            ) from None
    job = Job(
        name=name,
        every=interval,
        run=run,
        run_at_start=run_at_start,
        timeout=timeout,
        params=params,
        at=at,
        keep=keep,
    )
    JOBS[name] = job
    return job


def next_due(job: Job, after: datetime) -> datetime | None:
    """An `at=` job's first time strictly after `after` (UTC), or None
    when its rule has ended (UNTIL passed, COUNT used up)."""
    if job.at is None:
        raise ValueError(f"Job {job.name!r} has no set times.")
    return recurrence.next_after(job.at, after)


def every_seconds(job: Job) -> int | None:
    """The job's interval in seconds, as GET /jobs shows it (everySeconds).
    For an `at=` job, the span between its next two times (a week for a
    weekly one); None for a job run only by hand or a rule that has ended."""
    if job.every is not None:
        return int(job.every.total_seconds())
    if job.at is None:
        return None
    found = recurrence.occurrences(job.at, _now(), 2)
    return int((found[1] - found[0]).total_seconds()) if len(found) == 2 else None


def keeps(job: Job) -> timedelta:
    """How long the job's runs are kept in job_runs."""
    return job.keep if job.keep is not None else timedelta(days=config.JOB_RUNS_KEEP_DAYS)


class AlreadyRunning(Exception):
    """The job is running, in this process or another."""


# ---------------------------------------------------------------- locking


@dataclass
class _Held:
    name: str
    conn: AsyncConnection | None


_local: dict[str, asyncio.Lock] = {}


def _lock_key(name: str) -> int:
    """The job's advisory-lock key: stable across processes and releases."""
    return int.from_bytes(hashlib.sha256(f"job:{name}".encode()).digest()[:8], "big", signed=True)


def _is_postgres(engine: AsyncEngine) -> bool:
    return engine.dialect.name == "postgresql"


async def _try_pg_lock(engine: AsyncEngine, name: str) -> AsyncConnection | None:
    """The connection holding the job's advisory lock, or None if another
    connection holds it. Committed at once: the lock is the connection's,
    not a transaction's, so nothing sits idle in a transaction for the run."""
    conn = await engine.connect()
    try:
        got = await conn.scalar(text("SELECT pg_try_advisory_lock(:key)"), {"key": _lock_key(name)})
        await conn.commit()
    except BaseException:
        await conn.close()
        raise
    if not got:
        await conn.close()
        return None
    return conn


async def _release_pg_lock(conn: AsyncConnection, name: str) -> None:
    try:
        await conn.execute(text("SELECT pg_advisory_unlock(:key)"), {"key": _lock_key(name)})
        await conn.commit()
    except Exception:
        # A pooled connection must never keep the lock: drop it, and
        # Postgres releases the lock with the session.
        logger.exception("job %s: releasing its lock failed; dropping the connection", name)
        await conn.invalidate()
    finally:
        await conn.close()


async def _acquire(engine: AsyncEngine, name: str) -> _Held | None:
    lock = _local.setdefault(name, asyncio.Lock())
    if lock.locked():
        return None
    await lock.acquire()
    try:
        conn = await _try_pg_lock(engine, name) if _is_postgres(engine) else None
    except BaseException:
        lock.release()
        raise
    if _is_postgres(engine) and conn is None:
        lock.release()
        return None
    return _Held(name=name, conn=conn)


async def _release(held: _Held) -> None:
    try:
        if held.conn is not None:
            await _release_pg_lock(held.conn, held.name)
    finally:
        _local[held.name].release()


# A bigint advisory lock as pg_locks shows it: the key's high 32 bits in
# classid, the low 32 in objid, objsubid 1, in this database.
_PG_LOCK_HELD = text(
    "SELECT EXISTS (SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND granted"
    " AND database = (SELECT oid FROM pg_database WHERE datname = current_database())"
    " AND classid::bigint = :high AND objid::bigint = :low AND objsubid = 1)"
)


async def is_running(engine: AsyncEngine, name: str) -> bool:
    """Whether the job is running here or, on Postgres, in any process.
    Postgres's side is read from pg_locks, never by taking the lock: a
    look (GET /jobs) at the moment a tick starts mustn't make it skip."""
    if _local.get(name, asyncio.Lock()).locked():
        return True
    if not _is_postgres(engine):
        return False
    key = _lock_key(name) & 0xFFFFFFFFFFFFFFFF
    async with engine.connect() as conn:
        held = await conn.scalar(_PG_LOCK_HELD, {"high": key >> 32, "low": key & 0xFFFFFFFF})
    return bool(held)


# ---------------------------------------------------------------- inside a run


@dataclass(frozen=True)
class Progress:
    """How far a run has got, as it last said with report()."""

    done: int
    total: int | None
    note: str | None


@dataclass
class _RunState:
    name: str
    params: BaseModel | None
    lines: list[str]
    dropped: int = 0
    # Whoever started the run (users.id); None for a scheduled one.
    user_id: int | None = None

    def params_json(self) -> str | None:
        """The checked parameters as job_runs.params holds them."""
        if self.params is None:
            return None
        return json.dumps(self.params.model_dump(mode="json"), ensure_ascii=False)

    def log_text(self) -> str | None:
        if not self.lines:
            return None
        lines = self.lines
        if self.dropped:
            more = "line" if self.dropped == 1 else "lines"
            lines = [*lines, f"... {self.dropped} more {more} not kept (at most {MAX_LOG_LINES})."]
        return "\n".join(lines)


_run: contextvars.ContextVar[_RunState | None] = contextvars.ContextVar("foundation_job_run", default=None)
_progress: dict[str, Progress] = {}


def params() -> BaseModel | None:
    """The run's parameters, checked against the job's `params` model;
    None outside a run or for a job that takes none."""
    state = _run.get()
    return state.params if state is not None else None


def report(done: int, total: int | None = None, note: str | None = None) -> None:
    """Says how far the run has got ("34 of 90", the thing in hand); GET
    /jobs/{name} shows the last one while the run goes. A no-op outside a run."""
    state = _run.get()
    if state is not None:
        _progress[state.name] = Progress(done=done, total=total, note=note)


def log(line: str) -> None:
    """Adds a line to the run's log, kept with the run in job_runs (the
    first MAX_LOG_LINES of them). A no-op outside a run."""
    state = _run.get()
    if state is None:
        return
    for part in line.splitlines() or [""]:
        if len(state.lines) < MAX_LOG_LINES:
            state.lines.append(part)
        else:
            state.dropped += 1


def progress(name: str) -> Progress | None:
    """The job's progress while it runs in this process; None otherwise."""
    return _progress.get(name)


# ---------------------------------------------------------------- running


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def _record(
    engine: AsyncEngine,
    name: str,
    trigger: Trigger,
    started_at: datetime,
    outcome: Outcome,
    *,
    error: str | None = None,
    summary: str | None = None,
    state: _RunState | None = None,
) -> JobRunRecord:
    """Writes the run, and trims the job's runs older than it keeps them
    (its `keep`, or config.JOB_RUNS_KEEP_DAYS).
    `state` is the run's own (who started it, its parameters, its log);
    None for a skipped run, which ran nothing."""
    finished_at = _now()
    async with AsyncSession(engine, expire_on_commit=False) as session:
        row = JobRunRecord(
            job=name,
            trigger=trigger,
            started_at=started_at,
            finished_at=finished_at,
            outcome=outcome,
            error=error,
            summary=summary,
            log=state.log_text() if state is not None else None,
            user_id=state.user_id if state is not None else None,
            params=state.params_json() if state is not None else None,
        )
        session.add(row)
        job = JOBS.get(name)
        cutoff = finished_at - (keeps(job) if job is not None else timedelta(days=config.JOB_RUNS_KEEP_DAYS))
        await session.exec(
            delete(JobRunRecord).where(col(JobRunRecord.job) == name, col(JobRunRecord.started_at) < cutoff)
        )
        await session.commit()
        return row


def _context(job: Job, trigger: Trigger) -> ErrorContext:
    return ErrorContext(source="server", route=f"job {job.name}", tags={"job": job.name, "trigger": trigger})


async def _execute(
    engine: AsyncEngine,
    job: Job,
    trigger: Trigger,
    run_params: BaseModel | None = None,
    user_id: int | None = None,
) -> JobRunRecord:
    """Runs the job (its lock already held) and records how it went."""
    started_at = _now()
    seconds = job.timeout.total_seconds()
    deadline = asyncio.timeout(seconds)
    state = _RunState(name=job.name, params=run_params, lines=[], user_id=user_id)
    token = _run.set(state)
    try:
        try:
            async with deadline:
                async with AsyncSession(engine) as session:
                    result = await job.run(session)
        except asyncio.CancelledError:
            await _record_stopped(engine, job, trigger, started_at, state)
            raise
        except Exception as exc:
            # A TimeoutError of the job's own (an HTTP call, say) is a failure
            # like any other; only the deadline expiring is the job's timeout.
            if isinstance(exc, TimeoutError) and deadline.expired():
                message = f"Timed out after {seconds:g} s."
                logger.error("job %s: %s", job.name, message)
                report_error(TimeoutError(f"Job {job.name} timed out after {seconds:g} s."), _context(job, trigger))
                return await _record(engine, job.name, trigger, started_at, "failed", error=message, state=state)
            logger.exception("job %s failed", job.name)
            report_error(exc, _context(job, trigger))
            return await _record(
                engine,
                job.name,
                trigger,
                started_at,
                "failed",
                error=scrub(f"{type(exc).__name__}: {exc}"),
                state=state,
            )
        summary = result.strip()[:MAX_SUMMARY] if isinstance(result, str) and result.strip() else None
        return await _record(engine, job.name, trigger, started_at, "ok", summary=summary, state=state)
    finally:
        _run.reset(token)
        _progress.pop(job.name, None)


async def _record_stopped(engine: AsyncEngine, job: Job, trigger: Trigger, started_at: datetime, state: _RunState) -> None:
    """A run cancelled mid-way (stop_jobs, as the app shuts down) still
    leaves its row, so the last run shown isn't an older one. A best
    effort: shielded from a second cancel and given a few seconds."""
    write = asyncio.ensure_future(
        asyncio.wait_for(
            _record(engine, job.name, trigger, started_at, "failed", error=STOPPED, state=state),
            _STOPPED_RECORD_SECONDS,
        )
    )
    try:
        await asyncio.shield(write)
    except BaseException:
        logger.exception("job %s: its stopped run couldn't be recorded", job.name)


async def _run_held(
    engine: AsyncEngine,
    job: Job,
    trigger: Trigger,
    held: _Held,
    run_params: BaseModel | None = None,
    user_id: int | None = None,
) -> JobRunRecord:
    try:
        return await _execute(engine, job, trigger, run_params, user_id)
    finally:
        await _release(held)


async def _last_started(engine: AsyncEngine, name: str) -> datetime | None:
    async with AsyncSession(engine) as session:
        result = await session.exec(
            select(func.max(JobRunRecord.started_at)).where(
                col(JobRunRecord.job) == name, col(JobRunRecord.outcome) != "skipped"
            )
        )
        last = result.one()
    # SQLite hands back a naive time; every time stored here is UTC.
    return last.replace(tzinfo=timezone.utc) if last is not None and last.tzinfo is None else last


async def run_scheduled(engine: AsyncEngine, job: Job) -> JobRunRecord:
    """One tick of the schedule: run the job, or record why it was skipped."""
    if not job.scheduled:
        raise ValueError(f"Job {job.name!r} runs only by hand; it has no schedule.")
    started_at = _now()
    held = await _acquire(engine, job.name)
    if held is None:
        return await _record(engine, job.name, "schedule", started_at, "skipped", summary="Already running.")
    # From here the lock is released whatever happens before the run takes
    # it over: one database error reading the last run would otherwise
    # leave the job "Already running", here and in every replica, until a
    # restart.
    try:
        last = await _last_started(engine, job.name)
        ran_recently = last is not None and _ran_since_due(job, last, started_at)
        defaults = job.params.model_validate({}) if job.params is not None and not ran_recently else None
    except BaseException:
        await _release(held)
        raise
    if ran_recently:
        assert last is not None
        await _release(held)
        ago = int((started_at - last).total_seconds())
        return await _record(
            engine, job.name, "schedule", started_at, "skipped", summary=f"Ran {ago} s ago, in another process."
        )
    return await _run_held(engine, job, "schedule", held, defaults)


_manual: set[asyncio.Task[JobRunRecord]] = set()


def check_params(job: Job, given: BaseModel | dict[str, object] | None) -> BaseModel | None:
    """The run's parameters checked against the job's model: None, a dict
    or the model itself; nothing given is the model's defaults. Raises
    pydantic's ValidationError when they don't fit, and ValueError for
    parameters given to a job that takes none."""
    if job.params is None:
        if given is not None:
            raise ValueError(f"Job {job.name!r} takes no parameters.")
        return None
    if isinstance(given, job.params):
        return given
    if isinstance(given, BaseModel):
        raise ValueError(f"Job {job.name!r} takes {job.params.__name__}, not {type(given).__name__}.")
    return job.params.model_validate(given if given is not None else {})


async def start_job(
    engine: AsyncEngine,
    job: Job,
    *,
    params: BaseModel | dict[str, object] | None = None,
    user_id: int | None = None,
) -> asyncio.Task[JobRunRecord]:
    """Starts a run now, in the background; AlreadyRunning if it's running.
    `params` is checked first (check_params), so a bad one starts nothing.
    `user_id` is whoever started it (users.id), kept with the run; None
    for a run started from code with no user."""
    run_params = check_params(job, params)
    held = await _acquire(engine, job.name)
    if held is None:
        raise AlreadyRunning(job.name)
    task = asyncio.create_task(_run_held(engine, job, "manual", held, run_params, user_id))
    _manual.add(task)
    task.add_done_callback(_manual.discard)
    return task


# ---------------------------------------------------------------- schedule


# The schedule's own sleep, apart from asyncio's so a test can fake time.
_sleep = asyncio.sleep


# A timer can wake a little early (by a clock tick, ~16 ms on Windows).
_TIMER_SLACK = timedelta(seconds=1)


def _ran_since_due(job: Job, last: datetime, now: datetime) -> bool:
    """Whether the run that started at `last` is the one due by `now`, so
    a tick now would run it twice (another replica ran it, or the process
    before a reload).

    - `every`: it started less than `every` ago. The slack is for this
      process's own timer: at most a second, a tenth of a short interval.
    - `at`: no time of the rule came between it and now (a second of
      slack, as the tick comes at the time plus the jitter)."""
    if job.at is not None:
        due = next_due(job, last)
        return due is None or due > now + _TIMER_SLACK
    every = _every(job)
    slack = min(_TIMER_SLACK, every / 10)
    return now - last < every - slack


def _every(job: Job) -> timedelta:
    if job.every is None:
        raise ValueError(f"Job {job.name!r} has no interval.")
    return job.every


def _jitter(job: Job) -> float:
    if job.at is not None:
        # Several times a day can be minutes apart; the rule's own times are
        # never closer than a minute, so a few seconds spread processes enough.
        return random.uniform(0, min(MAX_JITTER_SECONDS, 5.0))
    return random.uniform(0, min(MAX_JITTER_SECONDS, _every(job).total_seconds() / 10))


def _seconds_until(moment: datetime) -> float:
    return max(0.0, (moment - _now()).total_seconds())


async def _first_delay(engine: AsyncEngine, job: Job) -> float:
    """Seconds until the schedule's first tick in this process, carried on
    from the job's own history so a restart doesn't put it back a whole
    `every`. Always at least the jitter, so processes started together
    spread out (and the skip check stops a second run).

    - `run_at_start`: the jitter, whatever the history.
    - Last run older than `every`, or none in job_runs (never run, or its
      rows aged out): the jitter, so it runs soon after start. Each job
      runs once; nothing repeats until `every` has passed.
    - Last run recent: the rest of `every` from that start, plus the jitter.

    The last run is the last one that started, ok, failed or by hand; a
    skipped tick didn't run. A run cut off by a shutdown is a failed row
    too. If job_runs can't be read, the wait is a whole `every`, as if the
    job had just run."""
    every = _every(job)
    jitter = _jitter(job)
    if job.run_at_start:
        return jitter
    try:
        last = await _last_started(engine, job.name)
    except Exception:
        logger.exception("job %s: its last run couldn't be read; waiting a whole interval", job.name)
        return every.total_seconds() + jitter
    if last is None:
        return jitter
    # A start in the future (a clock moved back) waits no more than `every`.
    rest = min(every, last + every - _now()).total_seconds()
    return jitter + max(0.0, rest)


async def _first_delay_at(engine: AsyncEngine, job: Job) -> float | None:
    """An `at=` job's first wait in this process; None when its rule has
    ended. Never a catch-up per missed time: one run at most.

    - `run_at_start`: the jitter.
    - A time has come since the last run (the app was down for it): the
      jitter, so it runs once, soon after start.
    - Otherwise, and with no run kept: until the next time, plus the jitter.
      If job_runs can't be read, the same: a missed time isn't caught up."""
    jitter = _jitter(job)
    if job.run_at_start:
        return jitter
    now = _now()
    try:
        last = await _last_started(engine, job.name)
    except Exception:
        logger.exception("job %s: its last run couldn't be read; waiting for its next time", job.name)
        last = None
    if last is not None:
        due = next_due(job, last)
        if due is not None and due <= now:
            return jitter
    following = next_due(job, now)
    return None if following is None else _seconds_until(following) + jitter


async def _tick(engine: AsyncEngine, job: Job) -> None:
    try:
        await run_scheduled(engine, job)
    except Exception as exc:
        # Recording failed (the database is down, say): the run is
        # lost, the schedule isn't.
        logger.exception("job %s: the run couldn't be recorded", job.name)
        report_error(exc, _context(job, "schedule"))


async def _loop(engine: AsyncEngine, job: Job) -> None:
    if job.at is not None:
        await _loop_at(engine, job)
        return
    delay = await _first_delay(engine, job)
    while True:
        await _sleep(delay)
        await _tick(engine, job)
        delay = _every(job).total_seconds() + _jitter(job)


async def _loop_at(engine: AsyncEngine, job: Job) -> None:
    """Each wait is to the rule's next time after the tick began, not a
    span from the run, so it never drifts; a time that came while the run
    went runs once, right after it."""
    delay = await _first_delay_at(engine, job)
    while delay is not None:
        await _sleep(delay)
        began = _now()
        await _tick(engine, job)
        following = next_due(job, began)
        delay = None if following is None else _seconds_until(following) + _jitter(job)
    logger.info("job %s: its rule has no more times; its schedule ends", job.name)


def start_jobs(engine: AsyncEngine) -> list[asyncio.Task[None]]:
    """Starts every registered job's schedule (main.py's lifespan); a job
    run only by hand (every=None) has none."""
    return [
        asyncio.create_task(_loop(engine, job), name=f"job:{job.name}")
        for job in JOBS.values()
        if job.scheduled
    ]


async def stop_jobs(tasks: list[asyncio.Task[None]]) -> None:
    """Cancels the schedules and any run started by hand. A run cut off
    here is recorded as failed (STOPPED), with its log so far."""
    pending = [*tasks, *_manual]
    for task in pending:
        task.cancel()
    await asyncio.gather(*pending, return_exceptions=True)
