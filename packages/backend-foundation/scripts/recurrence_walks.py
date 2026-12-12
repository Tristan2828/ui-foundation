"""Writes the npm package's tests/fixtures/recurrence-walks.json: random
recurrences (every frequency, nth weekdays, month days past a month's
end, WKST, COUNT and UNTIL, every!, zones with DST changes and odd
offsets) and early years, each with its next occurrences as this
package's engine walks them. Both engines' suites check every case, so a
change to either walk that moves an occurrence fails one of them.

Run it from the repo's backend venv only when the walk is meant to
change, then read the diff:

    template/backend/.venv/Scripts/python packages/backend-foundation/scripts/recurrence_walks.py
"""

import json
import random
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from foundation_backend.recurrence import Recurrence, next_after_completion, occurrences

OUT = Path(__file__).resolve().parents[2] / "ui-foundation" / "tests" / "fixtures" / "recurrence-walks.json"
SEED = 5545
RANDOM_CASES = 120
COUNT = 8
ZONES = (
    "America/Chicago",
    "America/New_York",
    "America/Sao_Paulo",
    "Europe/London",
    "Europe/Berlin",
    "Asia/Kolkata",
    "Australia/Lord_Howe",
    "Pacific/Chatham",
    "UTC",
)
DAYS = ("MO", "TU", "WE", "TH", "FR", "SA", "SU")
# Days whose arithmetic is easy to get wrong: years before 100 and 1000,
# a zone's local mean time before 1883, and the last days there are.
EARLY_AND_LATE = (
    ("FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29", "0050-01-01", "UTC", "0049-06-01T00:00:00Z"),
    ("FREQ=MONTHLY;BYMONTHDAY=31", "0099-10-01", "UTC", "0099-10-01T00:00:00Z"),
    ("FREQ=MONTHLY;BYDAY=-1FR", "0001-01-01", "UTC", "0001-01-02T00:00:00Z"),
    ("FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,WE;WKST=SU", "0999-12-01", "UTC", "0999-12-01T00:00:00Z"),
    ("FREQ=DAILY", "1850-01-01", "America/Chicago", "1850-01-01T00:00:00Z"),
    ("FREQ=WEEKLY;BYDAY=MO", "1883-11-15", "America/New_York", "1883-11-15T00:00:00Z"),
    ("FREQ=DAILY", "9999-12-25", "UTC", "9999-12-24T00:00:00Z"),
)


def iso(moment: datetime) -> str:
    # isoformat, not strftime: %Y leaves year 50 unpadded on Linux.
    return moment.astimezone(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def random_recurrence(rnd: random.Random) -> dict[str, Any]:
    freq = rnd.choice(("DAILY", "WEEKLY", "MONTHLY", "YEARLY"))
    parts = [f"FREQ={freq}"]
    if rnd.random() < 0.5:
        parts.append(f"INTERVAL={rnd.randint(1, 14)}")
    if rnd.random() < 0.4:
        parts.append("BYMONTH=" + ",".join(str(month) for month in rnd.sample(range(1, 13), rnd.randint(1, 3))))
    if freq != "WEEKLY" and rnd.random() < 0.4:
        parts.append("BYMONTHDAY=" + ",".join(str(rnd.choice((1, -1)) * rnd.randint(1, 31)) for _ in range(rnd.randint(1, 3))))
    if rnd.random() < 0.5:
        nths = ("", "", "1", "2", "3", "5", "-1", "-2") if freq in ("MONTHLY", "YEARLY") else ("",)
        parts.append("BYDAY=" + ",".join(rnd.choice(nths) + rnd.choice(DAYS) for _ in range(rnd.randint(1, 3))))
    from_completion = rnd.random() < 0.15
    end = rnd.random()
    if end < 0.2 and not from_completion:
        parts.append(f"COUNT={rnd.randint(1, 40)}")
    elif end < 0.35:
        parts.append(f"UNTIL={rnd.randint(2027, 2033)}{rnd.randint(1, 12):02d}{rnd.randint(1, 28):02d}")
    if rnd.random() < 0.3:
        parts.append("WKST=" + rnd.choice(DAYS))
    times = sorted({f"{rnd.choice((0, 1, 2, 3, 9, 12, 23)):02d}:{rnd.choice((0, 30, 59)):02d}" for _ in range(rnd.randint(1, 3))})
    return {
        "rule": ";".join(parts),
        "start": f"{rnd.randint(2020, 2028)}-{rnd.randint(1, 12):02d}-{rnd.randint(1, 28):02d}",
        "times": times,
        "timeZone": rnd.choice(ZONES),
        "fromCompletion": from_completion,
    }


def case(value: dict[str, Any], after: datetime) -> dict[str, Any]:
    recurrence = Recurrence.model_validate(value)
    found: dict[str, Any] = {
        "recurrence": {**value, "rule": recurrence.rule},
        "after": iso(after),
        "next": [iso(each) for each in occurrences(recurrence, after, COUNT)],
    }
    if recurrence.from_completion:
        following = next_after_completion(recurrence, after)
        found["nextAfterDone"] = iso(following) if following else None
    return found


def main() -> None:
    rnd = random.Random(SEED)
    cases: list[dict[str, Any]] = []
    for rule, start, zone, after in EARLY_AND_LATE:
        value = {"rule": rule, "start": start, "times": ["09:00"], "timeZone": zone, "fromCompletion": False}
        cases.append(case(value, datetime.fromisoformat(after.replace("Z", "+00:00"))))
    while len(cases) < len(EARLY_AND_LATE) + RANDOM_CASES:
        value = random_recurrence(rnd)
        try:
            Recurrence.model_validate(value)
        except ValueError:
            continue
        after = datetime(rnd.randint(2019, 2031), rnd.randint(1, 12), rnd.randint(1, 28), rnd.randint(0, 23), rnd.choice((0, 30)), tzinfo=timezone.utc)
        cases.append(case(value, after))
    comment = (
        "Written by packages/backend-foundation/scripts/recurrence_walks.py; both suites check every case "
        "(tests/recurrence.test.ts and packages/backend-foundation/tests/test_recurrence.py). Each case's `next` is the "
        f"first {COUNT} occurrences strictly after `after` (fewer when the rule ends), UTC instants; a fromCompletion "
        "rule's `nextAfterDone` is its next once done at `after`."
    )
    lines = ",\n".join("    " + json.dumps(each, ensure_ascii=False) for each in cases)
    OUT.write_text(f'{{\n  "$comment": {json.dumps(comment)},\n  "cases": [\n{lines}\n  ]\n}}\n', encoding="utf-8", newline="\n")
    print(f"{len(cases)} cases → {OUT}")


if __name__ == "__main__":
    main()
