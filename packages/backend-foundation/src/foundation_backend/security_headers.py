"""Security headers on every response the app serves (#471): the built
SPA (spa.py), `/api/*`, `/auth/*`, the OAuth and MCP routes.

    from foundation_backend.security_headers import SecurityHeadersMiddleware

    app.add_middleware(SecurityHeadersMiddleware)

It adds, to every HTTP response that doesn't already carry the header:

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Content-Security-Policy`: `DEFAULT_CSP_DIRECTIVES` below, what the
  template's built SPA needs and no more, with `frame-ancestors 'none'`
  so no other site can frame a signed-in page (clickjacking)
- `X-Frame-Options: DENY`, the same for browsers older than
  `frame-ancestors`
- `Strict-Transport-Security: max-age=<HSTS_MAX_AGE>`, only with
  `APP_ENV=production`: on local http a browser would remember it for
  `localhost` and refuse every other app there

It also refuses, with a 403, a request that changes something (any method
but GET, HEAD, OPTIONS) and carries the sign-in cookie (`session_id`, or
`pending_login`) when the browser says another site sent it
(`Sec-Fetch-Site: cross-site` or `same-site`). The cookies are
`SameSite=Lax`, which a sibling subdomain (`other.example.com` beside
`app.example.com`) passes: this is what stops it posting with the app's
cookie. The app's own pages send `same-origin`; a request no browser sent
(a test, a script, a server) has no such header and is let through.
`cross_site_writes=True` turns it off, for an app whose own pages are
served from another origin than its API.

A response that sets its own (the OAuth consent page's stricter policy,
`uploads.image_response`'s sandbox) keeps it: only missing headers are
filled in, compared without case.

**Widening the policy** for the outside hosts an app uses, without
replacing it: the `CSP_<DIRECTIVE>` settings (`config.py`:
`CSP_IMG_SRC=https://images.example.com`), or `csp_extra=` here, which
adds to them: `add_middleware(SecurityHeadersMiddleware,
csp_extra={"img-src": ["https://images.example.com"]})`. Sources are
appended to the directive's defaults; a directive the defaults don't
name is added. `frame-ancestors` is the exception: its sources replace
`'none'`, and `X-Frame-Options` is then left off (it can't name a host).

**Turning parts off:** `CSP_ENABLED=false` (or `csp=False`) for an app
whose proxy already sets a policy; `HSTS_MAX_AGE=0` (or `hsts=False`)
where the proxy sends HSTS. The other headers are always sent.

Not covered: a 500 from an unhandled exception is answered by Starlette's
outermost error middleware, outside every app middleware, so it carries
none of these. Its body is the contract's JSON error, never a page.

A plain ASGI middleware, not `BaseHTTPMiddleware`: it edits only the
response's start message, so streamed and file responses pass through
untouched.
"""

import json
from collections.abc import Iterable, Mapping
from http.cookies import CookieError, SimpleCookie

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from foundation_backend import config

#: The policy the template's built SPA passes (its e2e `csp.spec.ts` runs
#: every screen under it and fails on any violation). Why each source:
#:
#: - `script-src 'self'`: Vite's build is module scripts from `/assets/`;
#:   nothing inline, nothing evaluated.
#: - `style-src 'self' 'unsafe-inline'`: the UI's libraries (toasts,
#:   popovers' positioning, the rich-text editor) write `<style>` elements
#:   and `style=` attributes.
#: - `img-src 'self' data: blob:`: icons as data URLs, and a picture shown
#:   from the device before it uploads (`shrinkImage`).
#: - `font-src 'self' data:`: fonts bundled with the build, some inlined.
#: - `connect-src 'self'`: the app calls only its own API; error reports go
#:   to its own `/client-errors`, which the backend forwards.
#: - `worker-src 'self' blob:`: `/push-sw.js`, and MSW's worker on a mock
#:   build.
#: - `object-src 'none'`, `base-uri 'self'`: no plugins, no `<base>` from
#:   elsewhere.
DEFAULT_CSP_DIRECTIVES: dict[str, tuple[str, ...]] = {
    "default-src": ("'self'",),
    "script-src": ("'self'",),
    "style-src": ("'self'", "'unsafe-inline'"),
    "img-src": ("'self'", "data:", "blob:"),
    "font-src": ("'self'", "data:"),
    "connect-src": ("'self'",),
    "worker-src": ("'self'", "blob:"),
    "object-src": ("'none'",),
    "base-uri": ("'self'",),
    "frame-ancestors": ("'none'",),
}

REFERRER_POLICY = "strict-origin-when-cross-origin"

#: Methods that change nothing, so never refused for where they came from.
SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
#: The cookies that sign a browser in (routers/auth.py).
SIGN_IN_COOKIES = frozenset({"session_id", "pending_login"})
CROSS_SITE_REFUSED = "This request came from another site and was refused."

CspExtra = Mapping[str, Iterable[str]]


def content_security_policy(extra: CspExtra | None = None) -> str:
    """The policy: the defaults, each directive widened by `extra`'s
    sources (`frame-ancestors`'s replace `'none'`). Duplicates are dropped,
    order kept."""
    directives = {name: list(sources) for name, sources in DEFAULT_CSP_DIRECTIVES.items()}
    for name, sources in (extra or {}).items():
        name = name.strip().lower()
        added = [source for source in sources if source]
        if not added:
            continue
        current = directives.setdefault(name, [])
        if name == "frame-ancestors" or current == ["'none'"]:
            current.clear()
        for source in added:
            if source not in current:
                current.append(source)
    return "; ".join(f"{name} {' '.join(sources)}" for name, sources in directives.items())


def _merge(*extras: CspExtra | None) -> dict[str, list[str]]:
    merged: dict[str, list[str]] = {}
    for extra in extras:
        for name, sources in (extra or {}).items():
            merged.setdefault(name.strip().lower(), []).extend(sources)
    return merged


def security_headers(
    *,
    csp: bool | None = None,
    csp_extra: CspExtra | None = None,
    hsts: bool | None = None,
) -> dict[str, str]:
    """The headers the middleware adds, read from the settings now (a test
    that changes `config` builds a new middleware). `None` means the
    setting's value: `CSP_ENABLED`, `CSP_<DIRECTIVE>` (to which `csp_extra`
    adds) and HSTS when `APP_ENV=production` with `HSTS_MAX_AGE` over 0."""
    extra = _merge(config.CSP_EXTRA, csp_extra)
    headers = {
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": REFERRER_POLICY,
    }
    if config.CSP_ENABLED if csp is None else csp:
        headers["Content-Security-Policy"] = content_security_policy(extra)
    # X-Frame-Options can only say DENY or SAMEORIGIN: an app that lets a
    # named host frame it leaves it off and relies on frame-ancestors.
    if not extra.get("frame-ancestors"):
        headers["X-Frame-Options"] = "DENY"
    send_hsts = (config.APP_ENV == "production") if hsts is None else hsts
    if send_hsts and config.HSTS_MAX_AGE > 0:
        headers["Strict-Transport-Security"] = f"max-age={config.HSTS_MAX_AGE}"
    return headers


def is_cross_site_write(scope: Scope) -> bool:
    """A request that changes something, carries the sign-in cookie, and
    that the browser says another site (even a sibling subdomain) sent."""
    if scope.get("method", "GET") in SAFE_METHODS:
        return False
    headers = dict(scope.get("headers", []))
    if headers.get(b"sec-fetch-site") not in (b"cross-site", b"same-site"):
        return False
    cookie = SimpleCookie()
    try:
        cookie.load(headers.get(b"cookie", b"").decode("latin-1"))
    except CookieError:
        return True
    return any(name in cookie for name in SIGN_IN_COOKIES)


class SecurityHeadersMiddleware:
    """Adds `security_headers()` to every HTTP response that lacks them,
    and refuses cross-site writes that carry the sign-in cookie
    (`is_cross_site_write`) unless `cross_site_writes=True`. The other
    keyword arguments are `security_headers()`'s."""

    def __init__(
        self,
        app: ASGIApp,
        *,
        csp: bool | None = None,
        csp_extra: CspExtra | None = None,
        hsts: bool | None = None,
        cross_site_writes: bool = False,
    ) -> None:
        self.app = app
        self.cross_site_writes = cross_site_writes
        self.headers = [
            (name.lower().encode("latin-1"), value.encode("latin-1"))
            for name, value in security_headers(csp=csp, csp_extra=csp_extra, hsts=hsts).items()
        ]

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                raw = list(message.get("headers", []))
                present = {name.lower() for name, _ in raw}
                raw.extend((name, value) for name, value in self.headers if name not in present)
                message = {**message, "headers": raw}
            await send(message)

        if not self.cross_site_writes and is_cross_site_write(scope):
            body = json.dumps({"detail": CROSS_SITE_REFUSED}).encode()
            await send_with_headers(
                {
                    "type": "http.response.start",
                    "status": 403,
                    "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())],
                }
            )
            await send_with_headers({"type": "http.response.body", "body": body})
            return

        await self.app(scope, receive, send_with_headers)
