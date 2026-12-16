# MSW 3

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**MSW 3** (3.0.0 out 2026-09-28; the repo is on 2.15.0, the package's peer is `^2.15.0`). `msw` is an optional peer of the package (`@tristan2828/ui-foundation/mocks` and `/testing` are built on it) and a devDependency of every app, so moving it is a major of ours with `docs/consuming.md` steps. What 3.0 changes, from its [migration guide](https://mswjs.io/docs/migrations/2.x-to-3.x) and [release notes](https://github.com/mswjs/msw/releases/tag/v3.0.0):
- ESM-only; `engines` is Node `>=22.12.0` (CI's Node 22 is fine at that minor); new peers `typescript >=5.9`, `vite >=6`.
- `http`/`HttpResponse` move to `msw/http` (the root `msw` exports stay for now, to go in the next major); 12 files here import from `msw`.
- `onUnhandledRequest` becomes `onUnhandledFrame` with a `{ frame, defaults }` callback: `src/mocks/start-worker.ts` passes `onUnhandledRequest` to `worker.start`.
- `start()`/`listen()` on a started instance and `stop()` on a stopped one now throw, and `worker.stop()` returns a Promise: `e2e-hooks.ts`, `override.ts` and the tests that start and stop workers.
- In Node, cookies are no longer managed (`request.headers.get('cookie')` is `null`; use the resolver's `cookies` argument): the mock auth handlers and `mock-auth.test.ts` read the session cookie. `setTimeout` is no longer patched, so `delay()` under fake timers needs the timers advanced.
- A `msw/vite` plugin serves the worker script; whether `msw.workerDirectory` and the committed `template/public/mockServiceWorker.js` are still wanted is not in the guide.

**Revisit when:** an app needs something only MSW 3 has, or MSW 2 stops getting fixes (watch its advisories). Then one PR: the package's mocks and tests, the template's worker file, a major version with upgrade steps for apps' own handlers (imports, cookie reads, `onUnhandledFrame`)
