# The entity playbook disagrees with itself, and with the Widgets demo, in 4 places

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The entity playbook disagrees with itself, and with the Widgets demo, in 4 places.** `add-an-entity.md` gives two answers for each, and the demo follows one: the view's Edit button (an Edit `Button` in `actions` under "The view", "never Edit" under "The record view"; the demo has Edit); a sub-record editor in a `FieldSet` ("Sub-records") or a card of its own ("Forms"; the demo uses `FieldSet`); a table with no row actions (step 6, cell pattern 16) or `rowActions` (the list page standard, cell pattern 25; the demo has none); and `StatusMark` or `StageCircle` for an ordered status (the demo's draft, active, archived is a `StatusMark`). The other seven of the eleven first listed here are settled: the demo's words, toast, messages and controls now follow the playbook, the playbook's Delete and optional-choice lines match what the package does, and the Widget plan says how its list opens a record.

**Revisit when:** Before the next entity is built from the playbook, or an agent copies the demo and fails the standard. Then settle each with the developer and change the doc or the demo, in a PR that bumps the version
