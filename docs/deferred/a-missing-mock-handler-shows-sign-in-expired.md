# A missing mock handler shows "Sign-in expired"

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A missing mock handler shows "Sign-in expired"** (the December 2026 review, read at `57760ee`, low, R). With `onUnhandledRequest: 'bypass'` the request reaches the dev server, whose SPA fallback answers HTML, which reads as a lost session. It misleads the agent building the app, who looks at auth instead of the missing handler.

**Revisit when:** An agent loses time to it again, or the next change to the mock setup. Warn (or fail in tests) on an unhandled `/api` request
