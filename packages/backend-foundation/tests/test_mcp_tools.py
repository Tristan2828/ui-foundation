"""The MCP tools against the package alone: an app's entities are
registered (`register_entities`), checked, and the tools are generated
from them and call their functions. A stand-in entity here, kept in a
list, with no table of its own; the OAuth sign-in and /mcp over HTTP, and
a real entity's create, update, delete and audit rows, are the template's
tests/test_mcp.py, through its own entities.
"""

import json
import re
from collections.abc import Iterator, Sequence
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from typing import Any

import pytest
from fastapi import HTTPException
from pydantic import Field
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import audit, mcp, mcp_tools
from foundation_backend.mcp import ListArgs, McpEntity, check_entities, register_entities
from foundation_backend.mcp_tools import Caller, ToolError, call_tool, tool_definitions
from foundation_backend.models import OAuthClient, User
from foundation_backend.routers import mcp as mcp_router
from foundation_backend.schemas import CamelModel


class NoteOut(CamelModel):
    id: int
    title: str
    pinned: bool


NOTES = [NoteOut(id=1, title="Shopping", pinned=True), NoteOut(id=2, title="Garden plan", pinned=False)]


async def _get(_session: AsyncSession, _user: User, record_id: int) -> NoteOut:
    for note in NOTES:
        if note.id == record_id:
            return note
    raise HTTPException(status_code=404)


async def _list(_session: AsyncSession, _user: User, args: ListArgs) -> tuple[list[Any], int]:
    found = [note for note in NOTES if not args.search or args.search.lower() in note.title.lower()]
    return found[args.offset : args.offset + args.limit], len(found)


NOTE = McpEntity(name="notes", singular="note", out=NoteOut, title="title", get=_get, list=_list, summary=("pinned",))


@pytest.fixture(autouse=True)
def registry() -> Iterator[None]:
    """Each test registers its own; the registry is emptied after."""
    yield
    mcp.ENTITIES.clear()


@pytest.fixture
def caller() -> Caller:
    return Caller(user=User(id=1, email="test@example.com", name="Test User", password_hash="unused"), client_id="chat")


def test_register_entities_checks_them_and_hands_them_to_the_tools() -> None:
    register_entities({"notes": NOTE})
    # The tools hold the registry itself, so they see what's registered.
    assert mcp_tools.ENTITIES is mcp.ENTITIES
    assert list(mcp_tools.ENTITIES) == ["notes"]
    with pytest.raises(ValueError, match="registered as"):
        register_entities({"memos": NOTE})
    # A refused registration leaves the last good one.
    assert list(mcp.ENTITIES) == ["notes"]


def test_check_entities_refuses_addresses_that_cant_be_told_apart() -> None:
    with pytest.raises(ValueError, match="share the address"):
        check_entities({"notes": NOTE, "memos": replace(NOTE, name="memos", path="/notes")})
    with pytest.raises(ValueError, match="under /api"):
        check_entities({"notes": replace(NOTE, path="/api/notes")})


def test_a_read_only_entity_gets_read_tools_only() -> None:
    register_entities({"notes": NOTE})
    names = {tool["name"] for tool in tool_definitions()}
    assert {"fetch", "search", "list"} <= names
    assert names.isdisjoint({"create", "update", "delete", "restore"})


async def test_the_tools_call_the_entitys_own_functions(session: AsyncSession, caller: Caller) -> None:
    register_entities({"notes": NOTE})
    listed = await call_tool(session, caller, "list", {"entity": "notes"})
    assert listed is not None and listed.startswith("notes 1–2 of 2:")
    assert "Shopping" in listed and "Garden plan" in listed
    fetched = await call_tool(session, caller, "fetch", {"url": "/notes/2"})
    assert fetched is not None and "Garden plan" in fetched
    # A write tool the entity doesn't offer isn't a tool at all.
    assert await call_tool(session, caller, "create", {"entity": "notes", "fields": {}}) is None


async def test_an_unknown_entity_is_a_refusal_naming_the_ones_there_are(session: AsyncSession, caller: Caller) -> None:
    register_entities({"notes": NOTE})
    with pytest.raises(ToolError, match="Entities: notes"):
        await call_tool(session, caller, "list", {"entity": "widgets"})


class ShelfOut(CamelModel):
    id: int
    shelf_name: str


class BookOut(CamelModel):
    id: int
    title: str
    shelf_id: int


SHELF = McpEntity(
    name="shelves",
    singular="shelf",
    out=ShelfOut,
    title="shelfName",
    get=lambda _s, _u, record_id: _found(ShelfOut(id=record_id, shelf_name="Top")),
    list=lambda _s, _u, _a: _found(([], 0)),
)
BOOK = McpEntity(
    name="books",
    singular="book",
    out=BookOut,
    title="title",
    get=lambda _s, _u, record_id: _found(BookOut(id=record_id, title="Dune", shelf_id=3)),
    list=lambda _s, _u, _a: _found(([], 0)),
    relations={"shelfId": "shelves"},
)


async def _found(value: Any) -> Any:
    return value


# ------------------------------------------------ records that live in another app


class PlaylistOut(CamelModel):
    id: int
    title: str
    song_ids: list[int]
    cover_id: int | None


async def _unreachable(*_args: Any) -> Any:
    raise ToolError("The music app didn't answer.")


async def _bug(*_args: Any) -> Any:
    raise RuntimeError("a bug")


SONG = replace(NOTE, name="songs", singular="song")
PLAYLIST = McpEntity(
    name="playlists",
    singular="playlist",
    out=PlaylistOut,
    title="title",
    get=lambda _s, _u, record_id: _found(PlaylistOut(id=record_id, title="Evening", song_ids=[2, 9, 1, 2], cover_id=1)),
    list=lambda _s, _u, _a: _found(([], 0)),
    relations={"songIds": "songs", "coverId": "songs"},
)


async def test_search_answers_without_an_entity_that_cant_be_reached_and_names_it(
    session: AsyncSession, caller: Caller
) -> None:
    # Registered first: the entities after it are still searched.
    register_entities({"songs": replace(SONG, list=_unreachable), "notes": NOTE})
    found = await call_tool(session, caller, "search", {"query": "garden"})
    unreached = "Couldn't be searched, so this answer leaves them out:\n- songs: The music app didn't answer."
    assert found == f"notes:\n- Garden plan — /notes/2 (pinned: no)\n\n{unreached}"
    # No match elsewhere is never said as if songs had been looked in.
    nothing = await call_tool(session, caller, "search", {"query": "zebra"})
    assert nothing == f"Nothing matches 'zebra'.\n\n{unreached}"


async def test_search_is_refused_when_no_entity_could_be_reached(session: AsyncSession, caller: Caller) -> None:
    register_entities({"songs": replace(SONG, list=_unreachable, group="music"), "notes": NOTE})
    with pytest.raises(ToolError, match="Nothing could be searched.\n- songs: The music app didn't answer."):
        await call_tool(session, caller, "search", {"query": "garden", "group": "music"})


async def test_search_still_fails_on_an_unexpected_error(session: AsyncSession, caller: Caller) -> None:
    register_entities({"notes": NOTE, "songs": replace(SONG, list=_bug)})
    with pytest.raises(RuntimeError, match="a bug"):
        await call_tool(session, caller, "search", {"query": "garden"})


async def test_fetch_asks_get_for_each_related_record_without_titles(session: AsyncSession, caller: Caller) -> None:
    register_entities({"playlists": PLAYLIST, "songs": SONG})
    fetched = await call_tool(session, caller, "fetch", {"url": "/playlists/1"})
    assert fetched is not None
    songs = "Garden plan (/songs/2), (missing) (/songs/9), Shopping (/songs/1), Garden plan (/songs/2)"
    assert f"Song: {songs}\n" in fetched and fetched.endswith("Cover: Shopping (/songs/1)")


@pytest.mark.parametrize("broken", [{"get": _unreachable}, {"get": _bug, "titles": _unreachable}])
async def test_fetch_shows_a_related_record_that_cant_be_read_by_its_address(
    session: AsyncSession, caller: Caller, broken: dict[str, Any]
) -> None:
    register_entities({"playlists": PLAYLIST, "songs": replace(SONG, **broken)})
    fetched = await call_tool(session, caller, "fetch", {"url": "/playlists/1"})
    assert fetched is not None and fetched.startswith("# Evening\nAddress: /playlists/1\n")
    assert "(couldn't be read) (/songs/2), (couldn't be read) (/songs/9)" in fetched
    assert fetched.endswith("Cover: (couldn't be read) (/songs/1)")


async def test_one_related_record_that_cant_be_read_costs_only_its_own_title(session: AsyncSession, caller: Caller) -> None:
    async def get(session: AsyncSession, user: User, record_id: int) -> NoteOut:
        return await _unreachable() if record_id == 2 else await _get(session, user, record_id)

    register_entities({"playlists": PLAYLIST, "songs": replace(SONG, get=get)})
    fetched = await call_tool(session, caller, "fetch", {"url": "/playlists/1"})
    assert fetched is not None and "(couldn't be read) (/songs/2), (missing) (/songs/9), Shopping (/songs/1)" in fetched


@pytest.mark.parametrize("broken", [{"get": _bug}, {"titles": _bug}])
async def test_fetch_still_fails_on_an_unexpected_error_in_a_related_record(
    session: AsyncSession, caller: Caller, broken: dict[str, Any]
) -> None:
    register_entities({"playlists": PLAYLIST, "songs": replace(SONG, **broken)})
    with pytest.raises(RuntimeError, match="a bug"):
        await call_tool(session, caller, "fetch", {"url": "/playlists/1"})


async def test_fetch_asks_titles_once_for_all_of_a_relations_ids(session: AsyncSession, caller: Caller) -> None:
    asked: list[list[int]] = []

    async def titles(_session: AsyncSession, _user: User, ids: Sequence[int]) -> dict[int, str]:
        asked.append(list(ids))
        return {note.id: note.title for note in NOTES if note.id in ids}

    # get is never called: it would fail.
    register_entities({"playlists": PLAYLIST, "songs": replace(SONG, get=_bug, titles=titles)})
    fetched = await call_tool(session, caller, "fetch", {"url": "/playlists/1"})
    # One call for each relation, each id once; the answer keeps the record's order.
    assert asked == [[2, 9, 1], [1]]
    assert fetched is not None
    songs = "Garden plan (/songs/2), (missing) (/songs/9), Shopping (/songs/1), Garden plan (/songs/2)"
    assert f"Song: {songs}\n" in fetched and fetched.endswith("Cover: Shopping (/songs/1)")


async def test_a_relation_with_no_ids_asks_for_no_titles(session: AsyncSession, caller: Caller) -> None:
    empty = replace(
        PLAYLIST, get=lambda _s, _u, record_id: _found(PlaylistOut(id=record_id, title="New", song_ids=[], cover_id=None))
    )
    register_entities({"playlists": empty, "songs": replace(SONG, get=_bug, titles=_bug)})
    fetched = await call_tool(session, caller, "fetch", {"url": "/playlists/1"})
    assert fetched is not None and fetched.endswith("Song: (none)\nCover: (not set)")


class NoteFilters(CamelModel):
    pinned: bool


async def test_a_related_records_camel_case_title_is_read_by_its_wire_name(session: AsyncSession, caller: Caller) -> None:
    # A title like "shelfName" is the out field's wire name; the related
    # record is an out model, whose attribute is shelf_name.
    register_entities({"books": BOOK, "shelves": SHELF})
    fetched = await call_tool(session, caller, "fetch", {"url": "/books/1"})
    assert fetched is not None and "Shelf: Top (/shelves/3)" in fetched, fetched


async def test_a_required_filter_left_out_is_a_refusal(session: AsyncSession, caller: Caller) -> None:
    register_entities({"notes": replace(NOTE, filters=NoteFilters)})
    with pytest.raises(ToolError, match="Filters not understood.\n- pinned"):
        await call_tool(session, caller, "list", {"entity": "notes"})


async def test_an_error_in_an_entity_is_a_failed_tool_naming_it(session: AsyncSession, monkeypatch: pytest.MonkeyPatch) -> None:
    # Not a 500 (a chat's connector says only "isn't responding"): the
    # tool fails with the error's class and message, and it is reported.
    # The user is the session's own, as over /mcp: the rollback expires it,
    # so the report must not read caller.user (MissingGreenlet).
    user = await session.get(User, 1)
    assert user is not None
    caller = Caller(user=user, client_id="chat")
    reported: list[tuple[BaseException, int | None]] = []
    monkeypatch.setattr(mcp_router, "report_error", lambda exc, context: reported.append((exc, context.user_id)))

    async def _broken(_session: AsyncSession, _user: User, _record_id: int) -> NoteOut:
        raise AttributeError("'NoteOut' object has no attribute 'shelf'")

    register_entities({"notes": replace(NOTE, get=_broken)})
    message = {"jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {"name": "fetch", "arguments": {"url": "/notes/1"}}}
    answer = await mcp_router._handle(message, caller, session)
    assert answer is not None and answer["result"]["isError"] is True
    text = answer["result"]["content"][0]["text"]
    assert text == "The fetch tool failed with an error in the app: AttributeError: 'NoteOut' object has no attribute 'shelf'"
    assert len(reported) == 1 and isinstance(reported[0][0], AttributeError) and reported[0][1] == 1


TASK = replace(NOTE, name="tasks", singular="task", group="work")
DIARY = replace(NOTE, name="diary", singular="entry", group="home")


async def test_search_looks_in_one_group_when_given_one(session: AsyncSession, caller: Caller) -> None:
    register_entities({"notes": NOTE, "tasks": TASK, "diary": DIARY})
    everywhere = await call_tool(session, caller, "search", {"query": "garden"})
    assert everywhere is not None and {"notes:", "tasks:", "diary:"} <= set(everywhere.splitlines())
    in_work = await call_tool(session, caller, "search", {"query": "garden", "group": "work"})
    assert in_work is not None and in_work.splitlines()[0] == "tasks:"
    assert "notes:" not in in_work and "diary:" not in in_work
    nothing = await call_tool(session, caller, "search", {"query": "zebra", "group": "home"})
    assert nothing == "Nothing in home matches 'zebra'."


async def test_an_unknown_group_is_a_refusal_naming_the_ones_there_are(session: AsyncSession, caller: Caller) -> None:
    register_entities({"notes": NOTE, "tasks": TASK, "diary": DIARY})
    with pytest.raises(ToolError, match="group must be one of: work, home."):
        await call_tool(session, caller, "search", {"query": "garden", "group": "health"})
    register_entities({"notes": NOTE})
    with pytest.raises(ToolError, match="no entity has a group"):
        await call_tool(session, caller, "search", {"query": "garden", "group": "work"})


def test_search_offers_group_only_when_an_entity_has_one() -> None:
    register_entities({"notes": NOTE})
    search = next(t for t in tool_definitions() if t["name"] == "search")
    assert "group" not in search["inputSchema"]["properties"]
    register_entities({"notes": NOTE, "tasks": TASK, "diary": DIARY})
    search = next(t for t in tool_definitions() if t["name"] == "search")
    assert search["inputSchema"]["properties"]["group"]["enum"] == ["work", "home"]
    assert "(work: tasks; home: diary)" in search["description"]


def test_check_entities_refuses_a_group_that_isnt_a_slug() -> None:
    with pytest.raises(ValueError, match="group 'Health'"):
        check_entities({"notes": replace(NOTE, group="Health")})


# ------------------------------------------------ instructions, descriptions, text edits, notes


class MemoOut(CamelModel):
    id: int
    title: str
    body: str | None


class MemoUpdate(CamelModel):
    title: str | None = None
    body: str | None = None
    pinned: bool | None = None


MEMOS: dict[int, MemoOut] = {}


async def _get_memo(_session: AsyncSession, _user: User, record_id: int) -> MemoOut:
    if record_id not in MEMOS:
        raise HTTPException(status_code=404)
    return MEMOS[record_id]


async def _list_memos(_session: AsyncSession, _user: User, args: ListArgs) -> tuple[list[Any], int]:
    found = [m for m in MEMOS.values() if not args.search or args.search.lower() in m.title.lower()]
    return found[args.offset : args.offset + args.limit], len(found)


async def _update_memo(_session: AsyncSession, _user: User, record_id: int, payload: MemoUpdate) -> MemoOut:
    memo = MEMOS[record_id]
    MEMOS[record_id] = memo.model_copy(update=payload.model_dump(exclude_unset=True, exclude={"pinned"}))
    return MEMOS[record_id]


async def _gone(_session: AsyncSession, _user: User, _record_id: int) -> None:
    return None


MEMO = McpEntity(
    name="memos",
    singular="memo",
    out=MemoOut,
    title="title",
    get=_get_memo,
    list=_list_memos,
    update_schema=MemoUpdate,
    update=_update_memo,
    text_edits=("body",),
)


@pytest.fixture(autouse=True)
def memos() -> Iterator[None]:
    MEMOS.clear()
    MEMOS[1] = MemoOut(id=1, title="Plan", body="Buy paint.\nSand the boards.\nPaint twice.")
    yield
    mcp.register_instructions("")
    mcp.register_answer_note(None)


@pytest.fixture
async def writer(session: AsyncSession) -> Caller:
    # Writes audit and refresh the user, so it must be the session's own.
    user = await session.get(User, 1)
    assert user is not None
    return Caller(user=user, client_id="chat")


def test_the_built_in_instructions_say_what_can_be_deleted() -> None:
    register_entities({"notes": NOTE})
    assert "Nothing can be deleted." in mcp.server_instructions()
    # Never "nothing" when an entity deletes softly: which ones, and restore.
    soft = replace(MEMO, delete=_gone, restore=_get_memo)
    register_entities({"memos": soft})
    text = mcp.server_instructions()
    assert "Nothing can be deleted" not in text
    assert "delete marks a record deleted and restore brings it back" in text
    register_entities({"notes": NOTE, "memos": soft})
    text = mcp.server_instructions()
    assert "Only these can be deleted: memos." in text and "Nothing can be deleted" not in text
    # And which long texts edit_text changes.
    assert "(memos.body), use edit_text" in text


async def test_initialize_sends_the_apps_instructions_after_the_built_in_ones(session: AsyncSession, caller: Caller) -> None:
    async def instructions() -> str:
        message = {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}
        answer = await mcp_router._handle(message, caller, session)
        assert answer is not None
        text: str = answer["result"]["instructions"]
        return text

    register_entities({"notes": NOTE}, instructions="Notes are the household's shared notes.")
    text = await instructions()
    assert text.startswith("Records are addressed") and text.endswith("\n\nNotes are the household's shared notes.")
    mcp.register_instructions("Only this.", replace=True)
    assert await instructions() == "Only this."
    mcp.register_instructions("")
    assert await instructions() == mcp.built_in_instructions()


async def test_an_app_that_still_assigns_INSTRUCTIONS_keeps_its_text(
    session: AsyncSession, caller: Caller, monkeypatch: pytest.MonkeyPatch
) -> None:
    register_entities({"notes": NOTE})
    monkeypatch.setattr(mcp_router, "INSTRUCTIONS", "An app's own words.")
    message = {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}
    answer = await mcp_router._handle(message, caller, session)
    assert answer is not None and answer["result"]["instructions"] == "An app's own words."


def test_an_entitys_description_is_in_the_tool_descriptions() -> None:
    register_entities({"notes": replace(NOTE, description="A note: a title and whether it's pinned"), "memos": MEMO})
    tools = {tool["name"]: tool for tool in tool_definitions()}
    for name in ("search", "list"):
        assert "notes: A note: a title and whether it's pinned." in tools[name]["description"]
    # No description, no sentence.
    assert "memos:" not in tools["list"]["description"]


def test_check_entities_refuses_text_edits_that_arent_writable_text() -> None:
    with pytest.raises(ValueError, match="text_edits 'pinned' isn't a text field"):
        check_entities({"memos": replace(MEMO, text_edits=("pinned",))})
    with pytest.raises(ValueError, match="text_edits 'notes' isn't a text field"):
        check_entities({"memos": replace(MEMO, text_edits=("notes",))})
    with pytest.raises(ValueError, match="needs update"):
        check_entities({"notes": replace(NOTE, text_edits=("title",))})
    with pytest.raises(ValueError, match="is script_only"):
        check_entities({"memos": replace(MEMO, script_only=("body",))})


class LongMemoUpdate(CamelModel):
    title: str | None = Field(default=None, max_length=200)
    body: str | None = None
    summary: str | None = Field(default=None, max_length=8000)
    code: str | None = Field(default=None, pattern=r"^[A-Z]+$")
    pinned: bool | None = None


def test_long_text_min_length_refuses_a_long_text_missing_from_text_edits() -> None:
    long_memo = replace(MEMO, update_schema=LongMemoUpdate)
    # Off by default: summary (8,000) isn't in text_edits, and nothing says so.
    check_entities({"memos": long_memo})
    with pytest.raises(ValueError, match=r"'memos': 'summary' is a long text \(5,000\+ characters"):
        check_entities({"memos": long_memo}, long_text_min_length=5000)
    with pytest.raises(ValueError, match="'summary' is a long text"):
        register_entities({"memos": long_memo}, long_text_min_length=5000)
    # Covered, it passes: the short title and the patterned code aren't long texts.
    check_entities({"memos": replace(long_memo, text_edits=("body", "summary"))}, long_text_min_length=5000)
    # A higher threshold: summary isn't long, so it mustn't be in text_edits either.
    check_entities({"memos": long_memo}, long_text_min_length=10000)
    with pytest.raises(ValueError, match="text_edits 'summary' isn't a long text"):
        check_entities({"memos": replace(long_memo, text_edits=("body", "summary"))}, long_text_min_length=10000)
    # A script_only long text is a chat's to leave alone.
    check_entities({"memos": replace(long_memo, script_only=("summary",))}, long_text_min_length=5000)
    with pytest.raises(ValueError, match="1 or more"):
        check_entities({"memos": MEMO}, long_text_min_length=0)


def test_edit_text_is_offered_only_for_an_entity_with_text_edits() -> None:
    register_entities({"memos": replace(MEMO, text_edits=())})
    assert "edit_text" not in {tool["name"] for tool in tool_definitions()}
    register_entities({"memos": MEMO})
    edit = next(tool for tool in tool_definitions() if tool["name"] == "edit_text")
    assert edit["inputSchema"]["properties"]["field"]["enum"] == ["body"]
    assert "memos: body" in edit["description"]


async def test_edit_text_replaces_one_passage(session: AsyncSession, writer: Caller) -> None:
    register_entities({"memos": MEMO})
    args = {"url": "/memos/1", "field": "body", "old": "Paint twice.", "new": "Two coats."}
    answer = await call_tool(session, writer, "edit_text", args)
    assert answer is not None and answer.startswith("Updated memo /memos/1. Changed body.")
    assert MEMOS[1].body == "Buy paint.\nSand the boards.\nTwo coats."


async def test_edit_text_refuses_old_text_missing_or_found_twice(session: AsyncSession, writer: Caller) -> None:
    register_entities({"memos": MEMO})
    before = MEMOS[1].body
    with pytest.raises(ToolError, match="old wasn't found in body"):
        await call_tool(session, writer, "edit_text", {"url": "/memos/1", "field": "body", "old": "Varnish", "new": "x"})
    with pytest.raises(ToolError, match="old is in body 2 times"):
        await call_tool(session, writer, "edit_text", {"url": "/memos/1", "field": "body", "old": "aint", "new": "x"})
    with pytest.raises(ToolError, match="either old and new"):
        await call_tool(session, writer, "edit_text", {"url": "/memos/1", "field": "body", "old": "a", "append": "b"})
    with pytest.raises(ToolError, match="field must be one of: body"):
        await call_tool(session, writer, "edit_text", {"url": "/memos/1", "field": "title", "append": "b"})
    assert MEMOS[1].body == before


async def test_edit_text_appends_on_a_new_line(session: AsyncSession, writer: Caller) -> None:
    register_entities({"memos": MEMO})
    await call_tool(session, writer, "edit_text", {"url": "/memos/1", "field": "body", "append": "Clean the brushes."})
    assert MEMOS[1].body == "Buy paint.\nSand the boards.\nPaint twice.\nClean the brushes."
    MEMOS[1] = MEMOS[1].model_copy(update={"body": None})
    await call_tool(session, writer, "edit_text", {"url": "/memos/1", "field": "body", "append": "Start over."})
    assert MEMOS[1].body == "Start over."


# A table's column widths are a comment straight after the table,
# which a read answer hides and the stored text keeps.
TABLE = "Costs:\n\n| Item | Cost |\n| --- | ---: |\n| Paint | $42 |\n\n<!-- table widths: Item=140, Cost=72 -->\n\nPaint twice."
SHOWN = "Costs:\n\n| Item | Cost |\n| --- | ---: |\n| Paint | $42 |\n\nPaint twice."


def test_a_tables_widths_comment_is_hidden_and_any_other_comment_shown() -> None:
    assert mcp_tools._hide_table_widths(TABLE) == SHOWN
    # At the very end, with no blank line before it, or the text's only table.
    assert mcp_tools._hide_table_widths("| A |\n| - |\n| 1 |\n<!-- table widths: A=96 -->") == "| A |\n| - |\n| 1 |"
    # Not straight after a table: any other comment, shown as written.
    loose = "Intro\n\n<!-- table widths: A=96 -->\n\nMore"
    assert mcp_tools._hide_table_widths(loose) == loose
    assert mcp_tools._hide_table_widths("| A |\n\n<!-- a note -->") == "| A |\n\n<!-- a note -->"


async def test_fetch_and_update_hide_the_widths_and_edit_text_keeps_them(session: AsyncSession, writer: Caller) -> None:
    register_entities({"memos": MEMO})
    MEMOS[1] = MEMOS[1].model_copy(update={"body": TABLE})
    fetched = await call_tool(session, writer, "fetch", {"url": "/memos/1"})
    assert fetched is not None and "table widths" not in fetched and "| Paint | $42 |\n\nPaint twice." in fetched

    # A round trip through edit_text keeps the comment in what's stored.
    args = {"url": "/memos/1", "field": "body", "old": "Paint twice.", "new": "Two coats."}
    answer = await call_tool(session, writer, "edit_text", args)
    assert answer is not None and answer.startswith("Updated memo /memos/1. Changed body.")
    assert "table widths" not in answer
    assert MEMOS[1].body == TABLE.replace("Paint twice.", "Two coats.")

    # As does update with another field, and its answer hides it too.
    answer = await call_tool(session, writer, "update", {"url": "/memos/1", "fields": {"title": "Costs"}})
    assert answer is not None and "Changed title." in answer and "table widths" not in answer
    assert MEMOS[1].body is not None and "<!-- table widths: Item=140, Cost=72 -->" in MEMOS[1].body

    # Old spanning the hidden comment isn't in the stored text: the hint says why.
    spanning = {"url": "/memos/1", "field": "body", "old": "| Paint | $42 |\n\nTwo coats.", "new": "x"}
    with pytest.raises(ToolError, match="column widths, which fetch hides"):
        await call_tool(session, writer, "edit_text", spanning)


async def test_search_and_list_leave_out_a_match_only_inside_the_widths(session: AsyncSession, caller: Caller) -> None:
    async def by_body(_session: AsyncSession, _user: User, args: ListArgs) -> tuple[list[Any], int]:
        needle = (args.search or "").lower()
        found = [m for m in MEMOS.values() if needle in f"{m.title} {m.body}".lower()]
        return found[args.offset : args.offset + args.limit], len(found)

    register_entities({"memos": replace(MEMO, list=by_body, summary=("body",))})
    MEMOS[1] = MEMOS[1].model_copy(update={"body": TABLE})
    MEMOS[2] = MemoOut(id=2, title="Widths", body="Measure the window widths.")
    # "Item=140" is only in the comment: no record matches.
    assert await call_tool(session, caller, "search", {"query": "Item=140"}) == "Nothing matches 'Item=140'."
    # "widths" is in memo 2's own text, and in memo 1's comment only.
    found = await call_tool(session, caller, "search", {"query": "widths"})
    assert found is not None and "/memos/2" in found and "/memos/1" not in found
    # A match in its shown text keeps it.
    assert "/memos/1" in (await call_tool(session, caller, "search", {"query": "paint"}) or "")
    listed = await call_tool(session, caller, "list", {"entity": "memos"})
    assert listed is not None and "table widths" not in listed and "Paint twice." in listed


async def test_an_answer_note_is_given_the_call_and_the_entities_shown(session: AsyncSession, caller: Caller) -> None:
    calls: list[tuple[str, dict[str, Any], tuple[str, ...]]] = []

    def note(who: Caller, tool: str, arguments: dict[str, Any], entities: tuple[McpEntity, ...]) -> str | None:
        assert who is caller
        calls.append((tool, arguments, tuple(e.name for e in entities)))
        return "Memos are kept a year." if any(e.name == "memos" for e in entities) else None

    register_entities({"notes": NOTE, "memos": MEMO})
    mcp.register_answer_note(note)
    fetched = await call_tool(session, caller, "fetch", {"url": "/memos/1"})
    assert fetched is not None and fetched.endswith("Paint twice.\n\nMemos are kept a year.")
    listed = await call_tool(session, caller, "list", {"entity": "notes"})
    assert listed is not None and "kept a year" not in listed
    await call_tool(session, caller, "search", {"query": "plan"})
    assert calls == [
        ("fetch", {"url": "/memos/1"}, ("memos",)),
        ("list", {"entity": "notes"}, ("notes",)),
        ("search", {"query": "plan"}, ("notes", "memos")),
    ]


async def test_an_answer_note_can_be_async_and_a_failing_one_is_left_out(
    session: AsyncSession, caller: Caller, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def later(*_: Any) -> str:
        return "From an async note."

    register_entities({"memos": MEMO})
    mcp.register_answer_note(later)
    fetched = await call_tool(session, caller, "fetch", {"url": "/memos/1"})
    assert fetched is not None and fetched.endswith("\n\nFrom an async note.")

    reported: list[BaseException] = []
    monkeypatch.setattr(mcp_tools, "report_error", lambda exc, _context: reported.append(exc))

    def broken(*_: Any) -> str:
        raise RuntimeError("note failed")

    mcp.register_answer_note(broken)
    fetched = await call_tool(session, caller, "fetch", {"url": "/memos/1"})
    assert fetched is not None and fetched.endswith("Paint twice.")
    assert len(reported) == 1 and str(reported[0]) == "note failed"
    # A refused call gets no note.
    mcp.register_answer_note(later)
    with pytest.raises(ToolError):
        await call_tool(session, caller, "fetch", {"url": "/memos/9"})


async def test_a_write_whose_render_fails_is_logged_and_answered_as_saved(
    session: AsyncSession, writer: Caller, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Answered as a failure, the chat would write again: a duplicate."""
    register_entities({"memos": MEMO})
    reported: list[tuple[BaseException, dict[str, str]]] = []
    monkeypatch.setattr(mcp_tools, "report_error", lambda exc, context: reported.append((exc, context.tags)))
    render = mcp_tools._render

    async def broken(*_: Any) -> str:
        raise RuntimeError("render failed")

    monkeypatch.setattr(mcp_tools, "_render", broken)
    answer = await call_tool(session, writer, "update", {"url": "/memos/1", "fields": {"title": "Plan B"}})
    assert answer is not None
    assert answer.startswith("Updated memo /memos/1. Changed title.")
    assert "was saved, but it couldn't be shown here. Don't save it again: fetch /memos/1 to read it." in answer
    assert MEMOS[1].title == "Plan B"
    # The write is in the log, and the failure was reported.
    logged = await audit.read_history(session, "memos", 1, limit=5)
    assert [(change.action, change.after) for change in logged] == [("update", {"title": "Plan B"})]
    assert [(str(exc), tags) for exc, tags in reported] == [
        ("render failed", {"mcp_tool": "update", "mcp_render": "failed"})
    ]
    # The session still serves the next call in the batch.
    monkeypatch.setattr(mcp_tools, "_render", render)
    fetched = await call_tool(session, writer, "fetch", {"url": "/memos/1"})
    assert fetched is not None and fetched.startswith("# Plan B")


async def test_the_definitions_are_built_once_per_registry(
    session: AsyncSession, caller: Caller, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Building the definitions generates each schema's JSON schema, so
    tools/list and tools/call reuse one build until the registry changes."""
    builds: list[None] = []
    build = mcp_tools._build_definitions

    def counted() -> list[dict[str, Any]]:
        builds.append(None)
        return build()

    monkeypatch.setattr(mcp_tools, "_build_definitions", counted)
    register_entities({"notes": NOTE, "memos": MEMO})
    first = tool_definitions()
    for _ in range(20):
        assert await call_tool(session, caller, "fetch", {"url": "/memos/1"}) is not None
        assert await call_tool(session, caller, "create", {"entity": "memos", "fields": {}}) is None
        assert tool_definitions() == first
    assert len(builds) == 1
    # A copy each time: changing one answer doesn't change the next.
    first[0]["name"] = "changed"
    assert tool_definitions()[0]["name"] == "fetch"
    # Registering again, or changing the registry in place as a test can,
    # builds them again, so the tools see the entities registered now.
    register_entities({"notes": NOTE})
    assert "update" not in {tool["name"] for tool in tool_definitions()}
    assert await call_tool(session, caller, "update", {"url": "/memos/1", "fields": {}}) is None
    mcp.ENTITIES["memos"] = MEMO
    assert "update" in {tool["name"] for tool in tool_definitions()}
    mcp.ENTITIES["memos"] = replace(MEMO, text_edits=())
    assert "edit_text" not in {tool["name"] for tool in tool_definitions()}
    assert len(builds) == 4


# ---------------------------------------------------------------- history


async def _readable(_session: AsyncSession, _user: User, record_id: int) -> None:
    """The app's check: notes 1 and 2 exist, note 3 is someone else's."""
    if record_id == 3:
        raise HTTPException(status_code=403, detail="That note is someone else's.")
    if record_id not in (1, 2):
        raise HTTPException(status_code=404)


HISTORIED = replace(NOTE, history=_readable)


async def _log_note_changes(session: AsyncSession) -> None:
    """Note 1's changes, oldest first: created in the app, renamed by a
    chat, pinned by a chat since removed, unpinned by an account since
    removed, deleted. And one change to note 2."""
    now = datetime(2026, 12, 5, 14, 3, tzinfo=timezone.utc)
    session.add(OAuthClient(client_id="desk", client_name="Claude", redirect_uris="[]", created_at=now))
    session.add(User(id=2, email="gone@example.com", name="Gone", password_hash="unused"))
    await session.commit()
    rows = [
        (1, None, "create", None, {"id": 1, "title": "Shop", "pinned": False}),
        (1, "desk", "update", {"title": "Shop"}, {"title": "Shopping"}),
        (1, "vanished", "update", {"pinned": False}, {"pinned": True}),
        (2, None, "update", {"pinned": True, "title": "Shopping"}, {"pinned": False, "title": "Shopping list"}),
        (1, None, "delete", {"id": 1, "title": "Shopping list", "pinned": False}, {"id": 1, "title": "Shopping list", "pinned": False}),
    ]
    for minutes, (user_id, client_id, action, before, after) in enumerate(rows):
        row = audit._row(user_id=user_id, client_id=client_id, action=action, entity="notes", record_id=1, before=before, after=after)
        row.at = now + timedelta(minutes=minutes)
        session.add(row)
    other = audit._row(user_id=1, client_id=None, action="update", entity="notes", record_id=2, before={"pinned": False}, after={"pinned": True})
    other.at = now
    session.add(other)
    await session.commit()
    gone = await session.get(User, 2)
    assert gone is not None
    await session.delete(gone)
    await session.commit()


def test_history_is_listed_only_when_an_entity_sets_it_and_is_read_only() -> None:
    register_entities({"notes": NOTE})
    assert "history" not in {tool["name"] for tool in tool_definitions()}
    assert "call history" not in mcp.server_instructions()
    register_entities({"notes": HISTORIED, "memos": MEMO})
    history = next(tool for tool in tool_definitions() if tool["name"] == "history")
    assert history["annotations"]["readOnlyHint"] is True
    assert history["annotations"].get("destructiveHint") is not True
    # Only the entities with a history.
    assert history["inputSchema"]["properties"]["entity"]["enum"] == ["notes"]
    assert history["inputSchema"]["properties"]["limit"]["maximum"] == 50
    assert history["inputSchema"]["required"] == ["entity", "id"]
    assert "To answer who changed a record or when, call history." in mcp.server_instructions()


async def test_history_is_a_records_changes_newest_first_with_who_and_which_chat(session: AsyncSession, caller: Caller) -> None:
    register_entities({"notes": HISTORIED})
    await _log_note_changes(session)
    answer = await call_tool(session, caller, "history", {"entity": "notes", "id": 1})
    assert answer == "\n".join(
        [
            "Changes to /notes/1, newest first (times in UTC):",
            # A delete names the summary keys only, not the whole record.
            "- 2026-12-05T14:07:00Z Test User deleted it (pinned: false)",
            # A removed account is someone.
            '- 2026-12-05T14:06:00Z someone updated: pinned: true → false; title: "Shopping" → "Shopping list"',
            # A chat that's gone is an AI chat.
            "- 2026-12-05T14:05:00Z Test User via an AI chat updated: pinned: false → true",
            '- 2026-12-05T14:04:00Z Test User via Claude updated: title: "Shop" → "Shopping"',
            "- 2026-12-05T14:03:00Z Test User created it (pinned: false)",
        ]
    )


async def test_history_pages_with_before_id(session: AsyncSession, caller: Caller) -> None:
    register_entities({"notes": HISTORIED})
    await _log_note_changes(session)
    first = await call_tool(session, caller, "history", {"entity": "notes", "id": 1, "limit": 2})
    assert first is not None
    lines = first.splitlines()
    assert len(lines) == 4 and "deleted it" in lines[1] and "someone updated" in lines[2]
    last = lines[-1]
    assert last.startswith("There may be older changes: call history again with beforeId ")
    before_id = int(last.rsplit(" ", 1)[-1].rstrip("."))
    rest = await call_tool(session, caller, "history", {"entity": "notes", "id": 1, "limit": 2, "beforeId": before_id})
    assert rest is not None and "via an AI chat" in rest and "via Claude" in rest and "created it" not in rest
    # The last page has no beforeId line, and past the oldest there's nothing.
    end = await call_tool(session, caller, "history", {"entity": "notes", "id": 1, "limit": 4, "beforeId": before_id})
    assert end is not None and end.splitlines()[-1].endswith("created it (pinned: false)")
    oldest_id = (await audit.read_history(session, "notes", 1, limit=50))[-1].id
    assert await call_tool(session, caller, "history", {"entity": "notes", "id": 1, "beforeId": oldest_id}) == (
        "No changes to /notes/1 are logged before that change."
    )
    assert await call_tool(session, caller, "history", {"entity": "notes", "id": 2}) == (
        "Changes to /notes/2, newest first (times in UTC):\n- 2026-12-05T14:03:00Z Test User updated: pinned: false → true"
    )


async def test_history_is_refused_as_get_is_when_the_entitys_check_raises(session: AsyncSession, caller: Caller) -> None:
    register_entities({"notes": HISTORIED, "memos": MEMO})
    await _log_note_changes(session)
    with pytest.raises(ToolError, match=r"^No note at /notes/9\.$"):
        await call_tool(session, caller, "history", {"entity": "notes", "id": 9})
    with pytest.raises(ToolError, match="can't be read: That note is someone else's."):
        await call_tool(session, caller, "history", {"entity": "notes", "id": 3})
    # An entity with no history isn't one the tool takes.
    with pytest.raises(ToolError, match="entity must be one with a history: notes."):
        await call_tool(session, caller, "history", {"entity": "memos", "id": 1})
    with pytest.raises(ToolError, match="id must be"):
        await call_tool(session, caller, "history", {"entity": "notes"})
    with pytest.raises(ToolError, match="limit must be a whole number from 1 to 50"):
        await call_tool(session, caller, "history", {"entity": "notes", "id": 1, "limit": 51})
    # No history anywhere: no tool.
    register_entities({"notes": NOTE})
    assert await call_tool(session, caller, "history", {"entity": "notes", "id": 1}) is None


async def test_a_record_with_no_logged_changes_says_so(session: AsyncSession, caller: Caller) -> None:
    register_entities({"notes": HISTORIED})
    assert await call_tool(session, caller, "history", {"entity": "notes", "id": 2}) == "No changes to /notes/2 are logged."


# ------------------------------------------------------------------- aliases

# Memos moved from /memos (and, before that, /jottings) to /notebook/memos.
MOVED = replace(MEMO, path="/notebook/memos", aliases=("/memos", "/jottings"))


def _old_addresses(text: str) -> list[str]:
    """Any old address in an answer: /memos or /jottings as a path of its
    own, not the tail of /notebook/memos."""
    return re.findall(r"(?<![a-z0-9-])/(?:memos|jottings)\b", text)


async def test_an_address_under_an_alias_reaches_the_record_and_answers_give_the_path(
    session: AsyncSession, writer: Caller
) -> None:
    register_entities({"memos": MOVED})
    for url in ("/memos/1", "/jottings/1", "https://app.example.com/memos/1/", "/notebook/memos/1", "/api/memos/1"):
        fetched = await call_tool(session, writer, "fetch", {"url": url})
        assert fetched is not None and fetched.startswith("# Plan\nAddress: /notebook/memos/1\n"), (url, fetched)
        assert _old_addresses(fetched) == [], fetched

    answer = await call_tool(session, writer, "update", {"url": "/memos/1", "fields": {"title": "Plan B"}})
    assert answer is not None and answer.startswith("Updated memo /notebook/memos/1. Changed title.")
    assert MEMOS[1].title == "Plan B" and _old_addresses(answer) == []

    edit = {"url": "https://app.example.com/jottings/1", "field": "body", "append": "Seal it."}
    answer = await call_tool(session, writer, "edit_text", edit)
    assert answer is not None and answer.startswith("Updated memo /notebook/memos/1.") and _old_addresses(answer) == []
    assert MEMOS[1].body is not None and MEMOS[1].body.endswith("\nSeal it.")

    # A record that isn't there is named by the path too.
    with pytest.raises(ToolError, match=r"^No memo at /notebook/memos/9\.$"):
        await call_tool(session, writer, "fetch", {"url": "/memos/9"})
    # The tools' descriptions offer the path only.
    assert _old_addresses(json.dumps(tool_definitions())) == []
    assert "/notebook/memos/<id>" in json.dumps(tool_definitions())


async def test_an_alias_is_matched_whole(session: AsyncSession, caller: Caller) -> None:
    register_entities({"memos": MOVED})
    for url in ("/memos", "/memos/one", "/jottings/old/1", "/old/memos/1"):
        with pytest.raises(ToolError, match="isn't a record address.*one of: /notebook/memos/<id>"):
            await call_tool(session, caller, "fetch", {"url": url})


def test_check_entities_refuses_an_alias_that_collides() -> None:
    check_entities({"memos": MOVED, "notes": NOTE})
    with pytest.raises(ValueError, match=r"'memos': alias '/notebook/memos' is its own path"):
        check_entities({"memos": replace(MOVED, aliases=("/notebook/memos",))})
    # Another entity's path, whichever is registered first.
    with pytest.raises(ValueError, match=r"'memos': alias '/notes' is the path of 'notes'"):
        check_entities({"memos": replace(MOVED, aliases=("/notes",)), "notes": NOTE})
    with pytest.raises(ValueError, match=r"'memos': alias '/notes' is the path of 'notes'"):
        check_entities({"notes": NOTE, "memos": replace(MOVED, aliases=("/notes",))})
    # Another entity's alias, or its own twice.
    with pytest.raises(ValueError, match=r"MCP entities 'memos' and 'notes' both list alias '/jottings'"):
        check_entities({"memos": MOVED, "notes": replace(NOTE, aliases=("/jottings",))})
    with pytest.raises(ValueError, match=r"'memos' lists alias '/memos' twice"):
        check_entities({"memos": replace(MOVED, aliases=("/memos", "/memos"))})
    # Held to a path's form, and kept off the API's addresses.
    with pytest.raises(ValueError, match=r"alias 'memos' must be lowercase segments"):
        check_entities({"memos": replace(MOVED, aliases=("memos",))})
    with pytest.raises(ValueError, match=r"alias '/api/memos' is under /api"):
        check_entities({"memos": replace(MOVED, aliases=("/api/memos",))})


# -------------------------------------------------------------- nested paths

# A task's pages: the app shows one at /tasks/<task>/pages/<id>, and links
# it there from the task's notes.


class PageOut(CamelModel):
    id: int
    title: str
    task_id: int | None


class PageUpdate(CamelModel):
    title: str | None = None


PAGES: dict[int, PageOut] = {}
DELETED_PAGES: set[int] = set()


async def _get_page(_session: AsyncSession, _user: User, record_id: int) -> PageOut:
    if record_id not in PAGES or record_id in DELETED_PAGES:
        raise HTTPException(status_code=404)
    return PAGES[record_id]


async def _list_pages(_session: AsyncSession, _user: User, args: ListArgs) -> tuple[list[Any], int]:
    found = [p for i, p in PAGES.items() if i not in DELETED_PAGES and (not args.search or args.search in p.title)]
    return found[args.offset : args.offset + args.limit], len(found)


async def _update_page(_session: AsyncSession, _user: User, record_id: int, payload: PageUpdate) -> PageOut:
    PAGES[record_id] = PAGES[record_id].model_copy(update=payload.model_dump(exclude_unset=True))
    return PAGES[record_id]


async def _delete_page(_session: AsyncSession, _user: User, record_id: int) -> None:
    DELETED_PAGES.add(record_id)


async def _restore_page(_session: AsyncSession, _user: User, record_id: int) -> PageOut:
    if record_id not in DELETED_PAGES:
        raise HTTPException(status_code=404)
    DELETED_PAGES.discard(record_id)
    return PAGES[record_id]


PAGE = McpEntity(
    name="task-pages",
    singular="page",
    out=PageOut,
    title="title",
    get=_get_page,
    list=_list_pages,
    update_schema=PageUpdate,
    update=_update_page,
    delete=_delete_page,
    restore=_restore_page,
    path="/tasks/pages",
    nested_paths=("/tasks/{taskId}/pages",),
)
PARENT = replace(NOTE, name="tasks", singular="task")
SHOWN_NESTED = replace(PAGE, address_nested=True)


@pytest.fixture(autouse=True)
def pages() -> Iterator[None]:
    PAGES.clear()
    DELETED_PAGES.clear()
    PAGES[5] = PageOut(id=5, title="Core concepts", task_id=80)
    PAGES[6] = PageOut(id=6, title="Loose page", task_id=None)
    yield


async def test_a_nested_address_opens_the_record_by_its_own_id(session: AsyncSession, caller: Caller) -> None:
    register_entities({"tasks": PARENT, "task-pages": PAGE})
    for url in (
        "/tasks/80/pages/5",
        "https://app.example.com/tasks/80/pages/5",
        "https://app.example.com/tasks/80/pages/5?tab=notes",
        "https://app.example.com/tasks/80/pages/5/",
        "/tasks/80/pages/5/?tab=notes#core",
        # Its own path and the API's still work.
        "/tasks/pages/5",
        "/api/task-pages/5",
    ):
        fetched = await call_tool(session, caller, "fetch", {"url": url})
        # An entity that doesn't set address_nested answers under its path.
        assert fetched is not None and fetched.startswith("# Core concepts\nAddress: /tasks/pages/5\n"), (url, fetched)
    # The other entities' addresses are as they were.
    fetched = await call_tool(session, caller, "fetch", {"url": "/tasks/2"})
    assert fetched is not None and fetched.startswith("# Garden plan\nAddress: /tasks/2\n")
    # The tools and the instructions offer the nested form.
    assert "/tasks/<taskId>/pages/<id>" in json.dumps(tool_definitions())
    assert "(/tasks/<taskId>/pages/<id>)" in mcp.server_instructions()
    # But restore's: it takes the path's address only.
    restore = next(t for t in tool_definitions() if t["name"] == "restore")
    assert restore["inputSchema"]["properties"]["url"]["description"] == (
        "The deleted record's address (/tasks/<id>, /tasks/pages/<id>)."
    )


async def test_a_nested_address_under_the_wrong_parent_is_no_record(session: AsyncSession, writer: Caller) -> None:
    register_entities({"tasks": PARENT, "task-pages": PAGE})
    for tool, args in (
        ("fetch", {"url": "https://app.example.com/tasks/81/pages/5?tab=notes"}),
        ("update", {"url": "/tasks/81/pages/5", "fields": {"title": "Moved"}}),
        ("delete", {"url": "/tasks/81/pages/5"}),
    ):
        with pytest.raises(ToolError, match=r"^No page at /tasks/81/pages/5: page 5 isn't under task 81\.$"):
            await call_tool(session, writer, tool, args)
    # Nothing was written, and nothing of the record was shown.
    assert PAGES[5].title == "Core concepts" and not DELETED_PAGES
    # A page with no task is under none.
    with pytest.raises(ToolError, match=r"^No page at /tasks/80/pages/6: page 6 isn't under task 80\.$"):
        await call_tool(session, writer, "fetch", {"url": "/tasks/80/pages/6"})
    # No record at all is named by the address given.
    with pytest.raises(ToolError, match=r"^No page at /tasks/80/pages/9\.$"):
        await call_tool(session, writer, "fetch", {"url": "/tasks/80/pages/9"})


async def test_a_nested_address_with_a_segment_that_isnt_a_number_is_refused(
    session: AsyncSession, caller: Caller
) -> None:
    register_entities({"tasks": PARENT, "task-pages": PAGE})
    for url in ("/tasks/abc/pages/5", "/tasks/80/pages/five", "/tasks/80/pages", "/tasks/80/notes/5", "/tasks/1/2/pages/5"):
        with pytest.raises(ToolError, match=r"isn't a record address.*/tasks/<taskId>/pages/<id>"):
            await call_tool(session, caller, "fetch", {"url": url})


async def test_address_nested_gives_the_nested_address_in_answers(session: AsyncSession, writer: Caller) -> None:
    register_entities({"tasks": PARENT, "task-pages": SHOWN_NESTED})
    fetched = await call_tool(session, writer, "fetch", {"url": "/tasks/pages/5"})
    assert fetched is not None and fetched.startswith("# Core concepts\nAddress: /tasks/80/pages/5\n")
    listed = await call_tool(session, writer, "list", {"entity": "task-pages"})
    assert listed is not None
    assert "- Core concepts — /tasks/80/pages/5" in listed
    # A page with no task is given under the path.
    assert "- Loose page — /tasks/pages/6" in listed
    found = await call_tool(session, writer, "search", {"query": "Core"})
    assert found is not None and "/tasks/80/pages/5" in found
    updated = await call_tool(session, writer, "update", {"url": "/tasks/80/pages/5", "fields": {"title": "Core"}})
    assert updated is not None and updated.startswith("Updated page /tasks/80/pages/5. Changed title.")
    # A deleted page's task can't be read, so restore takes its own address.
    deleted = await call_tool(session, writer, "delete", {"url": "/tasks/80/pages/5"})
    assert deleted is not None and deleted.startswith(
        "Deleted page /tasks/80/pages/5 (Core). It isn't gone: restore with the restore tool and /tasks/pages/5,"
    )
    with pytest.raises(ToolError, match=r"^Nothing was restored: .* by its own address, /tasks/pages/5, not /tasks/80/pages/5\.$"):
        await call_tool(session, writer, "restore", {"url": "/tasks/80/pages/5"})
    assert DELETED_PAGES == {5}
    restored = await call_tool(session, writer, "restore", {"url": "/tasks/pages/5"})
    assert restored is not None and restored.startswith("Restored page /tasks/80/pages/5.")


def test_check_entities_refuses_a_nested_path_that_collides() -> None:
    check_entities({"tasks": PARENT, "task-pages": PAGE, "memos": MOVED})
    # Another entity's path or alias that the form can reach. (An API path
    # can't be: a nested path is never under /api.)
    with pytest.raises(ValueError, match=r"nested path '/tasks/\{taskId\}/pages' and the path of 'notes', '/tasks/80/pages'"):
        check_entities({"task-pages": PAGE, "notes": replace(NOTE, path="/tasks/80/pages")})
    with pytest.raises(ValueError, match=r"and an alias of 'memos', '/tasks/1/pages'"):
        check_entities({"memos": replace(MOVED, aliases=("/tasks/1/pages",)), "task-pages": PAGE})
    # Another entity's nested path, whichever is registered first, or its own twice.
    other = replace(PAGE, name="task-files", path="/tasks/files")
    with pytest.raises(ValueError, match=r"'task-files': nested path .* and the nested path '/tasks/\{taskId\}/pages' of 'task-pages'"):
        check_entities({"task-pages": PAGE, "task-files": other})
    with pytest.raises(ValueError, match=r"'task-pages': nested path .* and the nested path '/tasks/\{taskId\}/pages' of 'task-files'"):
        check_entities({"task-files": other, "task-pages": PAGE})
    with pytest.raises(ValueError, match=r"nested path '/tasks/\{taskId\}/pages' is listed twice"):
        check_entities({"task-pages": replace(PAGE, nested_paths=PAGE.nested_paths * 2)})
    # Different lengths, or a literal where the other takes an id that isn't a number, are told apart.
    check_entities({"task-pages": PAGE, "task-files": replace(other, nested_paths=("/tasks/{taskId}/files",))})
    check_entities({"task-pages": PAGE, "notes": replace(NOTE, path="/tasks/all/pages")})


def test_check_entities_refuses_a_nested_path_it_cant_read() -> None:
    for pattern, message in (
        ("/tasks/{taskId}/pages/", r"must be lowercase segments and \{field\}s"),
        ("tasks/{taskId}/pages", r"must be lowercase segments and \{field\}s"),
        ("/{taskId}/pages", r"must start with a lowercase segment"),
        ("/api/{taskId}/pages", r"is under /api"),
        ("/tasks/all/pages", r"names no \{field\}; an old page path is one of aliases"),
        ("/tasks/{task}/pages", r"\{task\} must be a field of its out schema"),
        ("/tasks/{title}/pages", r"\{title\} must be a field of its out schema"),
        ("/tasks/{id}/pages", r"\{id\} must be a field of its out schema"),
        ("/tasks/{taskId}/pages/{taskId}/x", r"names a \{field\} twice"),
    ):
        with pytest.raises(ValueError, match=message):
            check_entities({"task-pages": replace(PAGE, nested_paths=(pattern,))})
    with pytest.raises(ValueError, match=r"address_nested needs a nested path"):
        check_entities({"task-pages": replace(PAGE, nested_paths=(), address_nested=True)})


async def test_aliases_still_reach_their_records_beside_a_nested_path(session: AsyncSession, writer: Caller) -> None:
    register_entities({"memos": MOVED, "tasks": PARENT, "task-pages": SHOWN_NESTED})
    for url in ("/memos/1", "https://app.example.com/jottings/1/?x=1", "/notebook/memos/1"):
        fetched = await call_tool(session, writer, "fetch", {"url": url})
        assert fetched is not None and fetched.startswith("# Plan\nAddress: /notebook/memos/1\n"), (url, fetched)
    assert _old_addresses(json.dumps(tool_definitions())) == []
