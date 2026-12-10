# A table under a folded heading can fail axe's scrollable-region-focusable

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A table under a folded heading can fail axe's scrollable-region-focusable** (found in 6.4.0). In `<Markdown>` with a `foldKey`, a table in a folded section sits in a `hidden="until-found"` table container; on CI, axe once flagged that container as a scrollable region with no keyboard access (`app-printnotes--note`, while the editor was still loading and `<Markdown>` stood in for it). It didn't happen locally. The story's table was moved out of its folded section rather than fixed in this release

**Revisit when:** A real app's axe run or a story hits it again. Then make `prose-table` skip its tab stop and scroll measuring while its container is `hidden`, or check with the container open, and add a story with a table in a folded section to the axe runs
