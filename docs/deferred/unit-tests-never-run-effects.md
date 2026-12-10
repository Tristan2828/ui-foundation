# Unit tests never run effects

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Unit tests never run effects** (the December 2026 review, read at `57760ee`, "The safety net", R). `vitest.config.ts` runs in node and components render with `renderToStaticMarkup`, so a `useEffect` is never called in a unit test; only the browser specs cover effects.

**Revisit when:** A bug in an effect gets past the unit tests. A DOM environment for component tests would be a new dev dependency (the allowlist)
