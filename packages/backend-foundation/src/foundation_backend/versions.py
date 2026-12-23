"""Saves that don't overwrite: a record's version, checked on update.

A record that more than one writer edits (a tab, a phone, an AI chat
through MCP) carries its `updated_at`, and an update may send the one it
was built on (`baseUpdatedAt` on the wire). When that's no longer the
record's, someone else saved in between: the update is refused with a 409
(`VersionConflict`, the foundation's ConflictError), nothing is written,
and the client fetches the record again and lets the person choose. An
update that sends no version isn't checked (an app's older clients, a
script), so adding this is additive.

Why `updated_at` and not a counter or an ETag: most tables already have
one, a person or an AI reading the row can tell what it means, and it
rides in the JSON body, where an MCP tool call can send it back too (an
`If-Match` header can't reach an AI chat). It's compared for equality,
never ordered, so clocks never matter; a write sets it to a new instant
(`touch`), microseconds included.

docs/foundation/add-an-entity.md "Saves that don't overwrite" has the
whole pattern; the template's Widgets entity uses it.

A long text's save sent as the page goes is a change, not the whole text
(`TextChange`, the npm package's `textChange`): `apply_text_change` makes
it or raises the same 409. It checks the text itself, so it stands in for
the version, which a page can't have for a save still in flight.
docs/foundation/cell-patterns.md "Leaving the page" has the whole pattern.
"""

import threading
import zlib
from collections.abc import Sequence
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import HTTPException
from pydantic import Field

from foundation_backend.schemas import CamelModel

CONFLICT_DETAIL = "This changed since you opened it (another tab, device or chat saved it). Nothing was saved."


class VersionConflict(HTTPException):
    """The 409 for an update built on a version that's no longer the record's."""

    def __init__(self, detail: str = CONFLICT_DETAIL) -> None:
        super().__init__(status_code=409, detail=detail)


def _utc(value: datetime) -> datetime:
    # SQLite hands a timestamptz back naive; it was written in UTC.
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def same_version(current: datetime | None, base: datetime | None) -> bool:
    """Whether `base` is the record's version `current` (as instants)."""
    if current is None or base is None:
        return current is None and base is None
    return _utc(current) == _utc(base)


def check_version(current: datetime | None, base: datetime | None, *, detail: str = CONFLICT_DETAIL) -> None:
    """Raises `VersionConflict` (409) when the update sent a version
    (`base`) and it isn't the record's (`current`). No version sent: no
    check. Call it after the 404 check and before changing anything."""
    if base is not None and not same_version(current, base):
        raise VersionConflict(detail)


_touch_lock = threading.Lock()
_last_touch: datetime | None = None


def touch() -> datetime:
    """The new version for a record being written: now, in UTC, and strictly
    later than the last one this process returned. (Windows' clock moves only
    about every 1.6 ms, so two quick writes would otherwise share a version,
    and a stale save could slip past the 409 check.)"""
    global _last_touch
    with _touch_lock:
        now = datetime.now(timezone.utc)
        if _last_touch is not None and now <= _last_touch:
            now = _last_touch + timedelta(microseconds=1)
        _last_touch = now
        return now


def pop_base_version(updates: dict[str, Any], key: str = "base_updated_at") -> datetime | None:
    """Takes the version an update was built on out of its fields (it's
    not a column to set), returning it or None."""
    value = updates.pop(key, None)
    return value if isinstance(value, datetime) or value is None else None


# A long text's change (the npm package's `TextChange`, lib/text-change.ts).
# Positions are byte offsets into the text's UTF-8, at whole characters;
# the checksums are zlib's CRC-32 of the texts' UTF-8. Both sides are
# checked against one fixture (ui-foundation/tests/fixtures/text-changes.json).


class TextChange(CamelModel):
    """One edit of a long text: `at` and `remove` in UTF-8 bytes of the text
    before, `insert` the new words, and the CRC-32 of the text before and
    after. On the wire: `{at, remove, insert, beforeCrc32, afterCrc32}`."""

    at: int = Field(ge=0)
    remove: int = Field(ge=0)
    insert: str
    before_crc32: int = Field(ge=0, le=0xFFFFFFFF)
    after_crc32: int = Field(ge=0, le=0xFFFFFFFF)


def _crc32(data: bytes) -> int:
    return zlib.crc32(data) & 0xFFFFFFFF


def _inside(data: bytes, index: int) -> bool:
    # A UTF-8 continuation byte (10xxxxxx): inside a character.
    return index < len(data) and (data[index] & 0xC0) == 0x80


def text_change(before: str, after: str) -> TextChange:
    """The change that turns `before` into `after`: one edit between what
    they share at either end, as the npm package's `textChange` makes it."""
    a = before.encode("utf-8")
    b = after.encode("utf-8")
    most = min(len(a), len(b))
    start = 0
    while start < most and a[start] == b[start]:
        start += 1
    while start > 0 and _inside(a, start):
        start -= 1
    end = 0
    while end < most - start and a[len(a) - 1 - end] == b[len(b) - 1 - end]:
        end += 1
    while end > 0 and (_inside(a, len(a) - end) or _inside(b, len(b) - end)):
        end -= 1
    return TextChange(
        at=start,
        remove=len(a) - end - start,
        insert=b[start : len(b) - end].decode("utf-8"),
        before_crc32=_crc32(a),
        after_crc32=_crc32(b),
    )


def _applied(data: bytes, change: TextChange) -> str | None:
    at, remove = change.at, change.remove
    if at + remove > len(data) or _inside(data, at) or _inside(data, at + remove):
        return None
    result = data[:at] + change.insert.encode("utf-8") + data[at + remove :]
    if _crc32(result) != change.after_crc32:
        return None
    return result.decode("utf-8")


def apply_text_change(
    text: str, changes: TextChange | Sequence[TextChange], *, detail: str = CONFLICT_DETAIL
) -> str:
    """The record's `text` with the change made: the text to save.

    `changes` is one change, or several made against each text the server
    may have (the page's last confirmed save, and one still in flight); all
    end at the same text. Already that text: it's returned as it is, and
    nothing needs writing. A change whose before is `text`: made, and its
    result checked against its after. Anything else (another writer saved
    since): `VersionConflict` (409), nothing to write. Call it with the row
    locked (`SELECT ... FOR UPDATE`), after the 404 check, in place of
    `check_version`."""
    candidates = [changes] if isinstance(changes, TextChange) else list(changes)
    if not candidates:
        raise VersionConflict(detail)
    data = text.encode("utf-8")
    crc = _crc32(data)
    if any(change.after_crc32 == crc and change.before_crc32 != crc for change in candidates):
        return text
    for change in candidates:
        if change.before_crc32 == crc:
            result = _applied(data, change)
            if result is not None:
                return result
    raise VersionConflict(detail)
