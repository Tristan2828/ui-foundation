"""scripts/check_lock.py: the repo's venv against requirements-lock.txt."""

import importlib.util
import sys
from pathlib import Path
from types import ModuleType


def load() -> ModuleType:
    path = Path(__file__).resolve().parent.parent / "scripts" / "check_lock.py"
    spec = importlib.util.spec_from_file_location("check_lock", path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules["check_lock"] = module
    spec.loader.exec_module(module)
    return module


check_lock = load()


def test_reads_pins_by_normalized_name_and_reports_other_lines() -> None:
    pins, bad = check_lock.read_lock("# header\nPyYAML==6.0.3\ntyping_extensions==4.16.0  # note\n\nfastapi>=0.1\n")
    assert pins == {"pyyaml": "6.0.3", "typing-extensions": "4.16.0"}
    assert bad == ["fastapi>=0.1"]


def test_an_installed_distribution_must_be_locked_at_its_version() -> None:
    pins = {"fastapi": "0.163.0", "uvloop": "0.24.0"}
    assert check_lock.problems(pins, {"fastapi": "0.163.0"}) == []
    assert check_lock.problems(pins, {"fastapi": "0.164.0"}) == ["fastapi is 0.164.0, the lock says 0.163.0"]
    assert check_lock.problems(pins, {"fastapi": "0.163.0", "rich": "14.0.0"}) == [
        "rich 14.0.0 is installed but not in the lock"
    ]

