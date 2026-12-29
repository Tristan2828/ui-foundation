"""The foundation's table models: accounts, sessions, sign-in limits, the
TOTP step, AI chats' OAuth, the audit log of every write, and scheduled jobs' runs.
DB shape only. Column names stay
snake_case; JSON casing lives in schemas.py, never here. Table models are
never returned directly from a router.

Importing this module puts these tables on `SQLModel.metadata`, beside an
app's own (its `app/models.py` re-exports them). An app's migrations
create them; `migrations/` here holds reference copies.

Web Push's `PushSubscription` (push_models.py) and the package's
`Reminder` (reminders_models.py) are apart: they reach the metadata
only for an app that uses them, by importing push or that model, so an
app without push, or with reminders in its own table, gets no table it
didn't ask for from `create_all` or autogenerate. Both still import from
here, loaded on first use. Read keys' `ReadKey` (read_keys_models.py) is
apart the same way.
"""

from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import Column, DateTime, Index, Text
from sqlmodel import Field, SQLModel

if TYPE_CHECKING:
    from foundation_backend.push_models import PushSubscription as PushSubscription
    from foundation_backend.reminders_models import Reminder as Reminder
    from foundation_backend.read_keys_models import ReadKey as ReadKey


class User(SQLModel, table=True):
    __tablename__ = "users"

    id: int | None = Field(default=None, primary_key=True)
    email: str = Field(max_length=255, unique=True, index=True)
    name: str = Field(max_length=200)
    password_hash: str = Field(max_length=255)
    # The TOTP secret (base32), or None when the account has no second
    # step. Stored as is: checking a code needs it, so it can't be hashed,
    # and a database dump contains it (docs/deploy.md: encrypt backups).
    totp_secret: str | None = Field(default=None, max_length=64)
    # The last 30-second step a code was accepted for, so a code is never
    # accepted twice. None until the first one.
    totp_last_step: int | None = Field(default=None)
    # When the account was disabled (scripts.disable_user), or None while it
    # can sign in. A disabled account's sign-in answers as a wrong password
    # does, and its sessions, AI chats' connections and reminders stop
    # (accounts.py). Its rows stay, so an app can show it on shared ones.
    disabled_at: datetime | None = Field(default=None, sa_column=Column(DateTime(timezone=True), nullable=True))


class Session(SQLModel, table=True):
    __tablename__ = "sessions"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    # sha256 of the token in the browser's cookie — never the token itself,
    # so a DB dump can't be replayed as a live session. See security.py.
    token_hash: str = Field(max_length=64, unique=True, index=True)
    # SQLModel's default mapping for a bare `datetime` annotation is a
    # timezone-NAIVE column, regardless of the migration's own DDL — an
    # ORM-level type, not a live-schema one, so asyncpg rejects the
    # tz-aware `datetime.now(timezone.utc)` value the auth router inserts.
    # Explicit here so the ORM's understanding matches the migration's
    # `sa.DateTime(timezone=True)`.
    expires_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))


class LoginFailure(SQLModel, table=True):
    """One failed sign-in attempt, counted against two keys: the client's
    IP and the account. login_limits.py reads and prunes them."""

    __tablename__ = "login_failures"

    id: int | None = Field(default=None, primary_key=True)
    # "ip" or "account".
    kind: str = Field(max_length=16)
    # The client IP for "ip"; for "account", sha256 of the normalized
    # email, so the table holds no addresses.
    key: str = Field(max_length=64, index=True)
    failed_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))


class RecoveryCode(SQLModel, table=True):
    __tablename__ = "recovery_codes"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True, ondelete="CASCADE")
    # sha256 of the normalized code, never the code itself.
    code_hash: str = Field(max_length=64)
    used_at: datetime | None = Field(default=None, sa_column=Column(DateTime(timezone=True), nullable=True))


class PendingLogin(SQLModel, table=True):
    """A sign-in whose password was right and whose TOTP code is still to
    come. Single use, short-lived, and like sessions, only its hash is kept."""

    __tablename__ = "pending_logins"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True, ondelete="CASCADE")
    token_hash: str = Field(max_length=64, unique=True, index=True)
    expires_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))
    tries: int = Field(default=0)


class OAuthClient(SQLModel, table=True):
    """An AI chat that registered itself (RFC 7591) to ask for access to the
    app's records. Public client: no secret, PKCE instead (routers/oauth.py)."""

    __tablename__ = "oauth_clients"

    id: int | None = Field(default=None, primary_key=True)
    client_id: str = Field(max_length=64, unique=True, index=True)
    client_name: str = Field(max_length=200)
    # JSON list of the exact addresses it may be sent back to.
    redirect_uris: str
    created_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))


class OAuthCode(SQLModel, table=True):
    """An authorization code: single use, short-lived, only its hash kept."""

    __tablename__ = "oauth_codes"

    id: int | None = Field(default=None, primary_key=True)
    code_hash: str = Field(max_length=64, unique=True, index=True)
    client_id: str = Field(max_length=64, foreign_key="oauth_clients.client_id", ondelete="CASCADE")
    user_id: int = Field(foreign_key="users.id", index=True, ondelete="CASCADE")
    redirect_uri: str
    code_challenge: str = Field(max_length=128)
    expires_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))


class OAuthGrant(SQLModel, table=True):
    """One approved connection: an access token and its refresh token, both
    only as hashes. A refresh replaces both. Every refresh token of the
    connection names its chain (routers/oauth.py), so presenting any
    earlier one ends the whole connection."""

    __tablename__ = "oauth_grants"

    id: int | None = Field(default=None, primary_key=True)
    client_id: str = Field(max_length=64, foreign_key="oauth_clients.client_id", ondelete="CASCADE")
    user_id: int = Field(foreign_key="users.id", index=True, ondelete="CASCADE")
    access_hash: str = Field(max_length=64, unique=True, index=True)
    refresh_hash: str = Field(max_length=64, unique=True, index=True)
    # sha256 of the chain every refresh token of the connection carries
    # (routers/oauth.py), so an earlier token presented again is known. A
    # connection refreshed before chains has the hash of the token it
    # replaced, which serves as its chain.
    previous_refresh_hash: str | None = Field(default=None, max_length=64, index=True)
    access_expires_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))
    refresh_expires_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))
    created_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))


class AuditEntry(SQLModel, table=True):
    """Every record a person, an AI chat or another app's key created,
    changed, deleted or restored: an app's own routes and the MCP tools write here
    (foundation_backend.audit)."""

    __tablename__ = "audit_log"
    # One record's history, newest first (audit.read_history).
    __table_args__ = (Index("ix_audit_log_entity_record", "entity", "record_id", "id"),)

    id: int | None = Field(default=None, primary_key=True)
    # Who made the change. Not a foreign key: the log outlives the account
    # and the connection.
    user_id: int = Field(index=True)
    # The chat that made the change, or None for a write made in the app
    # itself by the person signed in, or with a key (read_key).
    client_id: str | None = Field(default=None, max_length=64)
    # The label of the key another app's server made the change with
    # (read_keys.label), or None for one made without a key. The label, never
    # the key; kept after the key is revoked or its account removed.
    read_key: str | None = Field(default=None, max_length=100)
    # "create", "update", "delete" or "restore".
    action: str = Field(max_length=16)
    entity: str = Field(max_length=64)
    record_id: int
    at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))
    # JSON objects of the fields that changed, as the API names them; before
    # is null for a create. A delete or restore holds the whole record in
    # both, so the log alone can rebuild it.
    before: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    after: str = Field(sa_column=Column(Text, nullable=False))


# The name it had while only AI chats wrote to it; imports of it keep working.
McpAuditEntry = AuditEntry


class JobRunRecord(SQLModel, table=True):
    """One run of a scheduled job (foundation_backend.jobs), kept JOB_RUNS_KEEP_DAYS."""

    __tablename__ = "job_runs"

    id: int | None = Field(default=None, primary_key=True)
    # The name the job was registered under (register_job).
    job: str = Field(max_length=64, index=True)
    # "schedule" or "manual" (POST /jobs/{name}/run).
    trigger: str = Field(max_length=16)
    started_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False, index=True))
    finished_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))
    # "ok", "failed", or "skipped" (another process was running it).
    outcome: str = Field(max_length=16)
    # What went wrong, for a failed run (scrubbed like an error report).
    error: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    # What the job said it did ("12 new"), for an ok run.
    summary: str | None = Field(default=None, max_length=500)
    # The lines the run logged with jobs.log, oldest first, joined by
    # newlines; null when it logged none.
    log: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    # The users.id of whoever started the run (POST /jobs/{name}/run, or
    # start_job given a user_id); null for a scheduled or skipped run, or
    # one started from code with no user. Not a foreign key: the run
    # outlives the account, as audit_log's user_id does.
    user_id: int | None = Field(default=None)
    # The run's checked parameters as a JSON object
    # (model_dump(mode="json")); null for a job that takes none, or a
    # skipped run.
    params: str | None = Field(default=None, sa_column=Column(Text, nullable=True))


# `from foundation_backend.models import PushSubscription` (the old import path)
# keeps working, and registers the table only then.
_LAZY = {
    "PushSubscription": "foundation_backend.push_models",
    "Reminder": "foundation_backend.reminders_models",
    "ReadKey": "foundation_backend.read_keys_models",
}


def __getattr__(name: str) -> Any:
    if name in _LAZY:
        import importlib

        return getattr(importlib.import_module(_LAZY[name]), name)
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
