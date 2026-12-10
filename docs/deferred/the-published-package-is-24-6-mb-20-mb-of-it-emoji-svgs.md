# The published package is 24.6 MB, 20 MB of it emoji SVGs

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The published package is 24.6 MB, 20 MB of it emoji SVGs** (the December 2026 review, read at `57760ee`, "Repo health"). 2,640 files. They load lazily and stay out of an app's main bundle, so it costs install time and disk, not page weight.

**Revisit when:** An install's size or time is a problem (CI, a cloud session), or the emoji picker is next worked on. A sprite or a font, or the SVGs fetched on use
