# TypeScript 7 (native compiler)

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**TypeScript 7 (native compiler)** (7.0.0 out 2026-07-08, latest 7.0.2, 7.1 in RC; the repo is on 6.0.3). TS 7's package exposes no classic JS compiler API (`require('typescript')` gives only the version; a new API is planned for 7.1), and three tools here are built on that API: typescript-eslint (8.76.0's peer is `typescript >=4.8.4 <6.1.0`), openapi-typescript (7.13.0's peer is still `^5.x`; the root and template `overrides` already push it onto 6.0) and the package's `tsc -b` declaration build. Microsoft's own advice ([announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)) is to keep 6.0 for API tools and add 7 beside it under an alias. TS 7 also makes 6.0's deprecations hard errors and changes defaults (`types: []`, `rootDir: ./`, `noUncheckedSideEffectImports`); the tsconfigs are already TS 7-clean on the first

**Revisit when:** typescript-eslint and openapi-typescript both support TS 7 (or the 7.1 API). Then drop the `typescript` ignore in `.github/dependabot.yml` and the `openapi-typescript` → `typescript` entry in the `overrides` of the root and template `package.json` once openapi-typescript's own peer range covers the installed TypeScript, and check every tsconfig's `types` list
