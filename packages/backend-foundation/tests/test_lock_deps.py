"""The lock of what the backend's image installs: foundation_backend.scripts.lock_deps
against small projects and made-up distributions, never the network."""

from pathlib import Path

import pytest

from foundation_backend.scripts import lock_deps
from foundation_backend.scripts.lock_deps import Entry, Resolved, problems, read_lock, write_lock

# name: (version, what it requires)
PUBLISHED = {
    "fastapi": ("0.141.1", ["starlette<2,>=1", 'orjson; extra == "all"']),
    "starlette": ("1.3.0", ["anyio>=4"]),
    "anyio": ("4.9.0", []),
    "uvicorn": ("0.53.0", ['uvloop>=0.15; sys_platform != "win32" and extra == "standard"', 'colorama; sys_platform == "win32"']),
    "uvloop": ("0.22.0", []),
    "colorama": ("0.4.6", []),
    "cryptography": ("50.0.2", ['cffi>=2; platform_python_implementation != "PyPy"']),
    "cffi": ("2.0.0", []),
    "ui-foundation-backend": ("1.0.0", ["fastapi>=0.141,<0.142"]),
}
PROJECT: dict[str, object] = {
    "requires-python": ">=3.11",
    "dependencies": ["ui-foundation-backend==1.0.0", "fastapi==0.141.1", "uvicorn[standard]==0.53.0"],
    "optional-dependencies": {"push": ["cryptography==50.0.2"], "dev": ["pytest==9.1.1"]},
}
BASE = {"ui-foundation-backend", "fastapi", "starlette", "anyio", "uvicorn", "uvloop", "colorama"}


def requires(name: str) -> list[str] | None:
    return PUBLISHED[name][1] if name in PUBLISHED else None


def lock(names: set[str] = BASE, extras: list[str] | None = None, **versions: str) -> str:
    entries = {name: Entry(versions.get(name, PUBLISHED[name][0]), "", ["sha256:aa"]) for name in names}
    return write_lock(entries, extras or [])


def check(text: str, project: dict[str, object] = PROJECT, installed: dict[str, str] | None = None) -> list[str]:
    venv = {name: version for name, (version, _) in PUBLISHED.items()} if installed is None else installed
    return problems(project, text, requires, venv.get)


def without(names: set[str]) -> dict[str, str]:
    return {name: version for name, (version, _) in PUBLISHED.items() if name not in names}


UNUSED = without({"cryptography", "cffi"})


def test_passes_when_the_lock_answers_the_project() -> None:
    assert check(lock(), installed=UNUSED) == []


def test_names_a_pin_that_moved_without_a_relock() -> None:
    moved = {**PROJECT, "dependencies": ["ui-foundation-backend==1.0.0", "fastapi==0.141.2", "uvicorn[standard]==0.53.0"]}
    assert check(lock(), moved, UNUSED) == ["it has fastapi 0.141.1, and pyproject.toml asks for fastapi==0.141.2"]


def test_names_a_foundation_pin_that_moved() -> None:
    moved = {**PROJECT, "dependencies": ["ui-foundation-backend==1.1.0", "fastapi==0.141.1", "uvicorn[standard]==0.53.0"]}
    assert check(lock(), moved, UNUSED) == [
        "it has ui-foundation-backend 1.0.0, and pyproject.toml asks for ui-foundation-backend==1.1.0"
    ]


def test_names_a_missing_direct_and_indirect_dependency() -> None:
    assert check(lock(BASE - {"fastapi"}), installed=UNUSED)[0].startswith("fastapi is not in it")
    assert check(lock(BASE - {"anyio"}), installed=UNUSED) == ["anyio is not in it, and starlette needs it"]


def test_names_what_only_another_platform_needs() -> None:
    """The same answer on any machine: uvloop on Linux, colorama on Windows."""
    assert check(lock(BASE - {"uvloop"}), installed=UNUSED) == ["uvloop is not in it, and uvicorn needs it"]
    assert check(lock(BASE - {"colorama"}), installed=UNUSED) == ["colorama is not in it, and uvicorn needs it"]


def test_names_an_entry_nothing_needs_and_a_venv_that_differs() -> None:
    assert check(lock(BASE | {"cffi"}), installed={**UNUSED, "cffi": "2.0.0"}) == ["nothing needs cffi, which it has"]
    assert check(lock(), installed={**UNUSED, "anyio": "4.10.0"}) == ["it has anyio 4.9.0, and 4.10.0 is installed"]


def test_an_extra_is_remembered_and_checked() -> None:
    assert check(lock(BASE | {"cryptography", "cffi"}, ["push"])) == []
    assert "cryptography is not in it, and pyproject.toml needs it" in check(lock(BASE, ["push"]), installed=UNUSED)
    assert "no optional-dependencies group 'gone'" in check(lock(BASE, ["gone"]), installed=UNUSED)[0]


def test_an_entry_without_a_hash_is_refused() -> None:
    assert '"six==1.17.0" is not a name==version with a --hash' in check(lock() + "six==1.17.0\n", installed=UNUSED)


def test_an_unpinned_foundation_stays_out_but_its_dependencies_are_held() -> None:
    project = {**PROJECT, "dependencies": ["ui-foundation-backend", "uvicorn[standard]==0.53.0"]}
    names = BASE - {"ui-foundation-backend"}
    assert check(lock(names), project, UNUSED) == []
    assert check(lock(names, starlette="2.0.0"), project, {})[0] == (
        "it has starlette 2.0.0, and fastapi asks for starlette<2,>=1"
    )
    assert check(lock(names - {"fastapi", "starlette", "anyio"}), project, UNUSED) == [
        "anyio is not in it, and starlette needs it",
        "fastapi is not in it, and ui-foundation-backend needs it",
        "starlette is not in it, and fastapi needs it",
    ]


def test_the_file_round_trips() -> None:
    entries = {"uvloop": Entry("0.22.0", 'sys_platform != "win32"', ["sha256:aa", "sha256:bb"])}
    text = write_lock(entries, ["push", "voice"])
    assert 'uvloop==0.22.0 ; sys_platform != "win32" \\\n    --hash=sha256:aa \\\n    --hash=sha256:bb\n' in text
    assert read_lock(text) == (entries, ["push", "voice"], [])
    assert read_lock(text.replace("\n", "\r\n")) == (entries, ["push", "voice"], [])


@pytest.fixture
def index(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, str]]:
    """pip as if on Linux: it never sees what only Windows needs. Returns the constraints of each call."""
    calls: list[dict[str, str]] = []

    def pip(requirements: list[str], constraints: dict[str, str]) -> dict[str, Resolved]:
        calls.append(constraints)
        if constraints.get("starlette") == "0.9.0":
            raise lock_deps.LockError("no such combination")
        needs = lock_deps.walk(requirements, requires, [lock_deps.environments(PROJECT)[0]])
        return {name: Resolved(constraints.get(name, PUBLISHED[name][0]), PUBLISHED[name][1]) for name in needs}

    monkeypatch.setattr(lock_deps, "pip_resolve", pip)
    monkeypatch.setattr(lock_deps, "fetch_hashes", lambda name, version: ["sha256:aa"])
    return calls


def test_writes_every_platforms_needs_with_markers(tmp_path: Path, index: list[dict[str, str]]) -> None:
    path = tmp_path / "lock.txt"
    lock_deps.write(PROJECT, path, None, None, False)
    entries, _, _ = read_lock(path.read_text(encoding="utf-8"))
    assert entries.keys() == BASE
    assert entries["uvloop"].marker == 'sys_platform != "win32"'
    assert entries["colorama"].marker == 'sys_platform == "win32"'
    assert entries["anyio"].marker == ""


def test_a_relock_keeps_versions_and_extras(tmp_path: Path, index: list[dict[str, str]]) -> None:
    path = tmp_path / "lock.txt"
    path.write_text(lock(BASE, ["push"], anyio="4.5.0", fastapi="0.140.0"), encoding="utf-8")
    lock_deps.write(PROJECT, path, None, None, False)
    entries, extras, _ = read_lock(path.read_text(encoding="utf-8"))
    assert (entries["anyio"].version, entries["fastapi"].version, extras) == ("4.5.0", "0.141.1", ["push"])
    assert "cffi" in entries

    lock_deps.write(PROJECT, path, [], None, True)
    entries, extras, _ = read_lock(path.read_text(encoding="utf-8"))
    assert (entries["anyio"].version, extras) == ("4.9.0", [])


def test_a_relock_whose_old_versions_no_longer_fit_takes_new_ones(
    tmp_path: Path, index: list[dict[str, str]], capsys: pytest.CaptureFixture[str]
) -> None:
    path = tmp_path / "lock.txt"
    path.write_text(lock(BASE, starlette="0.9.0"), encoding="utf-8")
    lock_deps.write(PROJECT, path, None, None, False)
    assert read_lock(path.read_text(encoding="utf-8"))[0]["starlette"].version == "1.3.0"
    assert "no longer fit" in capsys.readouterr().err


def test_check_fails_without_a_lock(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    (tmp_path / "pyproject.toml").write_text('[project]\nname = "a"\ndependencies = []\n', encoding="utf-8")
    args = ["--check", "--pyproject", str(tmp_path / "pyproject.toml"), "--lock", str(tmp_path / "lock.txt")]
    assert lock_deps.main(args) == 1
    assert "Write it: python -m" in capsys.readouterr().err
