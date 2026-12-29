"""Keys that may write, for named routes only (foundation_backend.read_keys
`register_scopes`, `create_read_key --scope`): a scoped key opens exactly
the routes its scopes name, by the method named, matched on the route the
router matched; every other route and method is a 403. Every other kind of
key still only reads, no scope opens the sign-in routes, a scope the app
can't serve stops it at start, and a write made with a key names the key in
`audit_log`, in the package's session and in a synchronous one."""

import os
import sqlite3
import subprocess
import sys
from collections.abc import AsyncGenerator, Generator
from datetime import datetime, timezone
from pathlib import Path

import pytest
import pytest_asyncio
from fastapi import APIRouter, Depends, FastAPI
from fastapi.routing import APIRoute, iter_route_contexts
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine
from sqlmodel import Session as SyncSession
from sqlmodel import SQLModel, create_engine, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import config, mcp_tools, read_keys
from foundation_backend.audit import Audit, Change, audit_dependency, get_audit, read_history
from foundation_backend.db import get_session
from foundation_backend.models import AuditEntry, LoginFailure, User
from foundation_backend.read_keys_models import ReadKey
from foundation_backend.routers import auth, mcp, oauth
from foundation_backend.routers.auth import get_current_user
from foundation_backend.testing.signed_in import session_cookie

USER_ID = 7
NOTE = "/api/notes/{note_id}"
SCOPES: dict[str, list[read_keys.ScopeRoute]] = {
    "notes": [
        ("GET", "/api/notes"),
        ("POST", "/api/notes"),
        ("PATCH", NOTE),
        ("POST", "/api/notes/{note_id}/pin"),
        # One route of two methods, by one of them.
        ("GET", "/api/notes/{note_id}/files"),
        ("POST", "/api/engine-notes"),
    ],
    "tags": [("GET", "/api/tags/{note_id}")],
}


def get_engine_session() -> Generator[SyncSession, None, None]:
    """An app's own synchronous session; the fixture puts its engine's here."""
    raise NotImplementedError
    yield


get_engine_audit = audit_dependency(get_engine_session)

notes = APIRouter(prefix="/notes", dependencies=[Depends(get_current_user)])


@notes.get("")
@notes.get("/mine")
@notes.get("/{note_id}")
@notes.patch("/{note_id}")
@notes.put("/{note_id}")
@notes.delete("/{note_id}")
@notes.post("/{note_id}/pin")
@notes.post("/{note_id}/share")
@notes.api_route("/{note_id}/files", methods=["GET", "DELETE"])
async def anything(note_id: str = "") -> str:
    return note_id


@notes.post("")
async def create_note(session: AsyncSession = Depends(get_session), audit: Audit = Depends(get_audit)) -> str:
    audit.created("notes", 1, {"title": "Groceries"})
    await session.commit()
    return "made"


# One router served at three places: only the one a scope names opens.
shared = APIRouter(dependencies=[Depends(get_current_user)])


@shared.get("/{note_id}")
@shared.post("/{note_id}")
async def shared_route(note_id: str) -> str:
    return note_id


engine_notes = APIRouter()


@engine_notes.post("/engine-notes")
def create_engine_note(
    session: SyncSession = Depends(get_engine_session), audit: Audit = Depends(get_engine_audit)
) -> str:
    audit.created("notes", 2, {"title": "Groceries"})
    session.commit()
    return "made"


# Paths a key never opens, though a scope may name the route that serves them.
catch_all = APIRouter(dependencies=[Depends(get_current_user)])


@catch_all.post("/{section}/{rest:path}")
async def anywhere(section: str, rest: str) -> str:
    return rest


def make_app() -> FastAPI:
    app = FastAPI()
    app.include_router(auth.router, prefix="/api")
    app.include_router(oauth.router)
    app.include_router(mcp.router)
    app.include_router(notes, prefix="/api")
    app.include_router(shared, prefix="/api/tags")
    app.include_router(shared, prefix="/api/secrets")
    app.include_router(engine_notes, prefix="/api")
    app.include_router(catch_all)
    return app


class Served:
    """The app on one database file, its synchronous engine and the
    package's own on it."""

    def __init__(self, app: FastAPI, session: AsyncSession, reader: SyncSession) -> None:
        self.app, self.session, self.reader = app, session, reader

    def client(self, key: str | None = None, cookies: dict[str, str] | None = None, ip: str = "10.8.0.1") -> AsyncClient:
        return AsyncClient(
            transport=ASGITransport(app=self.app, client=(ip, 50000)),
            base_url="http://test",
            headers={"Authorization": f"Bearer {key}"} if key is not None else {},
            cookies=cookies,
        )

    async def key(self, label: str = "Notes app", *scopes: str, only: list[str] | None = None) -> str:
        user = await self.session.get(User, USER_ID, populate_existing=True)
        assert user is not None
        return await read_keys.create_read_key(
            self.session, user, label, only, scopes=list(scopes) or None, app=self.app
        )


@pytest_asyncio.fixture
async def served(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> AsyncGenerator[Served, None]:
    monkeypatch.setattr(config, "READ_KEYS_ENABLED", True)
    file = (tmp_path / "keys.db").as_posix()
    sync_engine, async_engine = create_engine(f"sqlite:///{file}"), create_async_engine(f"sqlite+aiosqlite:///{file}")
    SQLModel.metadata.create_all(sync_engine)

    def engine_session() -> Generator[SyncSession, None, None]:
        with SyncSession(sync_engine) as session:
            yield session

    async def package_session() -> AsyncGenerator[AsyncSession, None]:
        async with AsyncSession(async_engine) as session:
            yield session

    app = make_app()
    read_keys.register_scopes(app, SCOPES)
    app.dependency_overrides = {get_engine_session: engine_session, get_session: package_session}
    async with AsyncSession(async_engine) as session:
        session.add(User(id=USER_ID, email="writer@example.com", name="Writer", password_hash="unused"))
        await session.commit()
        with SyncSession(sync_engine) as reader:
            yield Served(app, session, reader)
    sync_engine.dispose()
    await async_engine.dispose()


# --- What a scope opens ---------------------------------------------------


async def test_a_scoped_key_opens_every_route_its_scope_names(served: Served) -> None:
    async with served.client(await served.key("Notes app", "notes")) as client:
        for method, path in SCOPES["notes"]:
            response = await client.request(method, path.replace("{note_id}", "3"))
            assert response.status_code == 200, (method, path, response.text)


async def test_every_other_route_and_method_the_app_has_is_a_403(served: Served) -> None:
    named = set(SCOPES["notes"])
    refused = 0
    async with served.client(await served.key("Notes app", "notes")) as client:
        for route in iter_route_contexts(served.app.routes):
            if not isinstance(route.original_route, APIRoute) or route.path is None:
                continue
            if (route.endpoint.__module__ if route.endpoint else "").startswith("foundation_backend"):
                continue
            for method in route.methods or ():
                if (method, route.path) in named:
                    continue
                path = route.path.replace("{note_id}", "3").replace("{section}", "x").replace("{rest:path}", "y/z")
                response = await client.request(method, path)
                assert response.status_code == 403, (method, route.path)
                assert read_keys.NOT_THIS_ROUTE in response.text
                refused += 1
    # GET /mine and /{id}, PUT, DELETE, share, DELETE files, the shared router twice, the catch-all.
    assert refused == 11


async def test_a_reading_method_outside_the_scope_is_a_403_too(served: Served) -> None:
    async with served.client(await served.key("Notes app", "notes")) as client:
        assert (await client.patch("/api/notes/3")).status_code == 200
        assert (await client.get("/api/notes/3")).status_code == 403


async def test_the_route_is_compared_and_not_the_address(served: Served) -> None:
    async with served.client(await served.key("Tags app", "tags")) as client:
        assert (await client.get("/api/tags/3")).status_code == 200
        # The same router, the same function, another prefix.
        assert (await client.get("/api/secrets/3")).status_code == 403
        assert (await client.post("/api/tags/3")).status_code == 403
        # Written another way, an address still reaches one route, whose
        # name decides: an encoded letter is this route, a decoded slash
        # is another.
        assert (await client.get("/api/t%61gs/3")).status_code == 200
        assert (await client.post("/api/tags/%2E%2E/notes")).status_code == 403
        assert (await client.post("/api/tags%2F3/x")).status_code == 403


async def test_a_route_served_without_its_context_is_refused(served: Served) -> None:
    # Were FastAPI to stop saying which inclusion matched, a prefixed route
    # is refused, not taken for another.
    route = next(r for r in shared.routes if isinstance(r, APIRoute) and "GET" in r.methods)

    class Bare:
        app = served.app
        method = "GET"
        scope = {"route": route}

    assert not read_keys._scope_opens(Bare(), ["tags"])  # type: ignore[arg-type]
    # Nor is another route that declares the very path a scope names.
    Bare.scope = {"route": APIRoute("/api/tags/{note_id}", lambda: None)}
    assert not read_keys._scope_opens(Bare(), ["tags"])  # type: ignore[arg-type]


async def test_a_key_with_two_scopes_opens_both(served: Served) -> None:
    async with served.client(await served.key("Both", "notes", "tags")) as client:
        assert (await client.post("/api/notes")).status_code == 200
        assert (await client.get("/api/tags/3")).status_code == 200
        assert (await client.delete("/api/notes/3")).status_code == 403


async def test_a_scope_the_app_no_longer_registers_opens_nothing(served: Served) -> None:
    key = await served.key("Notes app", "notes")
    for scopes in ({"tags": SCOPES["tags"]}, {}):
        app = make_app()
        app.dependency_overrides = served.app.dependency_overrides
        read_keys.register_scopes(app, scopes)
        async with Served(app, served.session, served.reader).client(key) as client:
            for method, path in [*SCOPES["notes"], *SCOPES["tags"]]:
                response = await client.request(method, path.replace("{note_id}", "3"))
                assert response.status_code == 403, (method, path)


async def test_a_scope_grows_with_the_app_and_no_new_key(served: Served) -> None:
    key = await served.key("Tags app", "tags")
    app = make_app()
    app.dependency_overrides = served.app.dependency_overrides
    read_keys.register_scopes(app, {"tags": [*SCOPES["tags"], ("POST", "/api/tags/{note_id}")]})
    async with Served(app, served.session, served.reader).client(key) as client:
        assert (await client.post("/api/tags/3")).status_code == 200


# --- Every other key ------------------------------------------------------


async def test_a_key_with_no_scope_still_only_reads(served: Served) -> None:
    plain = await served.key("Plain")
    limited = await served.key("Limited", only=["/api/notes"])
    for key in (plain, limited):
        async with served.client(key) as client:
            assert (await client.get("/api/notes/3")).status_code == 200
            for method, path in SCOPES["notes"]:
                if method == "GET":
                    continue
                response = await client.request(method, path.replace("{note_id}", "3"))
                assert response.status_code == 403 and read_keys.READ_ONLY in response.text, (method, path)


async def test_a_scoped_key_holds_no_path_for_code_that_knows_no_scopes(served: Served) -> None:
    await served.key("Notes app", "notes", "notes")
    row = served.reader.exec(select(ReadKey)).one()
    assert read_keys.scopes_of(row) == ["notes"]
    # A release that has only_paths and no scopes: null would open every path.
    assert read_keys.only_paths_of(row) == []


# --- The sign-in routes ---------------------------------------------------


@pytest.mark.parametrize(
    "path",
    ["/auth/x", "/api/auth/x", "/API/Auth/x", "/mcp/x", "/api/mcp/x", "/oauth/x", "/.well-known/x", "/api/%61uth/x"],
)
async def test_no_scope_opens_the_sign_in_routes(served: Served, path: str) -> None:
    app = make_app()
    app.dependency_overrides = served.app.dependency_overrides
    # A route that takes any address, the refused ones among them.
    read_keys.register_scopes(app, {"any": [("POST", "/{section}/{rest:path}")]})
    everywhere = Served(app, served.session, served.reader)
    async with everywhere.client(await everywhere.key("Any", "any")) as client:
        assert (await client.post("/other/x")).status_code == 200
        assert (await client.post(path)).status_code == 401, path


async def test_a_proxys_prefix_doesnt_hide_a_sign_in_route(served: Served) -> None:
    key = await served.key("Plain")
    transport = ASGITransport(app=served.app, root_path="/proxy")
    async with AsyncClient(transport=transport, base_url="http://test", headers={"Authorization": f"Bearer {key}"}) as client:
        assert (await client.get("/proxy/api/notes")).status_code == 200
        assert (await client.get("/proxy/api/auth/me")).status_code == 401


# --- Registering ----------------------------------------------------------


@pytest.mark.parametrize(
    ("scopes", "message"),
    [
        ({"notes": [("GET", "/api/nothing")]}, "doesn't have: GET /api/nothing"),
        # The route is there, not by that method.
        ({"notes": [("DELETE", "/api/notes")]}, "doesn't have"),
        # Its path is the declared one: no prefix left out, no other name.
        ({"notes": [("PATCH", "/notes/{note_id}")]}, "doesn't have"),
        ({"notes": [("PATCH", "/api/notes/{id}")]}, "doesn't have"),
        ({"notes": [("PATCH", "/api/notes/3")]}, "doesn't have"),
        ({"me": [("GET", "/api/auth/me")]}, "no key may open"),
        ({"token": [("POST", "/oauth/token")]}, "no key may open"),
        ({"mcp": [("POST", "/mcp")]}, "no key may open"),
        ({"notes": []}, "names no routes"),
        ({"Notes!": [("GET", "/api/notes")]}, "isn't a scope's name"),
    ],
)
def test_a_scope_the_app_cant_serve_stops_it_at_start(
    scopes: dict[str, list[read_keys.ScopeRoute]], message: str
) -> None:
    app = make_app()
    with pytest.raises(ValueError, match=message):
        read_keys.register_scopes(app, scopes)
    assert read_keys.scope_routes(app) == {}


def test_a_sign_in_route_served_elsewhere_is_refused_too() -> None:
    app = FastAPI()
    app.include_router(auth.password_router, prefix="/v1/account")
    with pytest.raises(ValueError, match="no key may open"):
        read_keys.register_scopes(app, {"account": [("POST", "/v1/account/auth/password")]})


def test_an_apps_own_route_under_a_refused_path_is_refused() -> None:
    # Not the package's route: the path alone refuses it.
    app = FastAPI()
    app.add_api_route("/api/auth/custom", shared_route, methods=["POST"])
    with pytest.raises(ValueError, match="no key may open"):
        read_keys.register_scopes(app, {"custom": [("POST", "/api/auth/custom")]})


def test_a_route_whose_router_is_also_mounted_is_refused() -> None:
    router = APIRouter()
    router.add_api_route("/notes", shared_route, methods=["POST"])
    outer = APIRouter()
    outer.mount("/inner", router)
    for mounted in (router, outer):
        app = FastAPI()
        app.include_router(router)
        app.mount("/x", mounted)
        with pytest.raises(ValueError, match="also mounted"):
            read_keys.register_scopes(app, {"notes": [("POST", "/notes")]})
    # Another router's mount, or an app of its own, is no reason to refuse.
    app = FastAPI()
    app.include_router(router)
    app.mount("/x", notes)
    app.mount("/y", FastAPI())
    read_keys.register_scopes(app, {"notes": [("POST", "/notes")]})


def test_a_scope_is_registered_once() -> None:
    app = make_app()
    read_keys.register_scopes(app, {"tags": SCOPES["tags"]})
    with pytest.raises(ValueError, match="registered twice"):
        read_keys.register_scopes(app, {"tags": SCOPES["tags"]})
    read_keys.register_scopes(app, {"notes": SCOPES["notes"]})
    assert read_keys.scope_routes(app) == SCOPES


# --- Making one -----------------------------------------------------------


async def test_an_unknown_scope_is_refused_when_the_key_is_made(served: Served) -> None:
    with pytest.raises(ValueError, match="registers no read key scope 'other'"):
        await served.key("Bad", "notes", "other")
    user = await served.session.get(User, USER_ID)
    assert user is not None
    # An app that registers no scope makes no key that writes; nor does a call with no app.
    for app in (make_app(), None):
        with pytest.raises(ValueError, match="registers no read key scope"):
            await read_keys.create_read_key(served.session, user, "Bad", scopes=["notes"], app=app)
    for only, scopes in ((None, []), (["/api/notes"], ["notes"])):
        with pytest.raises(ValueError):
            await read_keys.create_read_key(served.session, user, "Bad", only, scopes=scopes, app=served.app)
    assert served.reader.exec(select(ReadKey)).all() == []


APP_MODULE = """
from fastapi import FastAPI
from foundation_backend import read_keys

app = FastAPI()
bare = FastAPI()


@app.patch("/api/notes/{note_id}")
def change_note(note_id: int) -> None: ...


read_keys.register_scopes(app, {"notes": [("PATCH", "/api/notes/{note_id}")]})
"""


def test_the_script_makes_a_scoped_key(tmp_path: Path) -> None:
    database = tmp_path / "keys.db"
    engine = create_engine(f"sqlite:///{database.as_posix()}")
    SQLModel.metadata.create_all(engine)
    with SyncSession(engine) as session:
        session.add(User(id=1, email="writer@example.com", name="W", password_hash="x"))
        session.commit()
    engine.dispose()
    (tmp_path / "app").mkdir()
    (tmp_path / "app" / "__init__.py").touch()
    (tmp_path / "app" / "main.py").write_text(APP_MODULE)

    def run(label: str, *args: str) -> subprocess.CompletedProcess[str]:
        env = {**os.environ, "DATABASE_URL": f"sqlite+aiosqlite:///{database.as_posix()}", "READ_KEYS_ENABLED": "true"}
        command = [sys.executable, "-m", "foundation_backend.scripts.create_read_key", "writer@example.com", label, *args]
        return subprocess.run(command, capture_output=True, text=True, env=env, cwd=tmp_path)

    made = run("Notes app", "--scope", "notes")
    assert made.returncode == 0, made.stderr
    assert "PATCH /api/notes/{note_id}" in made.stderr
    for args, message in (
        (("--scope", "other"), "registers no read key scope 'other'"),
        (("--scope", "notes", "--app", "app.main:bare"), "registers no read key scope 'notes'"),
        (("--scope", "notes", "--app", "app.nothing:app"), "Couldn't load the app"),
        (("--scope", "notes", "--only", "/api/notes"), "not both"),
    ):
        refused = run("Bad", *args)
        assert refused.returncode == 1 and message in refused.stderr, refused.stderr
    connection = sqlite3.connect(database)
    assert connection.execute("SELECT label, scopes, only_paths FROM read_keys").fetchall() == [
        ("Notes app", '["notes"]', "[]")
    ]
    connection.close()


# --- The write log --------------------------------------------------------


@pytest.mark.parametrize(("path", "record_id"), [("/api/notes", 1), ("/api/engine-notes", 2)])
async def test_a_write_made_with_a_key_names_the_key(served: Served, path: str, record_id: int) -> None:
    key = await served.key("Notes app", "notes")
    async with served.client(key) as client:
        assert (await client.post(path)).status_code == 200
    # And a person's write, just after, names none.
    async with served.client(cookies=await session_cookie(served.session, USER_ID)) as client:
        assert (await client.post(path)).status_code == 200
    rows = served.reader.exec(select(AuditEntry).order_by(AuditEntry.id)).all()  # type: ignore[arg-type]
    assert [(row.read_key, row.client_id, row.user_id, row.record_id) for row in rows] == [
        ("Notes app", None, USER_ID, record_id),
        (None, None, USER_ID, record_id),
    ]
    history = await read_history(served.session, "notes", record_id)
    assert [change.read_key for change in history] == [None, "Notes app"]


async def test_the_key_itself_is_never_logged(
    served: Served, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    key = await served.key("Notes app", "notes")
    caplog.set_level(0)
    async with served.client(key) as client:
        assert (await client.post("/api/notes")).status_code == 200
        assert (await client.delete("/api/notes/3")).status_code == 403
    assert key not in caplog.text
    assert key.encode() not in (tmp_path / "keys.db").read_bytes()


def test_a_records_history_names_the_key() -> None:
    class Entity:
        summary: tuple[str, ...] = ()

    change = Change(
        id=1, at=datetime(2026, 1, 1, tzinfo=timezone.utc), action="create", user_id=1, user_name="Writer",
        client_id=None, chat_name=None, before=None, after={}, read_key="Notes app",
    )  # fmt: skip
    assert "Writer with the key 'Notes app' created it" in mcp_tools._change_line(Entity(), change)  # type: ignore[arg-type]


# --- The limits -----------------------------------------------------------


async def test_a_wrong_key_on_a_scopes_route_counts_as_any_wrong_key_does(served: Served) -> None:
    key = await served.key("Notes app", "notes")
    for _ in range(config.LOGIN_MAX_FAILURES_PER_IP):
        async with served.client("rk_guess") as client:
            assert (await client.post("/api/notes")).status_code == 401
    assert len(served.reader.exec(select(LoginFailure)).all()) == config.LOGIN_MAX_FAILURES_PER_IP
    async with served.client(key) as client:
        assert (await client.post("/api/notes")).status_code == 429
    # A good key refused for its scope is no failure, and no use either.
    async with served.client(key, ip="10.8.0.2") as client:
        assert (await client.delete("/api/notes/3")).status_code == 403
    assert len(served.reader.exec(select(LoginFailure)).all()) == config.LOGIN_MAX_FAILURES_PER_IP
    assert served.reader.exec(select(ReadKey)).one().last_used_at is None


def test_the_reference_migration_is_the_templates() -> None:
    root = Path(__file__).parents[3]
    ours = root / "packages/backend-foundation/src/foundation_backend/migrations/0023_read_key_scopes.py"
    template = root / "template/backend/migrations/versions/0026_read_key_scopes.py"
    text = ours.read_text(encoding="utf-8").replace('"0023"', '"0026"').replace('"0022"', '"0025"')
    text = text.replace("Revision ID: 0023", "Revision ID: 0026").replace("Revises: 0022", "Revises: 0025")
    assert text == template.read_text(encoding="utf-8")
