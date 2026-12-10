"""Security headers (#471): security_headers.SecurityHeadersMiddleware on
the SPA, an API response, an error response, and a response that sets its
own; HSTS only in production; an app's extra hosts in the policy."""

from collections.abc import AsyncGenerator
from pathlib import Path

import pytest
import pytest_asyncio
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from httpx import ASGITransport, AsyncClient

from foundation_backend import config
from foundation_backend.errors import register_error_handlers
from foundation_backend.security_headers import (
    CROSS_SITE_REFUSED,
    DEFAULT_CSP_DIRECTIVES,
    SecurityHeadersMiddleware,
    content_security_policy,
    security_headers,
)
from foundation_backend.spa import SPAStaticFiles
from foundation_backend.uploads import image_response

ALWAYS = {
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "x-frame-options": "DENY",
}


def _app(tmp_path: Path, **options: object) -> FastAPI:
    (tmp_path / "index.html").write_text("<html>spa</html>")
    app = FastAPI()
    register_error_handlers(app)

    @app.get("/api/widgets")
    async def widgets() -> list[int]:
        return [1]

    @app.get("/api/missing")
    async def missing() -> None:
        raise HTTPException(status_code=404, detail="Not found")

    @app.get("/api/own")
    async def own() -> Response:
        return Response("x", headers={"Content-Security-Policy": "default-src 'none'", "Referrer-Policy": "no-referrer"})

    @app.get("/api/picture")
    async def picture() -> Response:
        return image_response(b"\x89PNG\r\n\x1a\n", "image/png", 7)

    app.add_middleware(SecurityHeadersMiddleware, **options)  # type: ignore[arg-type]
    app.mount("/", SPAStaticFiles(directory=tmp_path, html=True), name="spa")
    return app


@pytest_asyncio.fixture
async def client(tmp_path: Path) -> AsyncGenerator[AsyncClient, None]:
    async with AsyncClient(transport=ASGITransport(app=_app(tmp_path)), base_url="http://test") as ac:
        yield ac


@pytest.mark.parametrize("path", ["/", "/widgets/3", "/api/widgets", "/api/missing", "/api/nowhere", "/favicon.ico"])
async def test_every_response_gets_the_headers(client: AsyncClient, path: str) -> None:
    response = await client.get(path)
    for name, value in ALWAYS.items():
        assert response.headers[name] == value, (path, name)
    policy = response.headers["content-security-policy"]
    assert policy == content_security_policy()
    assert "frame-ancestors 'none'" in policy
    assert "default-src 'self'" in policy
    # Local development: never HSTS.
    assert "strict-transport-security" not in response.headers


async def test_a_response_with_its_own_headers_keeps_them(client: AsyncClient) -> None:
    own = await client.get("/api/own")
    assert own.headers.get_list("content-security-policy") == ["default-src 'none'"]
    assert own.headers.get_list("referrer-policy") == ["no-referrer"]
    assert own.headers["x-content-type-options"] == "nosniff"

    picture = await client.get("/api/picture")
    assert picture.headers.get_list("content-security-policy") == ["default-src 'none'; sandbox"]
    assert picture.headers.get_list("x-content-type-options") == ["nosniff"]


async def test_hsts_only_in_production(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(config, "APP_ENV", "production")
    async with AsyncClient(transport=ASGITransport(app=_app(tmp_path)), base_url="http://test") as ac:
        response = await ac.get("/api/widgets")
    assert response.headers["strict-transport-security"] == f"max-age={365 * 24 * 60 * 60}"

    monkeypatch.setattr(config, "HSTS_MAX_AGE", 0)
    assert "Strict-Transport-Security" not in security_headers()
    monkeypatch.setattr(config, "HSTS_MAX_AGE", 600)
    assert security_headers()["Strict-Transport-Security"] == "max-age=600"
    assert "Strict-Transport-Security" not in security_headers(hsts=False)


async def test_an_apps_extra_hosts_widen_the_policy(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(config, "CSP_EXTRA", {"img-src": ("https://images.example.com",)})
    app = _app(tmp_path, csp_extra={"connect-src": ["https://api.example.com"], "img-src": ["https://cdn.example.com"]})
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        policy = (await ac.get("/")).headers["content-security-policy"]
    directives = dict(part.split(" ", 1) for part in policy.split("; "))
    assert directives["img-src"] == "'self' data: blob: https://images.example.com https://cdn.example.com"
    assert directives["connect-src"] == "'self' https://api.example.com"
    # Everything else is the default, unchanged.
    assert directives["script-src"] == "'self'"
    assert directives["frame-ancestors"] == "'none'"


def test_frame_ancestors_replace_none_and_drop_x_frame_options() -> None:
    headers = security_headers(csp_extra={"frame-ancestors": ["https://portal.example.com"]})
    assert "frame-ancestors https://portal.example.com" in headers["Content-Security-Policy"]
    assert "X-Frame-Options" not in headers


def test_a_new_directive_is_added_and_duplicates_dropped() -> None:
    policy = content_security_policy({"media-src": ["https://media.example.com"], "connect-src": ["'self'"]})
    assert policy.endswith("; media-src https://media.example.com")
    assert "connect-src 'self';" in policy


def test_the_policy_can_be_turned_off(monkeypatch: pytest.MonkeyPatch) -> None:
    assert "Content-Security-Policy" not in security_headers(csp=False)
    monkeypatch.setattr(config, "CSP_ENABLED", False)
    headers = security_headers()
    assert "Content-Security-Policy" not in headers
    assert headers["X-Content-Type-Options"] == "nosniff"


def test_the_defaults_frame_nothing() -> None:
    assert DEFAULT_CSP_DIRECTIVES["frame-ancestors"] == ("'none'",)
    assert DEFAULT_CSP_DIRECTIVES["object-src"] == ("'none'",)


# ------------------------------------------------------- cross-site writes


def _writes_app(**options: object) -> FastAPI:
    app = FastAPI()
    register_error_handlers(app)

    @app.post("/api/auth/logout")
    async def logout() -> dict[str, bool]:
        return {"ran": True}

    @app.get("/api/auth/me")
    async def me() -> dict[str, bool]:
        return {"ran": True}

    app.add_middleware(SecurityHeadersMiddleware, **options)  # type: ignore[arg-type]
    return app


async def _post(app: FastAPI, site: str | None, cookie: str | None, method: str = "POST") -> int:
    headers = {}
    if site is not None:
        headers["Sec-Fetch-Site"] = site
    if cookie is not None:
        headers["Cookie"] = cookie
    path = "/api/auth/me" if method == "GET" else "/api/auth/logout"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        return (await ac.request(method, path, headers=headers)).status_code


@pytest.mark.parametrize("site", ["cross-site", "same-site"])
@pytest.mark.parametrize("cookie", ["session_id=abc", "theme=dark; session_id=abc", "pending_login=abc"])
async def test_another_sites_write_with_the_sign_in_cookie_is_refused(site: str, cookie: str) -> None:
    # A sibling subdomain is same-site: SameSite=Lax sends the cookie.
    assert await _post(_writes_app(), site, cookie) == 403


@pytest.mark.parametrize(
    ("site", "cookie", "method"),
    [
        ("same-origin", "session_id=abc", "POST"),  # the app's own pages
        ("none", "session_id=abc", "POST"),  # typed in, a bookmark
        (None, "session_id=abc", "POST"),  # no browser: a test, a script
        ("cross-site", None, "POST"),  # no sign-in to ride on
        ("cross-site", "theme=dark", "POST"),
        ("cross-site", "session_id=abc", "GET"),  # changes nothing
    ],
)
async def test_everything_else_goes_through(site: str | None, cookie: str | None, method: str) -> None:
    assert await _post(_writes_app(), site, cookie, method) == 200


async def test_the_refusal_carries_the_headers_and_can_be_turned_off() -> None:
    async with AsyncClient(transport=ASGITransport(app=_writes_app()), base_url="http://test") as ac:
        refused = await ac.post("/api/auth/logout", headers={"Sec-Fetch-Site": "cross-site", "Cookie": "session_id=abc"})
    assert refused.json() == {"detail": CROSS_SITE_REFUSED}
    assert refused.headers["x-content-type-options"] == "nosniff"
    assert await _post(_writes_app(cross_site_writes=True), "cross-site", "session_id=abc") == 200
