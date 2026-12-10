# A view's `rule` is single-value filters only, and lasts only while its view does

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A view's `rule` is single-value filters only, and lasts only while its view does** (4.105). A rule can't be a multi filter, and the first hand change clears it even if the reader meant to narrow the view ("Overdue, in the kitchen"); `?view=none` reserves the `view` query parameter on a list with a `defaultView`

**Revisit when:** A reader wants to narrow a computed view, or a list needs a filter named `view`. Then a control for the rule (a chip the reader can remove, kept by hand changes), and a configurable marker name
