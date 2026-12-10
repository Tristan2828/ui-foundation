# A table inside a record dialog drops the dialog on its first page, sort or filter change

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A table inside a record dialog drops the dialog on its first page, sort or filter change** (the December 2026 review, read at `57760ee`, "The package: tables, views and editing in place", medium, P). Read from the code, not reproduced: plan step 13 tried and couldn't make it happen. Its likely root is the click-to-edit copy of `EditInPlaceStore`'s "problem, conflict, schema, save" (see the row on the big files).

**Revisit when:** An app puts a URL-state table inside a `RecordDialogRoute` and sees it close, or a browser run reproduces it. Settle it in a browser before fixing
