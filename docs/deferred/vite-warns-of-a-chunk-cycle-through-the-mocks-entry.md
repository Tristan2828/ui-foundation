# Vite warns of a chunk cycle through the mocks entry

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Vite warns of a chunk cycle through the mocks entry.** Since Vite 8.4.4 (taken with the 2026-12-15 npm updates), an app's mock-mode build (the template's, and a fresh app's in `consume-test.sh`) prints `[INEFFECTIVE_CHUNK_OPTIMIZATION]`: `avoidRedundantChunkLoads` can't fold modules because of one import cycle, which it traces through `dist/mocks/index.js` re-exporting `dist/mocks/auth.js` and msw's `WebSocketHandler` importing `strict-event-emitter`. A warning only; the build and every gate pass. Vite 8.4.1 didn't print it

**Revisit when:** the warning becomes an error, or someone works on the mocks entry's exports. Then find the cycle's real ends (the warning's suggestion: import from the declaring module instead of through the re-export) and check that the fix doesn't change `@tristan2828/ui-foundation/mocks`' exports
