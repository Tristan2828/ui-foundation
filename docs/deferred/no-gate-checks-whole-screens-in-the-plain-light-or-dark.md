# No gate checks whole screens in the plain light or dark theme

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**No gate checks whole screens in the plain light or dark theme** (the December 2026 review, read at `57760ee`, "The safety net", R). With `palettes: ['graphite-silver']` the template's a11y spec runs screens only in that palette, though comments say it covers the plain themes. `template/e2e/a11y.spec.ts:29`, `src/testing/index.ts:438-444` at that commit.

**Revisit when:** Next work on the testing entry point or the template's a11y spec. Add the plain themes to the run, or correct the comments
