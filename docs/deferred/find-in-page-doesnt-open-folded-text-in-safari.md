# Find in page doesn't open folded text in Safari

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Find in page doesn't open folded text in Safari** (5.0.1). A folded section is `hidden="until-found"` with a `beforematch` that opens its headings, in `<Markdown>` and the editor (Chromium, and Firefox 139 on, which is untested here). Safari has no `until-found` and treats it as `hidden`, so its find skips folded text, as before. React 19.3 writes `hidden` as a boolean, so `<Markdown>` sets the value in a layout effect

**Revisit when:** Someone on Safari misses a folded match, or React writes `hidden="until-found"` itself. Then drop the layout effect for the plain prop; for the browsers, nothing to do in the package until they ship it
