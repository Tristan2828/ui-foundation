# `EditableValue` is `layout="block"` by default, though nearly every use is inline

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`EditableValue` is `layout="block"` by default, though nearly every use is inline** (the EditableValue review, [`reviews/2026-12-09-editable-value-improvements.md`](../reviews/2026-12-09-editable-value-improvements.md) Q1). Homebase passes `layout="inline"` on 54 of its 55, and quick-jot's three sit inline; changing the default changes the shape of every value an app didn't mark

**Revisit when:** The next major, for any reason. Then `inline` by default, with the upgrade step "pass `layout="block"` where you relied on the default"
