# `AppShell`'s version entry doesn't show the schema

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`AppShell`'s version entry doesn't show the schema.** `build-info.json` carries `schema` since 4.9 (#149), but the sidebar shows only the commit and PR; showing the revision too needs it in `import.meta.env` and a field on `AppShellVersion`

**Revisit when:** Someone checking a deploy wants the revision on screen rather than in `/build-info.json`
