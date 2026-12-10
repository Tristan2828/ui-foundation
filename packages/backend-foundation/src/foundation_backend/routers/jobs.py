"""GET /jobs, GET /jobs/{name} and POST /jobs/{name}/run (openapi.yaml
listJobs, getJob, runJob): the jobs (jobs.py), each one's schedule (or
none, for a job run only by hand), its progress while it runs, its last
run with its log, and a way to run one now, with parameters.

Signed in, like every other read here. Who may run a job by hand, and who
may read a run's details (its log, error and parameters), is the app's to
say with `allow_jobs`; until it does, nobody may do either. Everyone signed
in still sees each job's schedule, whether it is running and how its last
run ended. A run started here keeps who started it (job_runs.user_id) and
its checked parameters (job_runs.params), and the run shows both (userId,
params). A run started here goes on in the background, so a long job never
holds the request: the answer is the job with `running: true`, and GET
shows its progress and then the run.
"""

from collections.abc import Callable

from fastapi import APIRouter, Body, Depends, HTTPException
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncEngine
from sqlmodel import col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import db, jobs
from foundation_backend.models import JobRunRecord, User
from foundation_backend.openapi_responses import CONFLICT, NOT_FOUND, SERVER_ERROR, UNAUTHORIZED, VALIDATION, ResponsesDict
from foundation_backend.routers.auth import get_current_user
from foundation_backend.schemas import HTTPErrorBody, JobOut, JobProgressOut, JobRunOut, RunJobIn

router = APIRouter(tags=["jobs"])

# Whether this signed-in user may do this to this job.
JobRule = Callable[[User, jobs.Job], bool]


def nobody(user: User, job: jobs.Job) -> bool:
    """The default: no one runs a job by hand or reads its runs' details."""
    return False


def any_signed_in_user(user: User, job: jobs.Job) -> bool:
    """Everyone signed in: right only where every account is trusted (sign-up off)."""
    return True


_may_run: JobRule = nobody
_may_read: JobRule = nobody

FORBIDDEN: ResponsesDict = {403: {"model": HTTPErrorBody, "description": "This account may not run this job."}}


def allow_jobs(*, run: JobRule, read: JobRule | None = None) -> None:
    """Who may run a job by hand (POST /jobs/{name}/run) and who may read a
    run's details: its log, error and parameters in GET /jobs and GET
    /jobs/{name}. `read` left out is the same as `run`. Each is called with
    the signed-in user and the job. Called once, at import, as jobs are
    registered:

        allow_jobs(run=lambda user, job: user.email == "me@example.com")

    Until it is called, nobody may do either: with sign-up open anyone can
    make an account, and a job runs with the app's whole database. A
    scheduled run needs no one's leave."""
    global _may_run, _may_read
    _may_run = run
    _may_read = read if read is not None else run


def get_jobs_engine() -> AsyncEngine:
    """The engine jobs run on: a dependency, so tests can point it elsewhere."""
    return db.engine


async def _status(engine: AsyncEngine, job: jobs.Job, user: User) -> JobOut:
    async with AsyncSession(engine) as session:
        result = await session.exec(
            select(JobRunRecord)
            .where(col(JobRunRecord.job) == job.name, col(JobRunRecord.outcome) != "skipped")
            .order_by(col(JobRunRecord.started_at).desc(), col(JobRunRecord.id).desc())
            .limit(1)
        )
        last = result.first()
    running = await jobs.is_running(engine, job.name)
    progress = jobs.progress(job.name) if running else None
    return JobOut(
        name=job.name,
        every_seconds=int(job.every.total_seconds()) if job.every is not None else None,
        timeout_seconds=int(job.timeout.total_seconds()),
        running=running,
        progress=JobProgressOut.model_validate(progress) if progress is not None else None,
        last_run=_run_out(last, show_details=_may_read(user, job)) if last is not None else None,
    )


def _run_out(record: JobRunRecord, *, show_details: bool) -> JobRunOut:
    """The run, with its log, error and parameters only for whom may read them."""
    run = JobRunOut.model_validate(record)
    if show_details:
        return run
    return run.model_copy(update={"log": [], "error": None, "params": None})


def _job(name: str) -> jobs.Job:
    job = jobs.JOBS.get(name)
    if job is None:
        raise HTTPException(status_code=404, detail=f"No job named {name!r}.")
    return job


@router.get("/jobs", response_model=list[JobOut], responses={**UNAUTHORIZED, **SERVER_ERROR})
async def list_jobs(
    user: User = Depends(get_current_user),
    engine: AsyncEngine = Depends(get_jobs_engine),
) -> list[JobOut]:
    return [await _status(engine, job, user) for job in jobs.JOBS.values()]


@router.get("/jobs/{name}", response_model=JobOut, responses={**UNAUTHORIZED, **NOT_FOUND, **SERVER_ERROR})
async def get_job(
    name: str,
    user: User = Depends(get_current_user),
    engine: AsyncEngine = Depends(get_jobs_engine),
) -> JobOut:
    return await _status(engine, _job(name), user)


@router.post(
    "/jobs/{name}/run",
    status_code=202,
    response_model=JobOut,
    responses={**UNAUTHORIZED, **FORBIDDEN, **NOT_FOUND, **CONFLICT, **VALIDATION, **SERVER_ERROR},
)
async def run_job(
    name: str,
    body: RunJobIn | None = Body(default=None),
    user: User = Depends(get_current_user),
    engine: AsyncEngine = Depends(get_jobs_engine),
) -> JobOut:
    job = _job(name)
    if not _may_run(user, job):
        raise HTTPException(status_code=403, detail=f"This account may not run {name}.")
    given = body.params if body is not None else None
    try:
        run_params = jobs.check_params(job, given)
    except ValidationError as exc:
        # The foundation's validation envelope, each error under body.params.
        raise RequestValidationError(
            [{**error, "loc": ("body", "params", *error["loc"])} for error in exc.errors()]
        ) from None
    except ValueError as exc:
        raise RequestValidationError(
            [{"loc": ("body", "params"), "msg": str(exc), "type": "value_error"}]
        ) from None
    try:
        await jobs.start_job(engine, job, params=run_params, user_id=user.id)
    except jobs.AlreadyRunning:
        raise HTTPException(status_code=409, detail=f"{name} is already running.") from None
    return await _status(engine, job, user)
