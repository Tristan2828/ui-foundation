# Major versions not taken

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Major versions not taken.** The npm majors each have their own row: [MSW 3](msw-3.md), [@hookform/resolvers 7](hookform-resolvers-7.md), [React Router 8](react-router-8.md), [@types/node 26](types-node-26.md), [TypeScript 7](typescript-7-native-compiler.md). `cn` 0.5 is a 0.x minor. Python: python-dateutil 4 (`foundation_backend.recurrence` and the shared recurrence fixtures read it)

**Revisit when:** a major brings a fix or feature an app needs, or the old line stops getting fixes. Then one at a time, each in its own PR with `docs/consuming.md` steps; dateutil with the recurrence suites (`recurrence-cases.json`, `recurrence-shapes.json`) as its gate
