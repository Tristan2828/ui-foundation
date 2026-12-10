# Nothing stops a spec building axe from `@axe-core/playwright` directly

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Nothing stops a spec building axe from `@axe-core/playwright` directly.** `ARCHITECTURE.md` "Verification" says the package's specs build it from `e2e/axe.ts`, which waits out transitions first; `page-gaps.spec.ts` didn't, and only review found it

**Revisit when:** Another spec imports it directly. Then a `no-restricted-imports` rule for `packages/ui-foundation/e2e/` in the package's ESLint config, with `e2e/axe.ts` exempt, checked by a negative control
