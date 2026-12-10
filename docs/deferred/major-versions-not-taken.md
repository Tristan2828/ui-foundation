# Major versions not taken

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Major versions not taken** (2026-11-15, 4.121.0 took every minor and patch). npm: react-router 8, msw 3 and @hookform/resolvers 7 are peer dependencies of the package, so moving any is a major of ours, with upgrade steps; @types/node stays on 24 to match the Node line apps run; `cn` 0.5 is a 0.x minor. Python: python-dateutil 4 (`foundation_backend.recurrence` and the shared recurrence fixtures read it)

**Revisit when:** A major brings a fix or feature an app needs, or the 4.x line stops getting fixes. Then one at a time, each in its own 5.0-or-later PR with `docs/consuming.md` steps; dateutil with the recurrence suites (`recurrence-cases.json`, `recurrence-shapes.json`) as its gate
