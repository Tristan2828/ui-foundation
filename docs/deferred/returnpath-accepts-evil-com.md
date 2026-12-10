# `returnPath` accepts `/\evil.com`

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`returnPath` accepts `/\evil.com`** (the December 2026 review, read at `57760ee`, "The package: plumbing, auth and hooks", low, V). A browser reads `/\` as `//`, another host. Not reachable today (the path comes from router state only), but the function is exported with a comment promising it's safe.

**Revisit when:** Anything passes a `returnPath` from the URL or from outside the router, or the next change to the login redirect. Refuse a backslash after the first `/`, with a unit test
