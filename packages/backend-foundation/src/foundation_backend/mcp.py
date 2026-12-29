"""What an AI chat can reach through MCP: `McpEntity`,
one per entity an app hands to chats, and the registry the tools
(mcp_tools.py) are generated from. An app describes its entities in its
own `app/mcp_entities.py` and calls `register_entities` once, at import.

Each entry points at the entity's own router functions, so a chat's create
and update go through exactly the validation the API applies, and every
read is scoped to the signed-in user the same way. An entity with no
`create` or `update` is read-only to chats. A chat can delete only an entity
that deletes softly (`delete` and `restore`): the record is
marked, not removed, and `restore` brings it back. An entity that deletes for
good gets no delete tool, so a chat that read planted instructions can't
destroy data a backup alone would return.

Beyond the entities, an app can add to the server's instructions
(`register_instructions`, or `register_entities(..., instructions=...)`)
and append a note to the tools' answers (`register_answer_note`).

An entity's functions may read their records from another app, over the
network. When that app can't be reached they raise `ToolError`
(mcp_tools.py), its message in words for the chat: `search` then answers
from the other entities and names this one, and a record that points at
one of its records still opens. Any other exception is an error in the app.
"""

import re
from collections.abc import Awaitable, Callable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, TypeAlias

from pydantic import BaseModel
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend.models import User
from foundation_backend.schemas import CamelModel

if TYPE_CHECKING:
    from foundation_backend.mcp_tools import Caller


@dataclass(frozen=True)
class ListArgs:
    offset: int
    limit: int
    sort: str | None
    search: str | None
    filters: dict[str, Any]


@dataclass(frozen=True)
class McpEntity:
    # The entity's name in tools, and its API's URL segment (/api/<name>/<id>)
    # unless `api_path` says otherwise.
    name: str
    # What the entity is called in a sentence ("widget").
    singular: str
    out: type[CamelModel]
    # The out field that names a record.
    title: str
    get: Callable[[AsyncSession, User, int], Awaitable[Any]]
    list: Callable[[AsyncSession, User, ListArgs], Awaitable[tuple[list[Any], int]]]
    # Fields (by wire name) shown beside the title in a list.
    summary: tuple[str, ...] = ()
    # `search` finds records by their title.
    searchable: bool = True
    # `list`'s `filters`, validated before the list runs; None means none.
    filters: type[BaseModel] | None = None
    # `list`'s `sort`, e.g. ("name", "price"); each as "field:asc|desc".
    sorts: tuple[str, ...] = ()
    # Wire names of fields holding another entity's ids, to that entity's name:
    # `fetch` prints the records' titles beside the ids.
    relations: dict[str, str] = field(default_factory=dict)
    create_schema: type[CamelModel] | None = None
    create: Callable[[AsyncSession, User, Any], Awaitable[Any]] | None = None
    update_schema: type[CamelModel] | None = None
    update: Callable[[AsyncSession, User, int, Any], Awaitable[Any]] | None = None
    # Soft delete: `delete` marks a live record deleted, `restore` clears the
    # mark and returns the record. Set both or neither, and only for an
    # entity whose deletes are soft (a nullable deleted_at).
    delete: Callable[[AsyncSession, User, int], Awaitable[None]] | None = None
    restore: Callable[[AsyncSession, User, int], Awaitable[Any]] | None = None
    # Wire names of fields the API takes from an importer or another script,
    # never from a chat (a source record's id that a re-run matches on).
    # Chats read them; `create` and `update` refuse a call naming one, and
    # the tool descriptions leave them out.
    script_only: tuple[str, ...] = ()
    # Where the record's page is in the app, before /<id>: "/media/channels"
    # for an app that groups screens under a section. Empty means /<name>.
    # The address a chat pastes and the one the tools hand back.
    path: str = ""
    # Page paths the entity was at before `path` (same form, e.g. "/shelves"
    # for an entity moved to "/library/shelves"): an address pasted under
    # one still reaches the record, so links kept in notes keep working.
    # Read only; every answer gives the address under `path`.
    aliases: tuple[str, ...] = ()
    # The app's addresses for a record kept under another, before /<id>,
    # each with the parent's id as {field}, a field of `out` by its wire
    # name holding that id: "/tasks/{taskId}/pages" for a task's pages at
    # /tasks/<task>/pages/<id>. An address in that form (or the full link)
    # reaches the record by its own id, once its field holds the id the
    # address gives: under any other parent it is no record. `path` still
    # reaches it, so a relation's link and a deleted record's address use
    # that.
    nested_paths: tuple[str, ...] = ()
    # Whether answers give a record's address as the first of
    # `nested_paths`, filled from the record, rather than under `path`.
    # A record with no parent (its field null) is given under `path`.
    address_nested: bool = False
    # Where the record is in the API, before /<id>: "/api/media/channels" for
    # an API grouped by module. Empty means /api/<name>. Read only from a
    # pasted address, so a copied request URL works too.
    api_path: str = ""
    # The part of the app the entity belongs to ("health" for an app built
    # of modules): `search` takes it as `group`, to look in that group's
    # entities only. Lowercase words joined by -. Empty means none, and
    # such an entity is searched only when no group is asked for.
    group: str = ""
    # What the entity is, in a sentence for a chat ("A purchase: what was
    # bought, where and for how much."), shown beside its name in the tools'
    # descriptions. Empty means the name alone.
    description: str = ""
    # Wire names of long-text fields (notes, a body) a chat changes in part
    # with the edit_text tool: one passage replaced (old → new, which must
    # be found exactly once) or text appended, rather than the whole text
    # sent back through update. Each must be a text field of update_schema.
    text_edits: tuple[str, ...] = ()
    # Who may read a record's change history (the `history` tool, from
    # audit_log): the app's check, which raises an HTTPException (404 for a
    # record that was never there, 403 for one the user may not read) and
    # returns None when the user may read it. Whether a deleted record's
    # history is readable is the app's rule. None means the entity has no
    # history tool.
    history: Callable[[AsyncSession, User, int], Awaitable[None]] | None = None
    # The titles of many records in one call, by id, for the records that
    # point at them (`relations`): `fetch` then asks once for all of a
    # relation's ids, each given once, instead of calling `get` for each.
    # For an entity whose reads are slow (another app's, over the network).
    # An id with no record the user may read is left out of the answer; an
    # app that can't be reached is a ToolError. None means `get` is called.
    titles: Callable[[AsyncSession, User, Sequence[int]], Awaitable[Mapping[int, str]]] | None = None

    @property
    def page_path(self) -> str:
        return self.path or f"/{self.name}"

    @property
    def api_base(self) -> str:
        return self.api_path or f"/api/{self.name}"


_PATH = re.compile(r"^(/[a-z0-9][a-z0-9-]*)+$")
_GROUP = re.compile(r"^[a-z0-9][a-z0-9-]*$")
_NESTED = re.compile(r"^(/([a-z0-9][a-z0-9-]*|\{[A-Za-z_][A-Za-z0-9_]*\}))+$")

# One segment of an address form: (literal text, None), or (None, field)
# for a {field} segment, which an id fills.
Segment: TypeAlias = tuple[str | None, str | None]


def nested_parts(pattern: str) -> tuple[Segment, ...]:
    """A nested path's segments, in order (one of `nested_paths`, already
    checked by check_entities)."""
    return tuple(
        (None, part[1:-1]) if part.startswith("{") else (part, None) for part in pattern.split("/")[1:]
    )


def nested_form(pattern: str) -> str:
    """The nested path as a tool's description gives it: /tasks/<taskId>/pages."""
    return re.sub(r"\{([^}]*)\}", r"<\1>", pattern)


def _check_path(entity: McpEntity, option: str, value: str, example: str) -> None:
    if not _PATH.match(value):
        raise ValueError(
            f"MCP entity {entity.name!r}: {option} {value!r} must be lowercase segments, "
            f"each after a /, with no trailing / (e.g. {example})."
        )


def _wire_names(schema: type[CamelModel] | None) -> set[str]:
    return set() if schema is None else {info.alias or name for name, info in schema.model_fields.items()}


def _check_script_only(entity: McpEntity) -> None:
    writable = _wire_names(entity.create_schema) | _wire_names(entity.update_schema)
    for name in entity.script_only:
        if name not in writable:
            raise ValueError(
                f"MCP entity {entity.name!r}: script_only {name!r} isn't a field of its create or update "
                f"schema (by its wire name, e.g. categoryId)."
            )
        schema = entity.create_schema
        if schema is not None and any(
            (info.alias or key) == name and info.is_required() for key, info in schema.model_fields.items()
        ):
            raise ValueError(
                f"MCP entity {entity.name!r}: script_only {name!r} is required to create one, so a chat "
                f"never could; leave create off instead."
            )


def _check_text_edits(entity: McpEntity) -> None:
    if not entity.text_edits:
        return
    if entity.update is None or entity.update_schema is None:
        raise ValueError(f"MCP entity {entity.name!r}: text_edits needs update and update_schema.")
    json_schema = entity.update_schema.model_json_schema(by_alias=True)
    properties: dict[str, Any] = json_schema.get("properties", {})
    for name in entity.text_edits:
        prop = properties.get(name)
        kinds = (
            {p.get("type") for p in prop.get("anyOf", [prop])} - {"null"} if isinstance(prop, dict) else set()
        )
        if prop is None or kinds != {"string"}:
            raise ValueError(
                f"MCP entity {entity.name!r}: text_edits {name!r} isn't a text field of its update schema "
                f"(by its wire name, e.g. notes)."
            )
        if name in entity.script_only:
            raise ValueError(f"MCP entity {entity.name!r}: text_edits {name!r} is script_only, so a chat can't edit it.")


def _long_texts(entity: McpEntity, min_length: int) -> set[str]:
    """The wire names of the update schema's long texts: a top-level plain
    string field (one type besides null, no enum, format or pattern) whose
    maxLength is `min_length` or more, or that has none."""
    if entity.update_schema is None:
        return set()
    properties: dict[str, Any] = entity.update_schema.model_json_schema(by_alias=True).get("properties", {})
    found = set()
    for name, prop in properties.items():
        options = [o for o in prop.get("anyOf", [prop]) if o.get("type") != "null"]
        if len(options) != 1:
            continue
        option = options[0]
        if option.get("type") != "string" or {"enum", "format", "pattern"} & option.keys():
            continue
        if option.get("maxLength", min_length) >= min_length:
            found.add(name)
    return found


def _check_long_texts(entity: McpEntity, min_length: int) -> None:
    long = _long_texts(entity, min_length) - set(entity.script_only)
    named = set(entity.text_edits)
    if missing := sorted(long - named):
        raise ValueError(
            f"MCP entity {entity.name!r}: {missing[0]!r} is a long text ({min_length:,}+ characters, or no limit) "
            f"missing from text_edits, so a chat would send all of it back to change a line."
        )
    if short := sorted(named - long):
        raise ValueError(
            f"MCP entity {entity.name!r}: text_edits {short[0]!r} isn't a long text: its maxLength is under "
            f"{min_length:,} (long_text_min_length)."
        )


def check_entities(entities: Mapping[str, McpEntity], *, long_text_min_length: int | None = None) -> None:
    """Refuses, at startup, a registry whose addresses can't be told apart:
    a malformed path, two entities with the same page path or API path, a
    page path under /api, which is where the API's form of an address
    starts, or an API path outside it. An alias held to the same rules as
    a page path: one that is any entity's page path (its own included) or
    another alias is refused. A nested path that isn't segments and
    {field}s (starting with a segment, naming at least one field, never
    under /api), whose {field} isn't a whole-number field of `out` other
    than id, or that can be the same address as any entity's page path,
    alias or another nested path; and `address_nested` with no
    nested path. And a `script_only` name that isn't
    a field a chat could otherwise write, or that create requires, and a
    `group` that isn't lowercase words joined by -.

    With `long_text_min_length` (opt-in, e.g. 5000), also a long text left
    out of `text_edits`: a top-level plain string field of `update_schema`
    (no enum, format or pattern) allowed that many characters or more, or
    with no maxLength, that isn't script_only. And a `text_edits` field
    shorter than that."""
    if long_text_min_length is not None and long_text_min_length < 1:
        raise ValueError(f"long_text_min_length must be 1 or more, not {long_text_min_length}.")
    pages: dict[str, str] = {}
    apis: dict[str, str] = {}
    for key, entity in entities.items():
        if key != entity.name:
            raise ValueError(f"MCP entity {entity.name!r} is registered as {key!r}.")
        page = entity.page_path
        _check_path(entity, "path", page, "/media/channels")
        if page == "/api" or page.startswith("/api/"):
            raise ValueError(f"MCP entity {entity.name!r}: path {page!r} is under /api, the API's own addresses.")
        if page in pages:
            raise ValueError(f"MCP entities {pages[page]!r} and {entity.name!r} share the address {page}/<id>.")
        pages[page] = entity.name
        api = entity.api_base
        _check_path(entity, "api_path", api, "/api/media/channels")
        if not api.startswith("/api/"):
            raise ValueError(f"MCP entity {entity.name!r}: api_path {api!r} must be under /api/.")
        if api in apis:
            raise ValueError(f"MCP entities {apis[api]!r} and {entity.name!r} share the API address {api}/<id>.")
        apis[api] = entity.name
        _check_script_only(entity)
        _check_text_edits(entity)
        if long_text_min_length is not None:
            _check_long_texts(entity, long_text_min_length)
        if entity.group and not _GROUP.match(entity.group):
            raise ValueError(
                f"MCP entity {entity.name!r}: group {entity.group!r} must be lowercase words joined by - (e.g. health)."
            )
    _check_aliases(entities, pages)
    _check_nested(entities)


def _id_field(out: type[CamelModel], name: str) -> bool:
    """Whether `name` is a field of `out` (by its wire name) holding a whole
    number, or null."""
    prop = out.model_json_schema(by_alias=True).get("properties", {}).get(name)
    if not isinstance(prop, dict):
        return False
    kinds = {p.get("type") for p in prop.get("anyOf", [prop])} - {"null"}
    return kinds == {"integer"}


def _overlap(a: tuple[Segment, ...], b: tuple[Segment, ...]) -> bool:
    """Whether some address is in both forms: as long, with each segment
    the same literal, or a literal of digits where the other takes an id."""
    if len(a) != len(b):
        return False
    for (a_text, _), (b_text, _) in zip(a, b, strict=True):
        if a_text is not None and b_text is not None:
            if a_text != b_text:
                return False
        elif a_text is not None or b_text is not None:
            literal = a_text if a_text is not None else b_text
            if literal is None or not literal.isdigit():
                return False
    return True


def _check_nested(entities: Mapping[str, McpEntity]) -> None:
    """Each nested path's form, its {field}s against the entity's `out`, and
    the addresses it reaches against every page path and alias, and every
    other nested path, all of them known by now. API paths need no check:
    a nested path is never under /api."""
    flat: list[tuple[str, str]] = []
    for entity in entities.values():
        flat.append((f"the path of {entity.name!r}", entity.page_path))
        flat.extend((f"an alias of {entity.name!r}", alias) for alias in entity.aliases)
    seen: list[tuple[str, str, tuple[Segment, ...]]] = []
    for entity in entities.values():
        if entity.address_nested and not entity.nested_paths:
            raise ValueError(f"MCP entity {entity.name!r}: address_nested needs a nested path in nested_paths.")
        for pattern in entity.nested_paths:
            where = f"MCP entity {entity.name!r}: nested path {pattern!r}"
            if not _NESTED.match(pattern):
                raise ValueError(
                    f"{where} must be lowercase segments and {{field}}s, each after a /, with no trailing / "
                    "(e.g. /tasks/{taskId}/pages)."
                )
            parts = nested_parts(pattern)
            fields = [name for _, name in parts if name is not None]
            if parts[0][0] is None:
                raise ValueError(f"{where} must start with a lowercase segment, not a {{field}}.")
            if pattern == "/api" or pattern.startswith("/api/"):
                raise ValueError(f"{where} is under /api, the API's own addresses.")
            if not fields:
                raise ValueError(f"{where} names no {{field}}; an old page path is one of aliases.")
            for name in fields:
                if name == "id" or not _id_field(entity.out, name):
                    raise ValueError(
                        f"{where}: {{{name}}} must be a field of its out schema, by its wire name, holding "
                        "the parent's id (a whole number), and not id."
                    )
            if len(set(fields)) != len(fields):
                raise ValueError(f"{where} names a {{field}} twice.")
            for what, path in flat:
                if _overlap(parts, nested_parts(path)):
                    raise ValueError(f"{where} and {what}, {path!r}, can be the same address, so one <id> would be two records.")
            for owner, other, other_parts in seen:
                if _overlap(parts, other_parts):
                    if other == pattern and owner == entity.name:
                        raise ValueError(f"{where} is listed twice.")
                    raise ValueError(
                        f"{where} and the nested path {other!r} of {owner!r} can be the same address, "
                        "so one <id> would be two records."
                    )
            seen.append((entity.name, pattern, parts))


def _check_aliases(entities: Mapping[str, McpEntity], pages: Mapping[str, str]) -> None:
    """Each alias against every page path (all of them known by now, so the
    order entities are registered in doesn't matter) and every other alias."""
    aliases: dict[str, str] = {}
    for entity in entities.values():
        for alias in entity.aliases:
            _check_path(entity, "alias", alias, "/shelves")
            if alias == "/api" or alias.startswith("/api/"):
                raise ValueError(f"MCP entity {entity.name!r}: alias {alias!r} is under /api, the API's own addresses.")
            if alias == entity.page_path:
                raise ValueError(f"MCP entity {entity.name!r}: alias {alias!r} is its own path; leave it out.")
            if alias in pages:
                raise ValueError(
                    f"MCP entity {entity.name!r}: alias {alias!r} is the path of {pages[alias]!r}, "
                    f"so {alias}/<id> would be two records."
                )
            if alias in aliases:
                owner = aliases[alias]
                if owner == entity.name:
                    raise ValueError(f"MCP entity {entity.name!r} lists alias {alias!r} twice.")
                raise ValueError(f"MCP entities {owner!r} and {entity.name!r} both list alias {alias!r}.")
            aliases[alias] = entity.name


# The registered entities, by name: what the tools offer. One dict for the
# process, filled in place, so the tools (which hold it) see every
# registration and a test can swap it with monkeypatch.
ENTITIES: dict[str, McpEntity] = {}


def register_entities(
    entities: Mapping[str, McpEntity],
    *,
    instructions: str | None = None,
    long_text_min_length: int | None = None,
) -> None:
    """Checks the app's entities (check_entities, with its
    `long_text_min_length`) and makes them the ones the tools offer,
    replacing any registered before. `instructions`, when given, is
    `register_instructions(instructions)`."""
    check_entities(entities, long_text_min_length=long_text_min_length)
    ENTITIES.clear()
    ENTITIES.update(entities)
    if instructions is not None:
        register_instructions(instructions)


# ------------------------------------------------------- the instructions


@dataclass
class _AppInstructions:
    text: str = ""
    replace: bool = False


# The app's own instructions (register_instructions). One object for the
# process, changed in place, as ENTITIES is.
APP_INSTRUCTIONS = _AppInstructions()


def register_instructions(text: str, *, replace: bool = False) -> None:
    """The app's own words for a chat, sent as the server's instructions
    when a chat connects: after the built-in ones (how records are
    addressed, which can be deleted), or instead of them with
    `replace=True`. Replaces any registered before; "" clears them."""
    APP_INSTRUCTIONS.text = text.strip()
    APP_INSTRUCTIONS.replace = replace


def _names(entities: list[McpEntity]) -> str:
    return ", ".join(e.name for e in entities)


def built_in_instructions() -> str:
    """The foundation's instructions, from the registered entities: how
    records are addressed (nested paths included), how writes are checked, what can be deleted
    (soft only, with restore), which long texts edit_text changes, and
    that history answers who changed a record."""
    entities = list(ENTITIES.values())
    lines = [
        "Records are addressed /<entity>/<id>. Use search or list to find them and fetch to read one.",
    ]
    nested = [nested_form(pattern) + "/<id>" for e in entities for pattern in e.nested_paths]
    if nested:
        lines.append(f"A record the app shows under another is also reached at that address ({', '.join(nested)}).")
    if any(e.create is not None or e.update is not None for e in entities):
        lines.append("create and update are checked like the app's own forms: if a field is refused, the answer says why.")
    deletable = [e for e in entities if e.delete is not None and e.restore is not None]
    if not deletable:
        lines.append("Nothing can be deleted.")
    elif len(deletable) == len(entities):
        lines.append("delete marks a record deleted and restore brings it back; nothing is erased for good.")
    else:
        lines.append(
            f"Only these can be deleted: {_names(deletable)}. delete marks a record deleted and restore brings "
            "it back; nothing is erased for good. Other records can't be deleted."
        )
    texts = [f"{e.name}.{name}" for e in entities for name in e.text_edits]
    if texts:
        lines.append(
            f"To change part of a long text ({', '.join(texts)}), use edit_text: replace one passage or append, "
            "rather than sending the whole text back with update."
        )
    if any(e.history is not None for e in entities):
        lines.append("To answer who changed a record or when, call history.")
    return " ".join(lines)


def server_instructions() -> str:
    """What `initialize` sends: the built-in instructions, then the app's."""
    app = APP_INSTRUCTIONS.text
    if APP_INSTRUCTIONS.replace:
        return app
    return f"{built_in_instructions()}\n\n{app}" if app else built_in_instructions()


# ---------------------------------------------------------- answer notes

# The text an answer note adds, or None for none: given the caller, the
# tool's name, its arguments and the entities whose records the answer
# shows (in the order shown; none for an answer that found nothing).
AnswerNote: TypeAlias = "Callable[[Caller, str, dict[str, Any], tuple[McpEntity, ...]], str | None | Awaitable[str | None]]"


@dataclass
class _AnswerNotes:
    note: "AnswerNote | None" = None


ANSWER_NOTES = _AnswerNotes()


def register_answer_note(note: "AnswerNote | None") -> None:
    """A function whose text is appended to a tool's answer (a reminder
    about how some records are kept, say), after a blank line. Called after
    every tool that answers (not one refused), plain or async; None adds
    nothing. A note that raises is reported and left out: the answer, and
    any write it made, stand. Replaces any registered before; None clears
    it."""
    ANSWER_NOTES.note = note
