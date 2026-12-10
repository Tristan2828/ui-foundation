"""The foundation's wire schemas: accounts and sign-in, the data
environment, client error reports, scheduled jobs, Web Push, the error
envelopes, and the base every
app schema builds on (CamelModel, Page). Table models (models.py) never
cross this boundary directly.

JSON is camelCase (alias_generator=to_camel + populate_by_name) so Python
stays snake_case internally while matching openapi.yaml on the wire.
"""

import json
from datetime import datetime
from typing import Any, Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from pydantic.alias_generators import to_camel

T = TypeVar("T")

# scrypt reads the password once (one PBKDF2-HMAC pass), so length costs
# little, but a request body still shouldn't be unbounded.
PASSWORD_MAX_LENGTH = 1024


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


class Page(CamelModel, Generic[T]):
    """Matches WidgetListResponse in openapi.yaml: {items, total}. The
    gateway (src/api/gateway/widgets.ts) computes page/pageSize from
    offset/limit client-side — this wire shape is deliberately not the
    UI-owned Page<T> in src/api/contracts.ts.
    """

    items: list[T]
    total: int = Field(ge=0)


class DataEnvironmentOut(CamelModel):
    """DataEnvironment in openapi.yaml: config.DATA_LABEL, null for production data."""

    data_label: str | None


class UserOut(CamelModel):
    id: int
    email: str
    name: str


def _normalize_email(v: str) -> str:
    # Emails are stored lowercased (migration 0003), so login and register
    # must match on the same form — otherwise `Dev@Example.com` registers
    # as a second account alongside `dev@example.com`.
    return v.lower()


class LoginRequest(CamelModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=PASSWORD_MAX_LENGTH)

    _email_lower = field_validator("email")(_normalize_email)


class LoginNextStep(CamelModel):
    """A 202 from POST /auth/login: the password was right, a code is next."""

    next: Literal["totp"]


class TotpLoginRequest(CamelModel):
    code: str = Field(min_length=1, max_length=64)


class RegisterRequest(CamelModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=200)
    password: str = Field(min_length=8, max_length=PASSWORD_MAX_LENGTH)

    _email_lower = field_validator("email")(_normalize_email)

    @field_validator("name")
    @classmethod
    def _no_nul(cls, v: str) -> str:
        # Postgres text can't hold NUL: refused here, not as a 500.
        if "\x00" in v:
            raise ValueError("name can't contain a NUL character")
        return v


class ChangePasswordRequest(CamelModel):
    """POST /auth/password. The new password follows RegisterRequest's rule;
    the current one is only checked, so any length up to the cap is read."""

    current_password: str = Field(min_length=1, max_length=PASSWORD_MAX_LENGTH)
    new_password: str = Field(min_length=8, max_length=PASSWORD_MAX_LENGTH)


class ClientErrorReport(CamelModel):
    """POST /client-errors: a failure the browser saw. Only these fields
    exist, so nothing else from the page can be sent."""

    source: Literal["route", "window", "unhandledrejection", "query", "mutation"]
    type: str = Field(min_length=1, max_length=200)
    message: str = Field(max_length=2000)
    stack: str | None = Field(default=None, max_length=16000)
    route: str | None = Field(default=None, max_length=300)
    method: str | None = Field(default=None, max_length=10)
    status: int | None = Field(default=None, ge=100, le=599)
    release: str | None = Field(default=None, max_length=100)


class HTTPErrorBody(CamelModel):
    detail: str


class ValidationErrorItem(CamelModel):
    loc: list[str | int]
    msg: str
    type: str


class ValidationErrorBody(CamelModel):
    detail: list[ValidationErrorItem]


class JobRunOut(CamelModel):
    """A run of a job (openapi.yaml JobRun)."""

    trigger: Literal["schedule", "manual"]
    started_at: datetime
    finished_at: datetime
    outcome: Literal["ok", "failed", "skipped"]
    error: str | None
    summary: str | None
    # The lines it logged (jobs.log), oldest first; [] for none.
    log: list[str]
    # Whoever started it (users.id); null for a scheduled or skipped run.
    user_id: int | None
    # The checked parameters it ran with; null for a job that takes none.
    params: dict[str, Any] | None

    @field_validator("params", mode="before")
    @classmethod
    def _object(cls, value: object) -> object:
        # job_runs.params is a JSON object as text, or null.
        return json.loads(value) if isinstance(value, str) else value

    @field_validator("log", mode="before")
    @classmethod
    def _lines(cls, value: object) -> object:
        # job_runs.log is the lines joined by newlines, or null.
        if value is None:
            return []
        return value.split("\n") if isinstance(value, str) else value


class JobProgressOut(CamelModel):
    """How far a running job has got (openapi.yaml JobProgress)."""

    done: int
    total: int | None
    note: str | None


class JobOut(CamelModel):
    """A job and its last run (openapi.yaml Job)."""

    name: str
    # None: run only by hand.
    every_seconds: int | None
    timeout_seconds: int
    running: bool
    # The run's last jobs.report while it runs in this process; null otherwise.
    progress: JobProgressOut | None
    last_run: JobRunOut | None


class RunJobIn(CamelModel):
    """POST /jobs/{name}/run's optional body (openapi.yaml RunJob)."""

    # Checked against the job's params model; absent is its defaults.
    params: dict[str, Any] | None = None


class PushPublicKeyOut(CamelModel):
    """GET /push/public-key (openapi.yaml PushPublicKey)."""

    public_key: str


class PushSubscriptionKeys(CamelModel):
    p256dh: str = Field(min_length=1, max_length=100)
    auth: str = Field(min_length=1, max_length=32)


class PushSubscriptionIn(CamelModel):
    """POST /push/subscriptions: what the browser's PushSubscription.toJSON()
    holds. expirationTime (milliseconds, not always whole) is accepted and
    ignored."""

    endpoint: str = Field(min_length=1, max_length=2048)
    keys: PushSubscriptionKeys
    expiration_time: float | None = None


class PushSubscriptionOut(CamelModel):
    """openapi.yaml PushSubscriptionCreated."""

    id: int


class PushDeviceOut(CamelModel):
    """GET /push/subscriptions, one row (openapi.yaml PushDevice): never the
    endpoint or the keys. `endpoint_hash` is how the browser finds itself."""

    id: int
    name: str | None
    created_at: datetime
    endpoint_hash: str


class PushDeviceRenameIn(CamelModel):
    """PATCH /push/subscriptions/{id} (openapi.yaml PushDeviceRename).
    Trimmed by the route, which checks its length then."""

    name: str


class PushTestIn(CamelModel):
    """POST /push/subscriptions/{id}/test (openapi.yaml PushTestRequest):
    the app's own path the notification opens."""

    url: str = Field(min_length=1, max_length=2048)


# The longest line and the most lines in one POST /voice/lines.
VOICE_TEXT_MAX_LENGTH = 200
VOICE_TEXTS_MAX = 100


class VoiceLinesIn(CamelModel):
    """POST /voice/lines (openapi.yaml VoiceLinesRequest): the lines to
    render, in the order a screen first says them. Each is trimmed, then
    1 to 200 characters (a 422 otherwise)."""

    texts: list[str] = Field(min_length=1, max_length=VOICE_TEXTS_MAX)

    @field_validator("texts")
    @classmethod
    def _trimmed(cls, texts: list[str]) -> list[str]:
        trimmed = [text.strip() for text in texts]
        for text in trimmed:
            if not text:
                raise ValueError("A line can't be empty.")
            if len(text) > VOICE_TEXT_MAX_LENGTH:
                raise ValueError(f"A line is at most {VOICE_TEXT_MAX_LENGTH} characters.")
        return trimmed


class VoiceLineOut(CamelModel):
    """One rendered line (openapi.yaml VoiceLine): its text, trimmed, and
    the id its clip is fetched by (GET /voice/lines/{id})."""

    text: str
    id: str


class VoiceLinesOut(CamelModel):
    """openapi.yaml VoiceLines: one per text sent, in the same order."""

    lines: list[VoiceLineOut]
