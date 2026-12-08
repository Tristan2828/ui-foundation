"""GET /jobs, GET /jobs/{name} and POST /jobs/{name}/run (openapi.yaml
listJobs, getJob, runJob): the jobs (jobs.py), each one's schedule (or
none, for a job run only by hand), its progress while it runs, its last
run with its log, and a way to run one now, with parameters.

Signed in, like every other read here; jobs aren't anyone's own, so any
signed-in user sees and runs them all. A run started here keeps who
started it (job_runs.user_id) and its checked parameters (job_runs.params),
and the run shows both (userId, params). A run started here goes on in the
background, so a long job never holds the request: the answer is the job
with `running: true`, and GET shows its progress and then the run.
"""

from fastapi import APIRouter, Body, Depends, HTTPException
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncEngine
from sqlmodel import col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import db, jobs
from foundation_backend.models import JobRunRecord, User
from foundation_backend.openapi_responses import CONFLICT, NOT_FOUND, SERVER_ERROR, UNAUTHORIZED, VALIDATION
from foundation_backend.routers.auth import get_current_user
from foundation_backend.schemas import JobOut, JobProgressOut, JobRunOut, RunJobIn

router = APIRouter(tags=["jobs"])


def get_jobs_engine() -> AsyncEngine:
    """The engine jobs run on: a dependency, so tests can point it elsewhere."""
    return db.engine


async def _status(engine: AsyncEngine, job: jobs.Job) -> JobOut:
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
        last_run=JobRunOut.model_validate(last) if last is not None else None,
    )


def _job(name: str) -> jobs.Job:
    job = jobs.JOBS.get(name)
    if job is None:
        raise HTTPException(status_code=404, detail=f"No job named {name!r}.")
    return job


@router.get("/jobs", response_model=list[JobOut], responses={**UNAUTHORIZED, **SERVER_ERROR})
async def list_jobs(
    _: User = Depends(get_current_user),
    engine: AsyncEngine = Depends(get_jobs_engine),
) -> list[JobOut]:
    return [await _status(engine, job) for job in jobs.JOBS.values()]


@router.get("/jobs/{name}", response_model=JobOut, responses={**UNAUTHORIZED, **NOT_FOUND, **SERVER_ERROR})
async def get_job(
    name: str,
    _: User = Depends(get_current_user),
    engine: AsyncEngine = Depends(get_jobs_engine),
) -> JobOut:
    return await _status(engine, _job(name))


@router.post(
    "/jobs/{name}/run",
    status_code=202,
    response_model=JobOut,
    responses={**UNAUTHORIZED, **NOT_FOUND, **CONFLICT, **VALIDATION, **SERVER_ERROR},
)
async def run_job(
    name: str,
    body: RunJobIn | None = Body(default=None),
    user: User = Depends(get_current_user),
    engine: AsyncEngine = Depends(get_jobs_engine),
) -> JobOut:
    job = _job(name)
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
    return await _status(engine, job)
