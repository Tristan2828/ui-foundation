"""Hold the repo's backend venv to requirements-lock.txt: every installed
distribution is in the lock at the locked version. Editable installs (this
package and the template's backend) and pip's own tooling are left out.
A lock entry that isn't installed is fine: some are for one platform only.

    python scripts/check_lock.py [--lock requirements-lock.txt]

Run by scripts/verify.sh, so by the root's `npm run verify:backend` and CI.
"""

import argparse
import json
import re
import sys
from importlib import metadata
from pathlib import Path

TOOLING = {"pip", "setuptools", "wheel"}
PIN = re.compile(r"^([A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?)==(\S+)$")


def normalize(name: str) -> str:
    """PEP 503's name: case and runs of `-`, `_` and `.` don't matter."""
    return re.sub(r"[-_.]+", "-", name).lower()


def read_lock(text: str) -> tuple[dict[str, str], list[str]]:
    """The lock's pins by normalized name, and any line that isn't one."""
    pins: dict[str, str] = {}
    bad: list[str] = []
    for raw in text.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line:
            continue
        match = PIN.match(line)
        if match is None:
            bad.append(line)
        else:
            pins[normalize(match.group(1))] = match.group(2)
    return pins, bad


def editable(dist: metadata.Distribution) -> bool:
    direct_url = dist.read_text("direct_url.json")
    if not direct_url:
        return False
    info = json.loads(direct_url).get("dir_info", {})
    return bool(info.get("editable"))


def problems(pins: dict[str, str], installed: dict[str, str]) -> list[str]:
    found: list[str] = []
    for name, version in sorted(installed.items()):
        if name not in pins:
            found.append(f"{name} {version} is installed but not in the lock")
        elif pins[name] != version:
            found.append(f"{name} is {version}, the lock says {pins[name]}")
    return found


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0] if __doc__ else None)
    parser.add_argument("--lock", default=Path(__file__).resolve().parent.parent / "requirements-lock.txt", type=Path)
    args = parser.parse_args(argv)

    pins, bad = read_lock(args.lock.read_text(encoding="utf-8"))
    dists = list(metadata.distributions())
    # An editable install can show up twice (its dist-info and the
    # egg-info in its source tree), only one of them saying it's editable.
    skip = TOOLING | {normalize(dist.metadata["Name"]) for dist in dists if editable(dist)}
    installed = {
        normalize(dist.metadata["Name"]): dist.version
        for dist in dists
        if normalize(dist.metadata["Name"]) not in skip
    }

    found = [f'"{line}" is not a name==version pin' for line in bad] + problems(pins, installed)
    for line in found:
        print(f"check_lock: {line}", file=sys.stderr)
    if found:
        print(
            f"check_lock: the venv doesn't match {args.lock.name}. Reinstall with it as constraints "
            "(its header has the command), or, if a dependency changed on purpose, update the lock as its header says.",
            file=sys.stderr,
        )
        return 1
    print(f"check_lock: all {len(installed)} installed distributions match {args.lock.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
