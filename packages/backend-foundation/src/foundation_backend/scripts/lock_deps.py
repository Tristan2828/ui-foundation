"""Lock everything the backend's image installs, indirect dependencies
included, to one version and its hashes:

    cd backend && .venv/Scripts/python -m foundation_backend.scripts.lock_deps
    cd backend && .venv/Scripts/python -m foundation_backend.scripts.lock_deps --check

The first writes requirements-lock.txt from pyproject.toml's `[project]
dependencies` (and the optional groups named with `--extra`, remembered in
the file). The image installs it with `pip install --require-hashes -r`,
so two builds of one commit install the same files. Versions already
locked are kept while they still fit; `--upgrade` takes the newest of
everything pyproject.toml doesn't pin.

`--check` is offline and fails when the lock is stale: a requirement of
pyproject.toml's, or of an installed package's, that it doesn't meet; an
entry nothing needs; or a venv that isn't what the lock says. The
template's backend/scripts/verify.sh runs it.

pip resolves for Linux, whatever machine this runs on. What only some
platforms need (uvloop, not on Windows) carries a marker, so the same
file installs on a developer's machine. Hashes come from PyPI, for every file of a
version, so any platform's wheel is accepted. Needs the dev extra
(`packaging`, through pytest) and pip in the venv.
"""

import argparse
import json
import re
import subprocess
import sys
import tempfile
import tomllib
import urllib.request
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from importlib import metadata
from pathlib import Path

from packaging.requirements import Requirement
from packaging.specifiers import SpecifierSet

from foundation_backend.scripts.check_deps import UNPINNED_ALLOWED, normalize

LOCK = "requirements-lock.txt"
COMMAND = "python -m foundation_backend.scripts.lock_deps"
EXTRAS_LINE = "# Extras:"

# What the lock must install on: sys_platform, and the rest of what a
# marker can ask about it.
PLATFORMS: list[dict[str, str]] = [
    {"sys_platform": "linux", "platform_system": "Linux", "os_name": "posix", "platform_machine": "x86_64"},
    {"sys_platform": "linux", "platform_system": "Linux", "os_name": "posix", "platform_machine": "aarch64"},
    {"sys_platform": "win32", "platform_system": "Windows", "os_name": "nt", "platform_machine": "AMD64"},
    {"sys_platform": "darwin", "platform_system": "Darwin", "os_name": "posix", "platform_machine": "arm64"},
]
PYTHONS = ["3.11", "3.12", "3.13", "3.14"]
# pip resolves for these: the image's platform, whatever this machine is.
PIP_PLATFORMS = [f"manylinux_2_{minor}_x86_64" for minor in (34, 31, 28, 24, 17)] + ["manylinux2014_x86_64"]

Requires = Callable[[str], list[str] | None]


class LockError(Exception):
    pass


@dataclass
class Entry:
    version: str
    marker: str = ""
    hashes: list[str] = field(default_factory=list)


@dataclass
class Need:
    """Why a distribution is in the lock: each requirement naming it, with who asks, and where it applies."""

    requirements: dict[str, str] = field(default_factory=dict)
    platforms: set[str] = field(default_factory=set)


def pins(project: dict[str, object], extras: list[str]) -> list[str]:
    """The requirements the lock covers: the dependencies and the named groups."""
    listed = project.get("dependencies", [])
    found = [str(item) for item in listed] if isinstance(listed, list) else []
    groups = project.get("optional-dependencies", {})
    for extra in extras:
        if not isinstance(groups, dict) or extra not in groups:
            raise LockError(f"pyproject.toml has no optional-dependencies group {extra!r}")
        found += [str(item) for item in groups[extra]]
    return found


def environments(project: dict[str, object]) -> list[dict[str, str]]:
    supported = SpecifierSet(str(project.get("requires-python", "")))
    return [
        {**platform, "python_version": python, "python_full_version": f"{python}.0"}
        for platform in PLATFORMS
        for python in PYTHONS
        if supported.contains(python)
    ]


def walk(roots: list[str], requires: Requires, envs: list[dict[str, str]]) -> dict[str, Need]:
    """Every distribution the roots reach, on any of the environments.
    `requires` gives a distribution's own requirements, None when unknown."""
    needs: dict[str, Need] = {}
    for env in envs:
        seen: set[tuple[str, str]] = set()
        queue = [(root, "pyproject.toml", "") for root in roots]
        while queue:
            text, asker, extra = queue.pop()
            requirement = Requirement(text)
            if requirement.marker and not requirement.marker.evaluate({**env, "extra": extra}):
                continue
            name = normalize(requirement.name)
            need = needs.setdefault(name, Need())
            plain = name
            if requirement.extras:
                plain += f"[{','.join(sorted(requirement.extras))}]"
            need.requirements.setdefault(f"{plain}{requirement.specifier}", asker)
            need.platforms.add(env["sys_platform"])
            for wanted in ("", *requirement.extras):
                if (name, wanted) not in seen:
                    seen.add((name, wanted))
                    queue += [(child, name, wanted) for child in requires(name) or []]
    return needs


def installed_requires(name: str) -> list[str] | None:
    try:
        return metadata.requires(name) or []
    except metadata.PackageNotFoundError:
        return None


def installed_version(name: str) -> str | None:
    try:
        return metadata.version(name)
    except metadata.PackageNotFoundError:
        return None


def local_packages(roots: list[str]) -> set[str]:
    """ui-foundation-backend, where it is unpinned: the ui-foundation repo
    installs it editable, so there is no file on PyPI to lock."""
    parsed = [Requirement(root) for root in roots]
    return {normalize(item.name) for item in parsed if not item.specifier} & UNPINNED_ALLOWED


# ------------------------------------------------------------------ the file


def read_lock(text: str) -> tuple[dict[str, Entry], list[str], list[str]]:
    """The entries by normalized name, the extras it was made with, and any line that isn't an entry."""
    entries: dict[str, Entry] = {}
    extras: list[str] = []
    bad: list[str] = []
    for raw in text.splitlines():
        if raw.startswith(EXTRAS_LINE):
            extras = raw.removeprefix(EXTRAS_LINE).replace(",", " ").split()
    unwrapped = re.sub(r"\\\n", " ", re.sub(r"(?m)^\s*#.*$", "", text.replace("\r\n", "\n")))
    for line in filter(None, map(str.strip, unwrapped.splitlines())):
        requirement, *hashes = re.split(r"\s+--hash=", line)
        match = re.fullmatch(r"([A-Za-z0-9._-]+)==([^\s;]+)\s*(?:;\s*(.+))?", requirement.strip())
        if match is None or not hashes:
            bad.append(requirement.strip())
        else:
            entries[normalize(match[1])] = Entry(match[2], (match[3] or "").strip(), [item.strip() for item in hashes])
    return entries, extras, bad


def write_lock(entries: dict[str, Entry], extras: list[str]) -> str:
    lines = [
        "# Everything the backend's image installs, each at one version with its",
        f"# hashes. Written by `{COMMAND}`",
        "# from pyproject.toml: run it after changing a dependency there, never",
        "# edit this by hand. `npm run verify:backend` fails when it is stale.",
        "#",
        "#   pip install --require-hashes -r requirements-lock.txt",
    ]
    if extras:
        lines += ["#", f"{EXTRAS_LINE} {', '.join(extras)}"]
    for name, entry in sorted(entries.items()):
        marker = f" ; {entry.marker}" if entry.marker else ""
        lines.append(" \\\n    ".join([f"{name}=={entry.version}{marker}", *(f"--hash={item}" for item in entry.hashes)]))
    return "\n".join(lines) + "\n"


def marker_for(platforms: set[str]) -> str:
    every = {platform["sys_platform"] for platform in PLATFORMS}
    if platforms == every:
        return ""
    if len(platforms) > 1:
        return " and ".join(f'sys_platform != "{name}"' for name in sorted(every - platforms))
    return f'sys_platform == "{min(platforms)}"'


# ---------------------------------------------------------------- resolving


@dataclass
class Resolved:
    version: str
    requires: list[str]


def pip_resolve(requirements: list[str], constraints: dict[str, str]) -> dict[str, Resolved]:
    """What pip would install for the requirements on the image's platform."""
    with tempfile.TemporaryDirectory() as folder:
        report = Path(folder) / "report.json"
        constraint_file = Path(folder) / "constraints.txt"
        constraint_file.write_text("".join(f"{k}=={v}\n" for k, v in sorted(constraints.items())), encoding="utf-8")
        command = [sys.executable, "-m", "pip", "install", "--dry-run", "--ignore-installed", "--quiet"]
        command += ["--disable-pip-version-check", "--no-input", "--only-binary=:all:"]
        command += [f"--platform={platform}" for platform in PIP_PLATFORMS]
        command += ["--target", str(Path(folder) / "target"), "--report", str(report), "-c", str(constraint_file)]
        run = subprocess.run([*command, *requirements], capture_output=True, text=True)
        if run.returncode != 0:
            raise LockError(f"pip couldn't resolve the dependencies:\n{run.stderr.strip()}")
        items = json.loads(report.read_text(encoding="utf-8"))["install"]
    return {
        normalize(item["metadata"]["name"]): Resolved(
            item["metadata"]["version"], item["metadata"].get("requires_dist", [])
        )
        for item in items
    }


def resolve(roots: list[str], envs: list[dict[str, str]], constraints: dict[str, str]) -> dict[str, Entry]:
    """The lock's entries, still without hashes. pip evaluates markers for
    the machine it runs on, so each round adds what another platform needs
    as a requirement of its own, until nothing is missing."""
    local = local_packages(roots)
    for name in local:
        if installed_requires(name) is None:
            raise LockError(f"{name} is unpinned and not installed here, so its dependencies aren't known")
    resolved: dict[str, Resolved] = {}

    def requires(name: str) -> list[str] | None:
        if name in local:
            return installed_requires(name)
        return resolved[name].requires if name in resolved else None

    asked: list[str] = []
    while True:
        needs = walk(roots, requires, envs)
        new = [
            text
            for name, need in sorted(needs.items())
            if name not in local
            for text in need.requirements
            if text not in asked and (name not in resolved or not satisfies(resolved[name].version, text))
        ]
        if not new:
            return {
                name: Entry(resolved[name].version, marker_for(need.platforms))
                for name, need in needs.items()
                if name not in local
            }
        asked += new
        resolved = pip_resolve(asked, constraints)


def satisfies(version: str, requirement: str) -> bool:
    return Requirement(requirement).specifier.contains(version, prereleases=True)


def fetch_hashes(name: str, version: str) -> list[str]:
    """Every file PyPI has for the version, so each platform's wheel is accepted."""
    with urllib.request.urlopen(f"https://pypi.org/pypi/{name}/{version}/json", timeout=30) as response:
        files = json.load(response)["urls"]
    return sorted(f"sha256:{file['digests']['sha256']}" for file in files)


def write(project: dict[str, object], lock: Path, extras: list[str] | None, constraint: Path | None, upgrade: bool) -> str:
    old, old_extras, _ = read_lock(lock.read_text(encoding="utf-8")) if lock.exists() else ({}, [], [])
    chosen = sorted(set(old_extras if extras is None else extras))
    roots = pins(project, chosen)
    envs = environments(project)

    if constraint is not None:
        text = constraint.read_text(encoding="utf-8")
        given = dict(re.findall(r"(?m)^([A-Za-z0-9._-]+)==([^\s;\\#]+)", text))
        entries = resolve(roots, envs, {normalize(name): version for name, version in given.items()})
    else:
        # What pyproject.toml pins moves with it; the rest stays where it is.
        direct = {normalize(Requirement(root).name) for root in roots}
        kept = {} if upgrade else {name: entry.version for name, entry in old.items() if name not in direct}
        try:
            entries = resolve(roots, envs, kept)
        except LockError:
            if not kept:
                raise
            print("lock_deps: the locked versions no longer fit together; taking the newest of each", file=sys.stderr)
            entries = resolve(roots, envs, {})

    with ThreadPoolExecutor(8) as pool:
        fetched = list(pool.map(lambda item: fetch_hashes(item[0], item[1].version), entries.items()))
    for (name, entry), hashes in zip(entries.items(), fetched, strict=True):
        entry.hashes = hashes
        if not entry.hashes:
            raise LockError(f"PyPI lists no files for {name} {entry.version}")
    with lock.open("w", encoding="utf-8", newline="\n") as file:
        file.write(write_lock(entries, chosen))
    moved = [
        f"  {name} {old[name].version if name in old else '(new)'} -> {entries[name].version if name in entries else '(gone)'}"
        for name in sorted(old.keys() | entries.keys())
        if name not in old or name not in entries or old[name].version != entries[name].version
    ]
    return "\n".join([f"lock_deps: {lock.name} holds {len(entries)} distributions", *(moved if old else [])])


# ----------------------------------------------------------------- checking


def problems(
    project: dict[str, object],
    text: str,
    requires: Requires = installed_requires,
    version_of: Callable[[str], str | None] = installed_version,
) -> list[str]:
    """What makes the lock stale, one line each; empty when nothing does."""
    entries, extras, bad = read_lock(text)
    found = [f'"{line}" is not a name==version with a --hash' for line in bad]
    try:
        roots = pins(project, extras)
    except LockError as error:
        return [*found, str(error)]
    local = local_packages(roots)
    needs = walk(roots, requires, environments(project))
    for name, need in sorted(needs.items()):
        if name in local:
            continue
        if name not in entries:
            asker = next(iter(need.requirements.values()))
            found.append(f"{name} is not in it, and {asker} needs it")
            continue
        for requirement, asker in need.requirements.items():
            if not satisfies(entries[name].version, requirement):
                found.append(f"it has {name} {entries[name].version}, and {asker} asks for {requirement}")
    for name, entry in sorted(entries.items()):
        version = version_of(name)
        if version is None:
            continue
        if name not in needs:
            found.append(f"nothing needs {name}, which it has")
        elif version != entry.version:
            found.append(f"it has {name} {entry.version}, and {version} is installed")
    return found


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Lock everything the backend's image installs, with hashes.")
    parser.add_argument("--check", action="store_true", help="fail when the lock is stale; writes nothing")
    parser.add_argument("--extra", action="append", help="an optional-dependencies group the image installs too")
    parser.add_argument("--no-extras", action="store_true", help="drop the groups the lock was made with")
    parser.add_argument("--upgrade", action="store_true", help="take the newest of everything not pinned")
    parser.add_argument("--constraint", type=Path, help="take versions from this name==version file")
    parser.add_argument("--pyproject", default="pyproject.toml", type=Path)
    parser.add_argument("--lock", default=LOCK, type=Path)
    args = parser.parse_args(argv)

    project = tomllib.loads(args.pyproject.read_text(encoding="utf-8")).get("project", {})
    if not args.check:
        extras = [] if args.no_extras else args.extra
        try:
            print(write(project, args.lock, extras, args.constraint, args.upgrade))
        except (LockError, OSError) as error:
            print(f"lock_deps: {error}", file=sys.stderr)
            return 1
        return 0

    if not args.lock.exists():
        print(f"lock_deps: no {args.lock} here. Write it: {COMMAND}", file=sys.stderr)
        return 1
    text = args.lock.read_text(encoding="utf-8")
    found = problems(project, text)
    for line in found:
        print(f"lock_deps: {args.lock.name}: {line}", file=sys.stderr)
    if found:
        print(
            f"lock_deps: {args.lock.name} is stale, or the venv is. After changing a dependency: {COMMAND}. "
            f'Then install it: pip install --require-hashes -r {args.lock.name}, and pip install -e ".[dev]".',
            file=sys.stderr,
        )
        return 1
    print(f"lock_deps: {args.lock.name} holds all {len(read_lock(text)[0])} distributions the image installs, with hashes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
