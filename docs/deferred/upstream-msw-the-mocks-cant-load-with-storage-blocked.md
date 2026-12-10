# Upstream (MSW): the mocks can't load with storage blocked

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Upstream (MSW): the mocks can't load with storage blocked.** MSW 2.15's cookie store calls `localStorage.getItem` unguarded when its module loads (`msw/lib/core/utils/cookieStore.mjs`), so where the browser blocks storage (site data blocked, or every `Storage` call throwing) `import('./mocks/browser')` throws and a mock-mode app never renders. 4.18.2 works around it in the template's `main.tsx` (`swapBlockedLocalStorage`: an in-memory `localStorage` before the mocks load, mock mode only), checked by `e2e/blocked-storage.spec.ts`. Not raised upstream from here

**Revisit when:** An MSW release guards the read (check: drop `swapBlockedLocalStorage()` from `main.tsx` and run `e2e/blocked-storage.spec.ts`). Then remove the workaround and say so in the CHANGELOG
