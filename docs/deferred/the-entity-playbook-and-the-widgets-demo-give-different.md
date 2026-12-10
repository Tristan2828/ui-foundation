# The entity playbook and the Widgets demo give different answers in 11 places

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The entity playbook and the Widgets demo give different answers in 11 places.** `add-an-entity.md` says to copy the demo, and the demo does what the playbook rules out: "Create Widget" against "Add <thing>"; a sonner toast against `notify.done`; "Name is required"; hand-assembled `Combobox` parts and a raw `Select` against `ReferenceCombobox`, `ChoiceButtons` and `OptionSelect`; a hand-written sentinel `Select` for an optional single choice. The playbook also disagrees with itself on the view's Edit button, Delete as an `IconAction` or `DeleteAction`, a sub-record editor in a `FieldSet` or a card, a hand-made Actions column or `rowActions`, and `StageCircle` or `StatusMark` for an ordered status. The three example plans lack lines the playbook says to stop and ask about

**Revisit when:** Before the next entity is built from the playbook, or an agent copies the demo and fails the standard. Then settle each with the developer and change the doc or the demo, in a PR that bumps the version
