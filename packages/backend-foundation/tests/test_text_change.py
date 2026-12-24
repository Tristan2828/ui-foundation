"""foundation_backend.versions' text change: a long text's save sent as
the page goes, applied or refused with a 409. Checked against the fixture
the npm package's lib/text-change.ts is checked against too
(ui-foundation/tests/fixtures/text-changes.json), so both agree."""

import json
from pathlib import Path
from typing import Any

import pytest

from foundation_backend.versions import TextChange, VersionConflict, apply_text_change, text_change

FIXTURE = Path(__file__).resolve().parents[2] / "ui-foundation" / "tests" / "fixtures" / "text-changes.json"
CASES: dict[str, Any] = json.loads(FIXTURE.read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", CASES["changes"], ids=lambda case: case["name"])
def test_the_change_from_before_to_after(case: dict[str, Any]) -> None:
    change = text_change(case["before"], case["after"])
    assert change.model_dump(by_alias=True) == case["change"]
    assert apply_text_change(case["before"], TextChange.model_validate(case["change"])) == case["after"]


@pytest.mark.parametrize("case", CASES["lineChanges"], ids=lambda case: case["name"])
def test_a_change_covering_whole_lines_is_made_as_any_other(case: dict[str, Any]) -> None:
    change = TextChange.model_validate(case["change"])
    assert apply_text_change(case["before"], change) == case["after"]
    assert apply_text_change(case["after"], change) == case["after"]


@pytest.mark.parametrize("case", CASES["applies"], ids=lambda case: case["name"])
def test_applying_a_change(case: dict[str, Any]) -> None:
    changes = [TextChange.model_validate(change) for change in case["changes"]]
    if case["result"] is None:
        with pytest.raises(VersionConflict) as raised:
            apply_text_change(case["text"], changes)
        assert raised.value.status_code == 409
    else:
        assert apply_text_change(case["text"], changes) == case["result"]


def test_a_change_against_another_text_is_a_409() -> None:
    # Negative control: the same change, made against the text it was built on, applies.
    change = text_change("one two", "one two three")
    assert apply_text_change("one two", change) == "one two three"
    with pytest.raises(VersionConflict):
        apply_text_change("one TWO", change)


def test_the_wire_shape_is_camel_case() -> None:
    change = TextChange.model_validate({"at": 1, "remove": 0, "insert": "x", "beforeCrc32": 5, "afterCrc32": 6})
    assert change.before_crc32 == 5
    assert set(change.model_dump(by_alias=True)) == {"at", "remove", "insert", "beforeCrc32", "afterCrc32"}
