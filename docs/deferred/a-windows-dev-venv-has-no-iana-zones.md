# A Windows dev venv has no IANA zones

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A Windows dev venv has no IANA zones.** `foundation_backend.recurrence`'s tests use real zones (the DST cases), and `tests/test_recurrence.py` skips itself without a time zone database; CI's Linux has one. `pip install tzdata` in the venv runs them

**Revisit when:** A Windows session misses a recurrence regression that CI then catches. Then `tzdata` in the backend's dev extra (an allowlist addition)
