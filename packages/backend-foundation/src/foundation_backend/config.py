"""The settings the foundation's backend reads, each from the environment
once, at import. An app's own `config.py` star-imports this module and
adds its own settings after it; it calls `load_dotenv()` first, from its
own file, so its `backend/.env` is read wherever the process starts.

Here `.env` is looked for from the working directory up (`backend/` when
the app runs, its scripts run, or `python -m foundation_backend.scripts.*`
runs), since this file is installed in site-packages, not in the app.
Values already in the environment win over the file's.
"""

import os
import ssl
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from dotenv import find_dotenv, load_dotenv

load_dotenv(find_dotenv(usecwd=True))

# libpq query params that asyncpg rejects or ignores. sslmode's intent is
# kept: it becomes DATABASE_SSL's default (normalize_database_url below).
_LIBPQ_ONLY_PARAMS = {"sslmode", "channel_binding"}
_SSL_ON_MODES = {"require", "verify-ca", "verify-full"}


def normalize_database_url(raw: str) -> tuple[str, bool | None]:
    """Accept a connection string as a provider or a server's compose file
    gives it (`postgresql://…?sslmode=require&channel_binding=require`, or a
    plain `postgres://…`) and turn it into what SQLAlchemy + asyncpg need:
    the `postgresql+asyncpg://` scheme, minus the libpq-only query params.
    Returns (url, the SSL its sslmode implies, or None when it doesn't say).
    An already-normalized URL passes through, and so does any URL that
    isn't Postgres's (a SQLite one, `sqlite+aiosqlite:///./app.db`, as it
    is: rebuilding it from its parts would drop the empty host's `//`)."""
    url = raw.strip()
    parts = urlsplit(url)
    if not parts.scheme.startswith("postgres"):
        return url, None
    scheme = parts.scheme
    if scheme in ("postgres", "postgresql"):
        scheme = "postgresql+asyncpg"
    implied_ssl: bool | None = None
    kept: list[tuple[str, str]] = []
    for key, value in parse_qsl(parts.query, keep_blank_values=True):
        if key == "sslmode":
            implied_ssl = value in _SSL_ON_MODES
        if key not in _LIBPQ_ONLY_PARAMS:
            kept.append((key, value))
    url = urlunsplit((scheme, parts.netloc, parts.path, urlencode(kept), parts.fragment))
    return url, implied_ssl


DATABASE_URL, _URL_IMPLIED_SSL = normalize_database_url(
    os.environ.get(
        "DATABASE_URL",
        "postgresql+asyncpg://ui_foundation:ui_foundation@localhost:5432/ui_foundation",
    )
)

# Cloud Postgres support (docs/cloud-postgres.md).
# asyncpg's own SSL flag: postgresql+asyncpg:// doesn't parse libpq's
# sslmode= query param, so normalize_database_url drops it from the URL and
# its value lands here instead. An explicit DATABASE_SSL wins over it;
# neither set means no SSL.
_DATABASE_SSL_ENV = os.environ.get("DATABASE_SSL")
DATABASE_SSL: bool = (
    _DATABASE_SSL_ENV.lower() == "true" if _DATABASE_SSL_ENV is not None else bool(_URL_IMPLIED_SSL)
)

# Some managed providers (confirmed on Supabase) serve their Postgres TLS
# cert from a private CA that isn't in the OS trust store, unlike their own
# HTTPS endpoints — connecting with just DATABASE_SSL=true then fails
# certificate verification. Point this at a local PEM file (that CA's root
# cert) to verify against it explicitly instead of the system trust store.
DATABASE_SSL_CA_FILE: str | None = os.environ.get("DATABASE_SSL_CA_FILE") or None


def database_connect_args() -> dict[str, object]:
    """asyncpg connect_args for DATABASE_URL — shared by db.py and an
    app's migrations/env.py, which each construct their own engine."""
    if not DATABASE_SSL:
        return {}
    if DATABASE_SSL_CA_FILE:
        return {"ssl": ssl.create_default_context(cafile=DATABASE_SSL_CA_FILE)}
    return {"ssl": True}

# "production" turns on deploy_checks.py at startup: the app refuses to
# start with an insecure cookie or a still-default seeded account.
# "development" (the default, unset or empty) has no startup checks. Any
# other value ("prod", "Production") refuses to start: read as development
# it would quietly turn every production protection off.
APP_ENVS = ("development", "production")
APP_ENV: str = os.environ.get("APP_ENV", "").strip() or "development"
if APP_ENV not in APP_ENVS:
    raise RuntimeError(f"APP_ENV is {APP_ENV!r}; it is 'production' or 'development' (unset is development).")

# Which data this backend serves when it isn't production's: "dev" for a
# dev branch of the hosted database, "local" for the docker-compose one.
# Served unauthenticated at GET /api/environment, and the app names it in
# a banner on every screen (DataEnvironmentBanner: "Dev data: changes here
# don't reach production"). Unset, the default, means production data and
# no banner; APP_ENV=production refuses to start with it set.
DATA_LABEL: str | None = os.environ.get("DATA_LABEL", "").strip() or None

# Security headers (security_headers.py, the app's docs/deploy.md
# "Security headers"): what SecurityHeadersMiddleware adds to every
# response. The Content-Security-Policy is on by default; an app whose
# proxy sets its own may turn the package's off (CSP_ENABLED=false). The
# CSP_<DIRECTIVE> settings widen the default policy for the outside hosts
# an app uses, space- or comma-separated: CSP_IMG_SRC=https://images.example.com
# adds that host to img-src. CSP_FRAME_ANCESTORS replaces 'none' (and drops
# X-Frame-Options) for an app that is meant to be framed.
CSP_ENABLED: bool = os.environ.get("CSP_ENABLED", "true").lower() == "true"
CSP_DIRECTIVE_SETTINGS: dict[str, str] = {
    "script-src": "CSP_SCRIPT_SRC",
    "style-src": "CSP_STYLE_SRC",
    "img-src": "CSP_IMG_SRC",
    "font-src": "CSP_FONT_SRC",
    "connect-src": "CSP_CONNECT_SRC",
    "media-src": "CSP_MEDIA_SRC",
    "frame-src": "CSP_FRAME_SRC",
    "worker-src": "CSP_WORKER_SRC",
    "frame-ancestors": "CSP_FRAME_ANCESTORS",
}
CSP_EXTRA: dict[str, tuple[str, ...]] = {
    directive: tuple(source for source in os.environ.get(setting, "").replace(",", " ").split() if source)
    for directive, setting in CSP_DIRECTIVE_SETTINGS.items()
    if os.environ.get(setting, "").strip()
}
# Strict-Transport-Security, sent only with APP_ENV=production (never on
# local http, where a browser would remember it for localhost). Seconds;
# 0 turns it off for a production behind a proxy that sets its own.
HSTS_MAX_AGE: int = int(os.environ.get("HSTS_MAX_AGE", str(365 * 24 * 60 * 60)))

# Session cookie. Local dev is plain
# HTTP, so the Secure flag defaults off; a real deployment sets it.
COOKIE_SECURE: bool = os.environ.get("COOKIE_SECURE", "false").lower() == "true"
SESSION_TTL_DAYS: int = int(os.environ.get("SESSION_TTL_DAYS", "7"))

# Failed sign-in limits (login_limits.py, docs/deploy.md). Over either,
# POST /auth/login answers 429 before the password is checked. Per IP needs
# uvicorn's --proxy-headers behind a proxy it trusts, or every request
# appears to come from the proxy and this becomes one global limit.
LOGIN_MAX_FAILURES_PER_IP: int = int(os.environ.get("LOGIN_MAX_FAILURES_PER_IP", "10"))
LOGIN_IP_WINDOW_SECONDS: int = int(os.environ.get("LOGIN_IP_WINDOW_SECONDS", str(15 * 60)))
LOGIN_MAX_FAILURES_PER_ACCOUNT: int = int(os.environ.get("LOGIN_MAX_FAILURES_PER_ACCOUNT", "20"))
LOGIN_ACCOUNT_WINDOW_SECONDS: int = int(os.environ.get("LOGIN_ACCOUNT_WINDOW_SECONDS", str(60 * 60)))
# New accounts (POST /auth/register, when the app includes register_router):
# at most this many tries per client IP per window, made or refused, then
# 429. Counted in each worker's memory (rate_window.py), like the OAuth and
# client-error limits.
REGISTER_MAX_PER_IP: int = int(os.environ.get("REGISTER_MAX_PER_IP", "5"))
REGISTER_IP_WINDOW_SECONDS: int = int(os.environ.get("REGISTER_IP_WINDOW_SECONDS", str(60 * 60)))
# A header a CDN or tunnel always overwrites with the client's address
# (CF-Connecting-IP, True-Client-IP, Fly-Client-IP), read for the per-IP key
# instead of X-Forwarded-For, which such proxies append to. Unset: ignored.
# Safe only if every request reaches the app through that proxy.
CLIENT_IP_HEADER: str | None = os.environ.get("CLIENT_IP_HEADER", "").strip() or None

# The TOTP second step (totp.py): how long a sign-in waits for its code
# after the password, and how many wrong codes it gets before it ends.
PENDING_LOGIN_TTL_SECONDS: int = int(os.environ.get("PENDING_LOGIN_TTL_SECONDS", str(5 * 60)))
PENDING_LOGIN_MAX_TRIES: int = int(os.environ.get("PENDING_LOGIN_MAX_TRIES", "5"))
# The name an authenticator app lists the account under.
TOTP_ISSUER: str = os.environ.get("TOTP_ISSUER", "UI Foundation")

# Error reporting (error_reporting.py, docs/deploy.md "Error reporting").
# A Sentry-compatible DSN (Sentry, or a self-hosted GlitchTip):
# https://<key>@<host>/<project id>. Unset, the default, errors are only logged.
ERROR_REPORTING_DSN: str | None = os.environ.get("ERROR_REPORTING_DSN", "").strip() or None
# The build a report names: the commit, set by the deploy (unset is fine).
RELEASE: str | None = os.environ.get("RELEASE", "").strip() or None
# How many reports one session may send per minute from the browser, after
# duplicates (the same error) are dropped to one a minute.
CLIENT_ERRORS_PER_MINUTE: int = int(os.environ.get("CLIENT_ERRORS_PER_MINUTE", "10"))

# AI chats reading and writing the app's records through MCP (an app's routers/mcp.py,
# routers/oauth.py, docs/deploy.md "AI chats (MCP)"). Off by default: with
# it off, /mcp, /oauth/* and the /.well-known/oauth-* documents answer 404.
MCP_ENABLED: bool = os.environ.get("MCP_ENABLED", "false").lower() == "true"
# The app's public https origin, e.g. https://app.example.com: the OAuth
# issuer, and the base of every address the sign-in documents hand out.
# Required when MCP_ENABLED and APP_ENV=production (a proxy hides the real
# one from the app); in development the request's own is used.
MCP_PUBLIC_URL: str | None = os.environ.get("MCP_PUBLIC_URL", "").strip().rstrip("/") or None
MCP_ACCESS_TOKEN_TTL_SECONDS: int = int(os.environ.get("MCP_ACCESS_TOKEN_TTL_SECONDS", str(60 * 60)))
MCP_REFRESH_TOKEN_TTL_DAYS: int = int(os.environ.get("MCP_REFRESH_TOKEN_TTL_DAYS", "30"))
# How many AI chats may be registered at once, and how many requests one
# connection may make a minute (counted in each worker's memory).
MCP_MAX_CLIENTS: int = int(os.environ.get("MCP_MAX_CLIENTS", "50"))
MCP_REQUESTS_PER_MINUTE: int = int(os.environ.get("MCP_REQUESTS_PER_MINUTE", "120"))

# Read keys (foundation_backend.read_keys, the app's docs/deploy.md "Read
# keys"): another app's server reading this one's API as a user, with
# `Authorization: Bearer rk_…`, GET and HEAD only. Off by default: with it
# off, a Bearer header is ignored and only a session cookie signs a request
# in. On needs the read_keys table (reference migration 0021).
READ_KEYS_ENABLED: bool = os.environ.get("READ_KEYS_ENABLED", "false").lower() == "true"

# Scheduled jobs (foundation_backend.jobs, the app's docs/deploy.md "Scheduled jobs"): whether
# this process runs the registered jobs on their schedules. On by default
# with APP_ENV=production, off otherwise, so a dev server or a test runs a
# job only when asked (POST /api/jobs/{name}/run, or JOBS_ENABLED=true).
JOBS_ENABLED: bool = os.environ.get("JOBS_ENABLED", "true" if APP_ENV == "production" else "false").lower() == "true"
JOB_RUNS_KEEP_DAYS: int = int(os.environ.get("JOB_RUNS_KEEP_DAYS", "30"))

# Reminders through Web Push (foundation_backend.push and .reminders, the
# app's docs/deploy.md "Reminders (Web Push)"). Off by default: /api/push/* answer 404 and the
# send-reminders job isn't registered. On needs the push extra
# (`ui-foundation-backend[push]`), and the app refuses to start without it or
# the two VAPID settings.
PUSH_ENABLED: bool = os.environ.get("PUSH_ENABLED", "false").lower() == "true"
# The app's VAPID private key, base64url (python -m foundation_backend.scripts.generate_vapid_keys).
# A secret: never in the repo. Every subscription is made with its public
# half, so changing it stops every device's reminders until each allows
# them again.
VAPID_PRIVATE_KEY: str | None = os.environ.get("VAPID_PRIVATE_KEY", "").strip() or None
# How the push services reach whoever runs the app: mailto:ops@example.com
# or an https:// page.
VAPID_SUBJECT: str | None = os.environ.get("VAPID_SUBJECT", "").strip() or None
# The only hosts (and their subdomains) the backend sends a push to: the
# browsers' push services. The endpoint comes from the browser, so without
# this a signed-in user could make the backend POST anywhere.
DEFAULT_PUSH_ALLOWED_HOSTS = "fcm.googleapis.com,updates.push.services.mozilla.com,push.apple.com,notify.windows.com"
PUSH_ALLOWED_HOSTS: tuple[str, ...] = tuple(
    host.strip().lower()
    for host in os.environ.get("PUSH_ALLOWED_HOSTS", DEFAULT_PUSH_ALLOWED_HOSTS).split(",")
    if host.strip()
)

# Spoken cues as audio clips (foundation_backend.voice and .routers.voice,
# the app's docs/deploy.md "Spoken cues"). Off by default: /api/voice/*
# answer 404 and a screen's lines fall back to the browser's speech. On
# needs the voice extra (`ui-foundation-backend[voice]`) and the model's
# files in VOICE_MODEL_DIR (python -m foundation_backend.scripts.fetch_voice_model
# <dir>); the app refuses to start without them.
VOICE_ENABLED: bool = os.environ.get("VOICE_ENABLED", "false").lower() == "true"
# The folder holding the model's files.
VOICE_MODEL_DIR: str = os.environ.get("VOICE_MODEL_DIR", "").strip()
# The engine and its voice. Kokoro (kokoro-onnx, its 8-bit model) is the one
# engine the extra installs; the voice is any of its voices file's.
VOICE_ENGINE: str = os.environ.get("VOICE_ENGINE", "kokoro").strip().lower()
VOICE_NAME: str = os.environ.get("VOICE_NAME", "af_heart").strip()
# 0.5 to 2: Kokoro's speaking speed, 1 its natural pace.
VOICE_SPEED: float = float(os.environ.get("VOICE_SPEED", "1.0"))
# Where rendered clips are kept, one WAV per line, never rendered twice. By
# default under the app's FILES_DIR (backed up with its files), else beside
# the process.
_FILES_DIR = os.environ.get("FILES_DIR", "").strip()
VOICE_DIR: str = os.environ.get("VOICE_DIR", "").strip() or (os.path.join(_FILES_DIR, "voice") if _FILES_DIR else "voice-cache")
# How big VOICE_DIR may grow: past it the least recently used clips are
# deleted (and rendered again if a screen asks for them).
VOICE_CACHE_MAX_MB: int = int(os.environ.get("VOICE_CACHE_MAX_MB", "500"))
# How many new lines one user may have rendered an hour (a line already
# cached costs nothing), then 429 and the browser's speech: each render
# holds every core for a moment.
VOICE_RENDERS_PER_USER_PER_HOUR: int = int(os.environ.get("VOICE_RENDERS_PER_USER_PER_HOUR", "300"))

# Seeded dev user (migration 0002). Not a
# production credential; a real deployment sets its own before going live.
# The defaults are published in the README, which is why production refuses
# to start while any account still accepts DEFAULT_SEED_PASSWORD.
DEFAULT_SEED_EMAIL = "dev@example.com"
DEFAULT_SEED_PASSWORD = "dev-password-123"
SEED_USER_EMAIL: str = os.environ.get("SEED_USER_EMAIL", DEFAULT_SEED_EMAIL)
SEED_USER_PASSWORD: str = os.environ.get("SEED_USER_PASSWORD", DEFAULT_SEED_PASSWORD)
