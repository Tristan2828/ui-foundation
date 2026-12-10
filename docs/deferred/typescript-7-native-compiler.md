# TypeScript 7 (native compiler)

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

TypeScript 7 (native compiler)

**Revisit when:** typescript-eslint, openapi-typescript all support it. TS 7's package exposes no classic JS API, and both are built on that API. The tsconfigs are already TS 7-clean. When revisiting, drop the `openapi-typescript` → `typescript` entry in the `overrides` of the root and template `package.json` once openapi-typescript's own peer range covers the installed TypeScript
