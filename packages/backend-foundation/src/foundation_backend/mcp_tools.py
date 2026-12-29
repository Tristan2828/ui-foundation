"""The MCP tools, generated from `ENTITIES` (app/mcp_entities.py).

fetch(url), search(query, group), list(entity, filters), create(entity, fields),
update(url, fields), edit_text(url, field, old/new or append) for the long
texts an entity names in `text_edits`, and, for entities that delete
softly only, delete(url) and restore(url). Never a delete that can't be undone.
history(entity, id) reads a record's changes back from `audit_log`, for the
entities that set `history` (the app's check of who may read them).
A url may be a record's address under its parent (`nested_paths`): the
record is read by its own id, and refused unless it is under that parent.
Every answer is text a chat can read;
a refusal (an unknown record, a field the API would reject) is raised as
`ToolError` and goes back as a tool result marked as an error, with the
field errors in words, so the chat can fix its call and try again.

An entity may keep its records in another app, and raises `ToolError` when
that app can't be reached. That costs `search` the one entity, which the
answer names, and costs a record that points at one of its records only
the title. Any other exception still fails the tool.

Writes go through the entity's own router function, so validation, the
per-user scoping and the 404 for another user's record are the API's. Each
write is then logged in `audit_log` (foundation_backend.audit): who, when,
which chat, and the changed fields before and after (the whole record, for a
delete or restore). The entity's function runs inside `audit.chat_write`, so
the row it logs for the same record is dropped (this one is the whole
change) and any other row it logs carries the chat's id.
The row is written before the record is rendered into the answer: a render
that raises after the write is reported and answered as saved, with a note
to fetch the record, so the chat never writes it again.
A field the entity marks `script_only` (set by an importer, never a chat) is
read like any other, but refused by create and update and left out of their
descriptions.

An app's answer note (`register_answer_note`) is appended to every
answer, given the entities the answer showed (`_shown`).
"""

import copy
import inspect
import json
import re
from contextvars import ContextVar
from dataclasses import dataclass, field
from datetime import timezone
from typing import Any
from urllib.parse import urlparse

from fastapi import HTTPException
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, ValidationError
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import audit
from foundation_backend.error_reporting import ErrorContext, report_error
from foundation_backend.mcp import ANSWER_NOTES, ENTITIES, ListArgs, McpEntity, nested_form, nested_parts
from foundation_backend.models import User
from foundation_backend.schemas import CamelModel
from foundation_backend.versions import VersionConflict

DEFAULT_LIMIT = 20
MAX_LIMIT = 100
HISTORY_LIMIT = 50
SEARCH_PER_ENTITY = 5
_RECORD_ID = re.compile(r"^\d+$")


class ToolError(Exception):
    """A refusal the chat should read and act on, not a server fault."""


@dataclass(frozen=True)
class Caller:
    user: User
    client_id: str
    # Saved while `user` is loaded: a commit expires it (the router's, and
    # each write's audit row), and reading an expired attribute under
    # asyncio is MissingGreenlet. docs/foundation/add-an-entity.md, "After
    # a commit, in the backend".
    user_id: int = field(init=False)

    def __post_init__(self) -> None:
        assert self.user.id is not None
        object.__setattr__(self, "user_id", self.user.id)


# ---------------------------------------------------------------- helpers

# The entities whose records the answer being made shows, for the answer
# note: set by call_tool, added to by each tool as it shows records.
_SHOWN: ContextVar[list[McpEntity] | None] = ContextVar("mcp_shown", default=None)


def _shown(entity: McpEntity) -> None:
    shown = _SHOWN.get()
    if shown is not None and entity not in shown:
        shown.append(entity)



def _entity(name: Any) -> McpEntity:
    if isinstance(name, str) and name in ENTITIES:
        return ENTITIES[name]
    raise ToolError(f"Unknown entity {name!r}. Entities: {', '.join(ENTITIES)}.")


def _nested_address(entity: McpEntity, record_id: int, data: dict[str, Any]) -> str | None:
    """The record's address under the first of its nested paths, filled
    from its fields, or None when one of them holds no id."""
    parts = []
    for text, name in nested_parts(entity.nested_paths[0]):
        value = text if name is None else data.get(name)
        if name is not None and (isinstance(value, bool) or not isinstance(value, int)):
            return None
        parts.append(str(value))
    return "/" + "/".join(parts) + f"/{record_id}"


def _address(entity: McpEntity, record_id: int, data: dict[str, Any] | None = None) -> str:
    """The record's page in the app: what a chat links to. Under the
    entity's first nested path when it sets `address_nested` and the record
    (`data`) is at hand, else under `path`."""
    if entity.address_nested and data is not None:
        nested = _nested_address(entity, record_id, data)
        if nested is not None:
            return nested
    return f"{entity.page_path}/{record_id}"


def _address_forms(*, nested: bool = True) -> str:
    """The address forms a tool's description offers: each entity's path,
    then its nested paths unless `nested` is False (restore's)."""
    forms = []
    for entity in ENTITIES.values():
        forms.append(f"{entity.page_path}/<id>")
        if nested:
            forms.extend(f"{nested_form(pattern)}/<id>" for pattern in entity.nested_paths)
    return ", ".join(forms)


@dataclass(frozen=True)
class _Target:
    """A record as an address names it: the entity, the record's own id, and
    for a nested address the parent ids it gives, by field, with the
    address itself (without host, query or trailing /)."""

    entity: McpEntity
    record_id: int
    parents: tuple[tuple[str, int], ...] = ()
    nested: str = ""


def _match_nested(prefix: str) -> tuple[McpEntity, tuple[tuple[str, int], ...]] | None:
    """The entity whose nested path `prefix` is in, with the ids its
    {field}s are given. check_entities keeps nested paths from overlapping
    anything else, so at most one matches."""
    segments = prefix.split("/")[1:]
    for entity in ENTITIES.values():
        for pattern in entity.nested_paths:
            parts = nested_parts(pattern)
            if len(parts) != len(segments):
                continue
            parents: list[tuple[str, int]] = []
            for (text, name), segment in zip(parts, segments, strict=True):
                if name is None:
                    if segment != text:
                        break
                elif _RECORD_ID.match(segment):
                    parents.append((name, int(segment)))
                else:
                    break
            else:
                return entity, tuple(parents)
    return None


def _parse_address(value: Any) -> _Target:
    """A record from its page's address (`/media/channels/3`, or the full
    link with the app's host) or the API's (`/api/media/channels/3`), or
    under one of the entity's `aliases`, the page paths it had before, or
    one of its `nested_paths` (`/tasks/80/pages/5`). Paths are matched
    whole: check_entities makes every page path, alias and API path
    distinct, keeps pages and aliases apart from the API's (never under
    /api), and keeps a nested path from reaching any of their addresses.
    An answer names the record by `_address`, never an alias. A nested
    address's parents are checked when the record is read (`_record`)."""
    path = urlparse(value).path.rstrip("/") if isinstance(value, str) else ""
    prefix, _, record_id = path.rpartition("/")
    entity: McpEntity | None = None
    if _RECORD_ID.match(record_id):
        # The API's own form too, so a copied request URL still works.
        entity = next(
            (e for e in ENTITIES.values() if prefix in (e.page_path, e.api_base) or prefix in e.aliases), None
        )
        if entity is None and (nested := _match_nested(prefix)) is not None:
            return _Target(nested[0], int(record_id), nested[1], f"{prefix}/{int(record_id)}")
    if entity is None:
        raise ToolError(
            f"{value!r} isn't a record address. Use a record's address in the app, one of: "
            f"{_address_forms()}."
        )
    return _Target(entity, int(record_id))


def _label(key: str) -> str:
    words = re.sub(r"(?<!^)(?=[A-Z])", " ", re.sub(r"Ids?$", "", key) or key).lower()
    return words[:1].upper() + words[1:]


def _error_lines(errors: list[Any]) -> list[str]:
    lines = []
    for error in errors:
        where = ".".join(str(part) for part in error["loc"] if part != "body")
        lines.append(f"{where}: {error['msg']}" if where else str(error["msg"]))
    return lines


def _as_dict(value: Any, what: str) -> dict[str, Any]:
    if value is None:
        return {}
    if not isinstance(value, dict):
        raise ToolError(f"{what} must be an object.")
    return value


def _int(value: Any, what: str, default: int, low: int, high: int) -> int:
    if value is None:
        return default
    if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
        raise ToolError(f"{what} must be a whole number from {low} to {high}.")
    return value


def _has_version(entity: McpEntity) -> bool:
    # An update that takes the version it was built on (foundation_backend.versions).
    return entity.update_schema is not None and "base_updated_at" in entity.update_schema.model_fields


def _dump(entity: McpEntity, record: Any) -> dict[str, Any]:
    return audit.snapshot(entity.out, record)


async def _record(session: AsyncSession, user: User, target: _Target) -> Any:
    """The record the address names, or a refusal: none there, or for a
    nested address, a record whose fields don't hold the parent ids the
    address gives (it is under another one, so the address isn't its)."""
    entity, record_id = target.entity, target.record_id
    try:
        record = await entity.get(session, user, record_id)
    except HTTPException as exc:
        if exc.status_code != 404:
            raise
        record = None
    if record is None:
        raise ToolError(f"No {entity.singular} at {target.nested or _address(entity, record_id)}.")
    if target.parents:
        data = _dump(entity, record)
        for name, parent_id in target.parents:
            held = data.get(name)
            if isinstance(held, bool) or held != parent_id:
                raise ToolError(
                    f"No {entity.singular} at {target.nested}: {entity.singular} {record_id} isn't under "
                    f"{_label(name).lower()} {parent_id}."
                )
    return record


# A table's column widths: the rich-text editor keeps them as one
# comment line straight after the table (`<!-- table widths: Item=140 -->`,
# the package's src/lib/markdown-table-widths.ts), which every renderer
# hides. A read answer hides it too, with the blank lines before it; the
# stored text keeps it (`_dump`), so edit_text and update save it back.
# A comment anywhere else isn't this one, and shows as written.
_TABLE_WIDTHS = re.compile(r"(^|\n)([ \t]*\|[^\n]*)(?:\n[ \t]*)*\n[ \t]*<!--\s*table widths:[^\n]*?-->[ \t]*(?=\n|$)")


def _hide_table_widths(text: str) -> str:
    """The text as a read answer shows it: without its tables' widths comments."""
    return _TABLE_WIDTHS.sub(r"\1\2", text) if "table widths" in text else text


def _format_value(value: Any) -> str:
    if value is None:
        return "(not set)"
    if isinstance(value, str):
        return _hide_table_widths(value)
    if isinstance(value, bool):
        return "yes" if value else "no"
    if isinstance(value, list):
        if not value:
            return "(none)"
        if all(isinstance(item, dict) for item in value):
            return "\n" + "\n".join(f"  - {json.dumps(item, ensure_ascii=False)}" for item in value)
        return ", ".join(str(item) for item in value)
    return str(value)


async def _related_titles(
    session: AsyncSession, user: User, related: McpEntity, ids: list[int]
) -> dict[int, str]:
    """What `fetch` prints beside each related id: the record's title,
    "(missing)", or "(couldn't be read)" when the entity raised ToolError
    (the app its records live in can't be reached). One call for all of them
    when the entity has `titles`."""
    unread = "(couldn't be read)"
    wanted = list(dict.fromkeys(ids))
    if related.titles is not None:
        if not wanted:
            return {}
        try:
            found_titles = await related.titles(session, user, wanted)
        except ToolError:
            return dict.fromkeys(wanted, unread)
        return {related_id: found_titles.get(related_id, "(missing)") for related_id in wanted}
    titles: dict[int, str] = {}
    for related_id in wanted:
        try:
            found = await related.get(session, user, related_id)
        except HTTPException:
            found = None
        except ToolError:
            titles[related_id] = unread
            continue
        # By wire name, as everywhere: `title` may be camelCase.
        titles[related_id] = str(_dump(related, found)[related.title]) if found is not None else "(missing)"
    return titles


async def _render(session: AsyncSession, user: User, entity: McpEntity, data: dict[str, Any]) -> str:
    lines = [f"# {data[entity.title]}", f"Address: {_address(entity, data['id'], data)}"]
    for key, value in data.items():
        if key == "id":
            continue
        if key in entity.relations and value is not None:
            related = _entity(entity.relations[key])
            ids = value if isinstance(value, list) else [value]
            titles = await _related_titles(session, user, related, ids)
            names = [f"{titles[related_id]} ({_address(related, related_id)})" for related_id in ids]
            text = ", ".join(names) if names else "(none)"
        else:
            text = _format_value(value)
        lines.append(f"{_label(key)}:{text}" if text.startswith("\n") else f"{_label(key)}: {text}")
    return "\n".join(lines)


def _validate(schema: type[CamelModel], fields: dict[str, Any], script_only: tuple[str, ...]) -> CamelModel:
    known = {info.alias or name for name, info in schema.model_fields.items()}
    known |= set(schema.model_fields)
    # A script-only field (McpEntity.script_only) by either of its names, to
    # its wire name. Refused before the entity's function runs.
    scripted: dict[str, str] = {}
    for name, info in schema.model_fields.items():
        wire = info.alias or name
        if wire in script_only:
            scripted[name] = scripted[wire] = wire
    problems = [
        f"{scripted[key]}: set by a script, not through MCP" if key in scripted else f"{key}: not a field of this entity"
        for key in fields
        if key in scripted or key not in known
    ]
    model: CamelModel | None = None
    try:
        model = schema.model_validate(fields)
    except ValidationError as exc:
        problems += _error_lines(list(exc.errors()))
    if problems or model is None:
        raise ToolError("Nothing was saved.\n" + "\n".join(f"- {line}" for line in problems))
    return model


async def _audit(
    session: AsyncSession,
    caller: Caller,
    action: str,
    entity: McpEntity,
    record_id: int,
    before: dict[str, Any] | None,
    after: dict[str, Any],
) -> None:
    session.add(
        audit._row(
            user_id=caller.user_id,
            client_id=caller.client_id,
            action=action,
            entity=entity.name,
            record_id=record_id,
            before=before,
            after=after,
        )
    )
    await session.commit()
    # The commit expired the user the reads scope by; a later call in the
    # same JSON-RPC batch reads it.
    await session.refresh(caller.user)


async def _render_saved(
    session: AsyncSession, caller: Caller, entity: McpEntity, data: dict[str, Any], tool: str
) -> str:
    """A record just written (and logged), as text. A render that raises
    can't undo the write, so it isn't the call's failure: answered as a
    failure, the chat would write again and make a duplicate. It's reported,
    and the answer says the write stands and how to read the record."""
    try:
        return await _render(session, caller.user, entity, data)
    except Exception as exc:
        report_error(
            exc,
            ErrorContext(
                source="server",
                route="/mcp",
                method="POST",
                status=500,
                user_id=caller.user_id,
                tags={"mcp_tool": tool, "mcp_render": "failed"},
            ),
        )
        # A failed read can leave the transaction unusable for a later call
        # in the same batch; the write is already committed.
        await session.rollback()
        await session.refresh(caller.user)
        return (
            f"The {entity.singular} was saved, but it couldn't be shown here. "
            f"Don't save it again: fetch {_address(entity, data['id'], data)} to read it."
        )


# ---------------------------------------------------------------- the tools


async def tool_fetch(session: AsyncSession, caller: Caller, args: dict[str, Any]) -> str:
    target = _parse_address(args.get("url"))
    entity, record_id = target.entity, target.record_id
    record = await _record(session, caller.user, target)
    _shown(entity)
    return await _render(session, caller.user, entity, _dump(entity, record))


def _list_line(entity: McpEntity, data: dict[str, Any]) -> str:
    extra = ", ".join(f"{_label(key).lower()}: {_format_value(data[key])}" for key in entity.summary)
    suffix = f" ({extra})" if extra else ""
    return f"- {data[entity.title]} — {_address(entity, data['id'], data)}{suffix}"


def _matches_only_hidden(data: dict[str, Any], query: str) -> bool:
    """Whether the record's text holds `query` only inside a widths comment."""
    needle = query.lower()
    texts = [value for value in data.values() if isinstance(value, str)]
    if not any(needle in text.lower() for text in texts):
        return False  # The match is somewhere the answer doesn't show: keep it.
    return not any(needle in _hide_table_widths(text).lower() for text in texts)


def _groups() -> list[str]:
    """The groups the registered entities name, in their order."""
    return list(dict.fromkeys(e.group for e in ENTITIES.values() if e.group))


async def tool_search(session: AsyncSession, caller: Caller, args: dict[str, Any]) -> str:
    query = args.get("query")
    if not isinstance(query, str) or not query.strip():
        raise ToolError("query must be some text to look for.")
    group = args.get("group")
    if group is not None:
        groups = _groups()
        if group not in groups:
            allowed = ", ".join(groups) or "none (no entity has a group)"
            raise ToolError(f"group must be one of: {allowed}.")
    sections = []
    unreached: list[str] = []
    answered = False
    for entity in ENTITIES.values():
        if not entity.searchable or (group is not None and entity.group != group):
            continue
        try:
            items, total = await entity.list(
                session, caller.user, ListArgs(offset=0, limit=SEARCH_PER_ENTITY, sort=None, search=query.strip(), filters={})
            )
        except ToolError as exc:
            # The app its records live in can't be reached: named below, so
            # the chat never takes it for an entity where nothing matches.
            unreached.append(f"- {entity.name}: {exc}")
            continue
        answered = True
        dumped = [_dump(entity, item) for item in items]
        # A record whose only match is inside a table's widths comment
        # isn't one: none of its text holds the query once that's hidden.
        kept = [data for data in dumped if not _matches_only_hidden(data, query.strip())]
        total -= len(dumped) - len(kept)
        if kept:
            _shown(entity)
            more = f" (showing {len(kept)} of {total}; use list to see more)" if total > len(kept) else ""
            lines = [_list_line(entity, data) for data in kept]
            sections.append(f"{entity.name}{more}:\n" + "\n".join(lines))
    if unreached and not answered:
        raise ToolError("Nothing could be searched.\n" + "\n".join(unreached))
    if not sections:
        where = f" in {group}" if group is not None else ""
        sections.append(f"Nothing{where} matches {query.strip()!r}.")
    if unreached:
        sections.append("Couldn't be searched, so this answer leaves them out:\n" + "\n".join(unreached))
    return "\n\n".join(sections)


async def tool_list(session: AsyncSession, caller: Caller, args: dict[str, Any]) -> str:
    entity = _entity(args.get("entity"))
    offset = _int(args.get("offset"), "offset", 0, 0, 1_000_000)
    limit = _int(args.get("limit"), "limit", DEFAULT_LIMIT, 1, MAX_LIMIT)
    search = args.get("search")
    if search is not None and not isinstance(search, str):
        raise ToolError("search must be text.")
    sort = args.get("sort")
    if sort is not None:
        choices = [f"{name}:{direction}" for name in entity.sorts for direction in ("asc", "desc")]
        if sort not in choices:
            allowed = ", ".join(choices) or "none (this entity has no sort)"
            raise ToolError(f"sort must be one of: {allowed}.")
    raw = _as_dict(args.get("filters"), "filters")
    filters: dict[str, Any] = {}
    if raw and entity.filters is None:
        raise ToolError(f"{entity.name} has no filters.")
    # Validated even when none are given: a required filter left out is
    # the chat's mistake, said as one, not an error in the entity's list.
    if entity.filters is not None:
        try:
            parsed = entity.filters.model_validate(raw)
        except ValidationError as exc:
            raise ToolError("Filters not understood.\n" + "\n".join(f"- {line}" for line in _error_lines(list(exc.errors())))) from exc
        filters = parsed.model_dump(by_alias=True, exclude_unset=True)
    items, total = await entity.list(
        session, caller.user, ListArgs(offset=offset, limit=limit, sort=sort, search=search or None, filters=filters)
    )
    if not items:
        return f"No {entity.name} match." if total == 0 else f"No {entity.name} at offset {offset}; there are {total}."
    _shown(entity)
    head = f"{entity.name} {offset + 1}–{offset + len(items)} of {total}:"
    return "\n".join([head, *(_list_line(entity, _dump(entity, item)) for item in items)])


async def _refused(session: AsyncSession, caller: Caller, exc: RequestValidationError) -> ToolError:
    """The router refused part way through, after changing some of the record
    in the session. Over the API the request ends there; here a later write in
    the same request (a JSON-RPC batch) would commit those changes, with no
    audit row. So they are rolled back, and the user the reads scope by is
    loaded again (the rollback expired it)."""
    await session.rollback()
    await session.refresh(caller.user)
    return ToolError("Nothing was saved.\n" + "\n".join(f"- {line}" for line in _error_lines(list(exc.errors()))))


async def tool_create(session: AsyncSession, caller: Caller, args: dict[str, Any]) -> str:
    entity = _entity(args.get("entity"))
    if entity.create is None or entity.create_schema is None:
        raise ToolError(f"{entity.name} can't be created through MCP.")
    payload = _validate(entity.create_schema, _as_dict(args.get("fields"), "fields"), entity.script_only)
    try:
        with audit.chat_write(caller.client_id, entity.name, None, "create"):
            created = await entity.create(session, caller.user, payload)
    except RequestValidationError as exc:
        raise await _refused(session, caller, exc) from exc
    # The router committed, which expired the user the later reads scope by.
    await session.refresh(caller.user)
    data = _dump(entity, created)
    await _audit(session, caller, "create", entity, data["id"], None, data)
    _shown(entity)
    text = await _render_saved(session, caller, entity, data, "create")
    return f"Created {entity.singular} {_address(entity, data['id'], data)}.\n\n{text}"


async def tool_update(session: AsyncSession, caller: Caller, args: dict[str, Any]) -> str:
    target = _parse_address(args.get("url"))
    entity, record_id = target.entity, target.record_id
    if entity.update is None or entity.update_schema is None:
        raise ToolError(f"{entity.name} can't be changed through MCP.")
    fields = _as_dict(args.get("fields"), "fields")
    if not fields:
        raise ToolError("fields is empty; name at least one field to change.")
    record = await _record(session, caller.user, target)
    return await _save_update(
        session,
        caller,
        entity,
        record_id,
        _dump(entity, record),
        fields,
        again="make the change on what it says now, sending its updatedAt as baseUpdatedAt.",
    )


async def _save_update(
    session: AsyncSession,
    caller: Caller,
    entity: McpEntity,
    record_id: int,
    before_all: dict[str, Any],
    fields: dict[str, Any],
    *,
    again: str,
) -> str:
    """update's save, from the record as read (`before_all`): validated as
    the API's PATCH, saved by the entity's function, audited. `again` is what
    to do once it's fetched again, when another save got there first."""
    assert entity.update is not None and entity.update_schema is not None
    payload = _validate(entity.update_schema, fields, entity.script_only)
    try:
        with audit.chat_write(caller.client_id, entity.name, record_id, "update"):
            updated = await entity.update(session, caller.user, record_id, payload)
    except RequestValidationError as exc:
        raise await _refused(session, caller, exc) from exc
    except VersionConflict as exc:
        # The baseUpdatedAt sent isn't the record's any more: someone (a
        # person in the app, another chat) saved since it was read.
        raise ToolError(
            f"{exc.detail} Fetch {_address(entity, record_id, before_all)} again and {again}"
        ) from exc
    await session.refresh(caller.user)
    after_all = _dump(entity, updated)
    # A record's version (updatedAt) moves with every write: bookkeeping,
    # not a change the chat made.
    changed = [key for key in after_all if key != "updatedAt" and after_all[key] != before_all.get(key)]
    await _audit(
        session,
        caller,
        "update",
        entity,
        record_id,
        {key: before_all.get(key) for key in changed},
        {key: after_all[key] for key in changed},
    )
    _shown(entity)
    text = await _render_saved(session, caller, entity, after_all, "update")
    summary = f"Changed {', '.join(changed)}." if changed else "Nothing changed; the record already had these values."
    return f"Updated {entity.singular} {_address(entity, record_id, after_all)}. {summary}\n\n{text}"


async def tool_edit_text(session: AsyncSession, caller: Caller, args: dict[str, Any]) -> str:
    """One long text changed in part: `old` replaced by `new` (old found
    exactly once), or `append` added on a new line after the text."""
    target = _parse_address(args.get("url"))
    entity, record_id = target.entity, target.record_id
    name = args.get("field")
    if not entity.text_edits or entity.update is None:
        raise ToolError(f"{entity.name} has no text edit_text can change.")
    if not isinstance(name, str) or name not in entity.text_edits:
        raise ToolError(f"field must be one of: {', '.join(entity.text_edits)}.")
    old, new, append = args.get("old"), args.get("new"), args.get("append")
    replacing = old is not None or new is not None
    if replacing == (append is not None):
        raise ToolError("Give either old and new (to replace a passage) or append (to add to the end), not both.")
    record = await _record(session, caller.user, target)
    before_all = _dump(entity, record)
    current = before_all.get(name) or ""
    if not isinstance(current, str):
        raise ToolError(f"{name} isn't text.")
    if replacing:
        if not isinstance(old, str) or not old:
            raise ToolError("old must be the exact text to replace, as fetch shows it.")
        if not isinstance(new, str):
            raise ToolError("new must be text (empty to remove the passage).")
        found = current.count(old)
        if found == 0:
            raise ToolError(
                f"Nothing was saved: old wasn't found in {name}. It must match the current text exactly, "
                "spaces and line breaks included; fetch the record to see it. The text is as fetch shows it, "
                "apart from a table's column widths, which fetch hides and edit_text keeps: give old from "
                "within one paragraph or one table."
            )
        if found > 1:
            raise ToolError(
                f"Nothing was saved: old is in {name} {found} times. Give more of the text around it, "
                "so it matches once."
            )
        text = current.replace(old, new, 1)
    else:
        if not isinstance(append, str) or not append:
            raise ToolError("append must be the text to add.")
        text = append if not current else current + ("" if current.endswith("\n") else "\n") + append
    fields: dict[str, Any] = {name: text}
    # The whole new text is made from the one just read, so the save is built
    # on that version: one that landed in between is a refusal, not lost.
    if _has_version(entity) and before_all.get("updatedAt") is not None:
        fields["baseUpdatedAt"] = before_all["updatedAt"]
    return await _save_update(
        session, caller, entity, record_id, before_all, fields, again="make the edit on what it says now."
    )


async def tool_delete(session: AsyncSession, caller: Caller, args: dict[str, Any]) -> str:
    target = _parse_address(args.get("url"))
    entity, record_id = target.entity, target.record_id
    if entity.delete is None or entity.restore is None:
        raise ToolError(f"{entity.name} can't be deleted through MCP.")
    record = await _record(session, caller.user, target)
    whole = _dump(entity, record)
    _shown(entity)
    with audit.chat_write(caller.client_id, entity.name, record_id, "delete"):
        await entity.delete(session, caller.user, record_id)
    await session.refresh(caller.user)
    await _audit(session, caller, "delete", entity, record_id, whole, whole)
    shown, own = _address(entity, record_id, whole), _address(entity, record_id)
    # A deleted record's parent can't be read to check a nested address, so
    # restore takes the one under `path`.
    again = "this address" if shown == own else own
    return (
        f"Deleted {entity.singular} {shown} ({whole[entity.title]}). "
        f"It isn't gone: restore with the restore tool and {again}, "
        f"or find it with list (filters: {{\"deleted\": true}})."
    )


async def tool_restore(session: AsyncSession, caller: Caller, args: dict[str, Any]) -> str:
    target = _parse_address(args.get("url"))
    entity, record_id = target.entity, target.record_id
    if entity.restore is None:
        raise ToolError(f"{entity.name} can't be restored: it isn't deleted through MCP.")
    if target.parents:
        # get doesn't read a deleted record, so the parent the address gives
        # can't be checked before the restore writes.
        raise ToolError(
            f"Nothing was restored: restore a deleted {entity.singular} by its own address, "
            f"{_address(entity, record_id)}, not {target.nested}."
        )
    try:
        with audit.chat_write(caller.client_id, entity.name, record_id, "restore"):
            restored = await entity.restore(session, caller.user, record_id)
    except HTTPException as exc:
        if exc.status_code != 404:
            raise
        raise ToolError(f"No deleted {entity.singular} at {_address(entity, record_id)}.") from exc
    await session.refresh(caller.user)
    data = _dump(entity, restored)
    await _audit(session, caller, "restore", entity, record_id, data, data)
    _shown(entity)
    text = await _render_saved(session, caller, entity, data, "restore")
    return f"Restored {entity.singular} {_address(entity, record_id, data)}.\n\n{text}"


def _history_entity(name: Any) -> McpEntity:
    if isinstance(name, str) and name in ENTITIES and ENTITIES[name].history is not None:
        return ENTITIES[name]
    with_history = ", ".join(e.name for e in ENTITIES.values() if e.history is not None)
    raise ToolError(f"entity must be one with a history: {with_history}.")


def _json(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False)


def _change_line(entity: McpEntity, change: audit.Change) -> str:
    """One change as a line: when (UTC), who, which chat or key, what."""
    at = change.at if change.at.tzinfo is not None else change.at.replace(tzinfo=timezone.utc)
    who = change.user_name or "someone"
    if change.client_id is not None:
        who += f" via {change.chat_name or 'an AI chat'}"
    if change.read_key is not None:
        who += f" with the key {change.read_key!r}"
    head = f"- {at.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')} {who}"
    if change.action == "update":
        before = change.before or {}
        keys = list(dict.fromkeys([*before, *change.after]))
        parts = [f"{key}: {_json(before.get(key))} → {_json(change.after.get(key))}" for key in keys]
        return f"{head} updated: " + "; ".join(parts)
    verb = {"create": "created", "delete": "deleted", "restore": "restored"}.get(change.action, change.action)
    # The record's summary keys only, never the whole record the row holds.
    shown = [f"{key}: {_json(change.after[key])}" for key in entity.summary if key in change.after]
    return f"{head} {verb} it" + (f" ({'; '.join(shown)})" if shown else "")


async def tool_history(session: AsyncSession, caller: Caller, args: dict[str, Any]) -> str:
    """A record's changes, newest first: who, when, which chat, the changed
    fields before and after. The entity's own check says who may read them."""
    entity = _history_entity(args.get("entity"))
    assert entity.history is not None
    if args.get("id") is None:
        raise ToolError("id must be the record's id, a whole number.")
    record_id = _int(args.get("id"), "id", 0, 1, 2**63 - 1)
    limit = _int(args.get("limit"), "limit", DEFAULT_LIMIT, 1, HISTORY_LIMIT)
    before_id = args.get("beforeId")
    if before_id is not None:
        before_id = _int(before_id, "beforeId", 0, 1, 2**63 - 1)
    address = _address(entity, record_id)
    try:
        await entity.history(session, caller.user, record_id)
    except HTTPException as exc:
        if exc.status_code == 404:
            raise ToolError(f"No {entity.singular} at {address}.") from exc
        detail = exc.detail if isinstance(exc.detail, str) else "not allowed"
        raise ToolError(f"The history of {address} can't be read: {detail}") from exc
    changes = await audit.read_history(session, entity.name, record_id, limit=limit, before_id=before_id)
    _shown(entity)
    if not changes:
        older = " before that change" if before_id is not None else ""
        return f"No changes to {address} are logged{older}."
    lines = [f"Changes to {address}, newest first (times in UTC):", *(_change_line(entity, c) for c in changes)]
    if len(changes) == limit:
        lines.append(f"There may be older changes: call history again with beforeId {changes[-1].id}.")
    return "\n".join(lines)


# ------------------------------------------------------------ definitions


def _type_of(prop: dict[str, Any], defs: dict[str, Any]) -> str:
    if "$ref" in prop:
        return _type_of(defs[prop["$ref"].rsplit("/", 1)[-1]], defs)
    if "anyOf" in prop:
        parts = [_type_of(p, defs) for p in prop["anyOf"] if p.get("type") != "null"]
        return " or ".join(parts) + (" or null" if any(p.get("type") == "null" for p in prop["anyOf"]) else "")
    if "enum" in prop:
        return "one of " + "|".join(str(v) for v in prop["enum"])
    kind: str = prop.get("type", "any")
    if kind == "array":
        return f"list of {_type_of(prop.get('items', {}), defs)}"
    if kind == "object":
        inner = ", ".join(f"{k}: {_type_of(v, defs)}" for k, v in prop.get("properties", {}).items())
        return "{" + inner + "}"
    if prop.get("format"):
        kind = f"{kind} ({prop['format']})"
    if "pattern" in prop:
        kind += f" matching {prop['pattern']}"
    return kind


def _describe_fields(schema: type[BaseModel], only_required: bool, script_only: tuple[str, ...] = ()) -> str:
    json_schema = schema.model_json_schema(by_alias=True)
    defs = json_schema.get("$defs", {})
    required = set(json_schema.get("required", []))
    parts = []
    for name, prop in json_schema["properties"].items():
        if name in script_only:
            continue
        note = ", required" if name in required and not only_required else ""
        parts.append(f"{name} ({_type_of(prop, defs)}{note})")
    return "; ".join(parts)


def _about(entities: list[McpEntity]) -> str:
    """The entities' own descriptions (McpEntity.description), a sentence each."""
    return " ".join(f"{e.name}: {e.description.strip().rstrip('.')}." for e in entities if e.description.strip())


def _search_definition(names: list[str], read_only: dict[str, Any]) -> dict[str, Any]:
    """search, with a `group` argument when any entity has a group."""
    description = "Find records whose title contains some text, across every entity: " + ", ".join(names) + "."
    properties: dict[str, Any] = {"query": {"type": "string", "description": "Text to look for."}}
    groups = _groups()
    if groups:
        in_group = "; ".join(
            f"{g}: " + ", ".join(e.name for e in ENTITIES.values() if e.group == g and e.searchable) for g in groups
        )
        description += f" Give a group to look in its entities only ({in_group})."
        properties["group"] = {"type": "string", "enum": groups, "description": "Look only in this group's entities."}
    return {
        "name": "search",
        "title": "Search records",
        "description": f"{description} {_about(list(ENTITIES.values()))}".strip(),
        "inputSchema": {"type": "object", "properties": properties, "required": ["query"]},
        "annotations": {**read_only, "title": "Search records"},
    }


# The last build of the definitions and the registry it was built from, as
# (name, entity) pairs. Building them generates every registered schema's
# JSON schema, so it happens once per registry, not once per tools/list and
# tools/call. Entities are registered at import, but a later registration
# (or a test's) replaces the registry's contents in place, so each use
# compares the registry with the pairs: entities by identity, which the
# pairs, by holding them, keep from being reused.
_BUILT: tuple[tuple[tuple[str, McpEntity], ...], list[dict[str, Any]], frozenset[str]] | None = None


def _built() -> tuple[list[dict[str, Any]], frozenset[str]]:
    """The definitions and their tool names, built again only when the
    registry has changed since the last build."""
    global _BUILT
    registry = tuple(ENTITIES.items())
    if _BUILT is not None:
        built_from, tools, names = _BUILT
        if len(built_from) == len(registry) and all(
            a == b and e is f for (a, e), (b, f) in zip(built_from, registry, strict=True)
        ):
            return tools, names
    tools = _build_definitions()
    names = frozenset(tool["name"] for tool in tools)
    _BUILT = (registry, tools, names)
    return tools, names


def tool_definitions() -> list[dict[str, Any]]:
    """The tools, as tools/list gives them: a copy of the cached build, so
    a caller that changes it can't change the next answer."""
    return copy.deepcopy(_built()[0])


def _build_definitions() -> list[dict[str, Any]]:
    names = list(ENTITIES)
    creatable = [e for e in ENTITIES.values() if e.create is not None and e.create_schema is not None]
    changeable = [e for e in ENTITIES.values() if e.update is not None and e.update_schema is not None]
    deletable = [e for e in ENTITIES.values() if e.delete is not None and e.restore is not None]
    filterable = [e for e in ENTITIES.values() if e.filters is not None]
    with_history = [e for e in ENTITIES.values() if e.history is not None]
    editable = [e for e in changeable if e.text_edits]
    read_only = {"readOnlyHint": True, "openWorldHint": False}
    write = {"readOnlyHint": False, "destructiveHint": False, "openWorldHint": False}
    tools: list[dict[str, Any]] = [
        {
            "name": "fetch",
            "title": "Fetch a record",
            "description": (
                f"Read one record by its address in the app ({_address_forms()}, or the full link): "
                "its fields, with the titles of the records it points at."
            ),
            "inputSchema": {
                "type": "object",
                "properties": {"url": {"type": "string", "description": "The record's address or link."}},
                "required": ["url"],
            },
            "annotations": {**read_only, "title": "Fetch a record"},
        },
        _search_definition(names, read_only),
        {
            "name": "list",
            "title": "List records",
            "description": (
                "Page through one entity's records, optionally filtered, sorted and searched by title. "
                + _about(list(ENTITIES.values()))
                + " "
                + " ".join(
                    f"{e.name} filters: {_describe_fields(e.filters, True)}." for e in filterable if e.filters is not None
                )
                + " "
                + " ".join(f"{e.name} sorts: {', '.join(e.sorts)} (each as field:asc or field:desc)." for e in ENTITIES.values() if e.sorts)
            ).strip(),
            "inputSchema": {
                "type": "object",
                "properties": {
                    "entity": {"type": "string", "enum": names},
                    "filters": {"type": "object", "description": "Field filters for the entity (see above)."},
                    "search": {"type": "string", "description": "Text the title contains."},
                    "sort": {"type": "string", "description": "field:asc or field:desc"},
                    "offset": {"type": "integer", "minimum": 0},
                    "limit": {"type": "integer", "minimum": 1, "maximum": MAX_LIMIT, "description": f"Default {DEFAULT_LIMIT}."},
                },
                "required": ["entity"],
            },
            "annotations": {**read_only, "title": "List records"},
        },
    ]
    if with_history:
        tools.append(
            {
                "name": "history",
                "title": "Read a record's history",
                "description": (
                    "Who changed a record and when: its logged changes, newest first, each with the time (UTC), "
                    "the person, the chat if a chat made it, and each changed field's value before and after. "
                    "Entities with a history: "
                    + ", ".join(e.name for e in with_history)
                    + "."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "entity": {"type": "string", "enum": [e.name for e in with_history]},
                        "id": {"type": "integer", "minimum": 1, "description": "The record's id (the number in its address)."},
                        "limit": {
                            "type": "integer",
                            "minimum": 1,
                            "maximum": HISTORY_LIMIT,
                            "description": f"Default {DEFAULT_LIMIT}.",
                        },
                        "beforeId": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "For older changes: the beforeId the last answer gave.",
                        },
                    },
                    "required": ["entity", "id"],
                },
                "annotations": {**read_only, "title": "Read a record's history"},
            }
        )
    if creatable:
        tools.append(
            {
                "name": "create",
                "title": "Create a record",
                "description": (
                    "Create a record, checked exactly as the app's own form is. If a field is refused the "
                    "answer says which and why; nothing is saved. "
                    + _about(creatable)
                    + " "
                    + " ".join(
                        f"{e.name}: {_describe_fields(e.create_schema, False, e.script_only)}."
                        for e in creatable
                        if e.create_schema is not None
                    )
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "entity": {"type": "string", "enum": [e.name for e in creatable]},
                        "fields": {"type": "object", "description": "The record's fields, named as above."},
                    },
                    "required": ["entity", "fields"],
                },
                "annotations": {**write, "idempotentHint": False, "title": "Create a record"},
            }
        )
    if changeable:
        tools.append(
            {
                "name": "update",
                "title": "Change a record",
                "description": (
                    "Change some fields of a record; fields left out keep their value. Checked as the app's "
                    "own form is. "
                    + ("To change part of a long text, use edit_text instead. " if editable else "")
                    + (
                        "Where a record has updatedAt, send the one you read as baseUpdatedAt: if someone saved "
                        "it since, the change is refused instead of overwriting theirs. "
                        if any(_has_version(e) for e in changeable)
                        else ""
                    )
                    + " ".join(
                        f"{e.name}: {_describe_fields(e.update_schema, True, e.script_only)}."
                        for e in changeable
                        if e.update_schema is not None
                    )
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "url": {"type": "string", "description": f"The record's address ({_address_forms()})."},
                        "fields": {"type": "object", "description": "Only the fields to change."},
                    },
                    "required": ["url", "fields"],
                },
                "annotations": {**write, "idempotentHint": True, "title": "Change a record"},
            }
        )
    if editable:
        texts = "; ".join(f"{e.name}: {', '.join(e.text_edits)}" for e in editable)
        tools.append(
            {
                "name": "edit_text",
                "title": "Edit a long text",
                "description": (
                    "Change part of a record's long text without sending all of it: replace one passage "
                    "(old, exactly as fetch shows it and found only once, with new), or append text on a new "
                    "line after the end (start it with a blank line for a new paragraph). Checked and saved "
                    "as update is. Texts: " + texts + "."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "url": {"type": "string", "description": f"The record's address ({_address_forms()})."},
                        "field": {
                            "type": "string",
                            "enum": list(dict.fromkeys(name for e in editable for name in e.text_edits)),
                            "description": "The text to change.",
                        },
                        "old": {"type": "string", "description": "The passage to replace, found exactly once."},
                        "new": {"type": "string", "description": "What replaces it (empty removes it)."},
                        "append": {"type": "string", "description": "Text to add after the end, instead of old and new."},
                    },
                    "required": ["url", "field"],
                },
                "annotations": {**write, "idempotentHint": False, "title": "Edit a long text"},
            }
        )
    if deletable:
        names_ = ", ".join(e.name for e in deletable)
        tools.append(
            {
                "name": "delete",
                "title": "Delete a record",
                "description": (
                    "Delete one record by its address. The record is marked deleted, not erased: it leaves "
                    "lists and search, and restore brings it back. One record per call. Deletable: " + names_ + "."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {"url": {"type": "string", "description": f"The record's address ({_address_forms()})."}},
                    "required": ["url"],
                },
                "annotations": {
                    "readOnlyHint": False,
                    "destructiveHint": True,
                    "idempotentHint": False,
                    "openWorldHint": False,
                    "title": "Delete a record",
                },
            }
        )
        tools.append(
            {
                "name": "restore",
                "title": "Restore a deleted record",
                "description": (
                    "Bring back a deleted record by its address. Find deleted records with list and "
                    "filters {\"deleted\": true}. Restorable: " + names_ + "."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {"url": {"type": "string", "description": f"The deleted record's address ({_address_forms(nested=False)})."}},
                    "required": ["url"],
                },
                "annotations": {**write, "idempotentHint": True, "title": "Restore a deleted record"},
            }
        )
    return tools


HANDLERS = {
    "fetch": tool_fetch,
    "search": tool_search,
    "list": tool_list,
    "history": tool_history,
    "create": tool_create,
    "update": tool_update,
    "edit_text": tool_edit_text,
    "delete": tool_delete,
    "restore": tool_restore,
}


async def call_tool(session: AsyncSession, caller: Caller, name: str, args: dict[str, Any]) -> str | None:
    """The tool's text, or None if there is no such tool."""
    handler = HANDLERS.get(name)
    if handler is None or name not in _built()[1]:
        return None
    shown: list[McpEntity] = []
    token = _SHOWN.set(shown)
    try:
        text: str = await handler(session, caller, args)
    finally:
        _SHOWN.reset(token)
    note = await _note(caller, name, args, tuple(shown))
    return f"{text}\n\n{note}" if note else text


async def _note(caller: Caller, name: str, args: dict[str, Any], shown: tuple[McpEntity, ...]) -> str | None:
    """The app's answer note (register_answer_note), or None. One that
    raises is reported and left out: the answer stands, and so does
    whatever the tool saved."""
    hook = ANSWER_NOTES.note
    if hook is None:
        return None
    try:
        note = hook(caller, name, args, shown)
        if inspect.isawaitable(note):
            note = await note
    except Exception as exc:
        report_error(
            exc,
            ErrorContext(
                source="server",
                route="/mcp",
                method="POST",
                status=500,
                user_id=caller.user_id,
                tags={"mcp_tool": name, "mcp_answer_note": "failed"},
            ),
        )
        return None
    return note.strip() or None if isinstance(note, str) else None
