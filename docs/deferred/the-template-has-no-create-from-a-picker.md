# The template has no Create from a picker

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The template has no Create from a picker** (4.88's `onCreate`). Its reference is the package's `app/FormControls` stories and cell pattern 18's `reference` paragraph; WidgetCategory has no create in the template's contract, so the Widget form's Category can't offer it

**Revisit when:** A Fresh UI Build of a plan with a reference to a creatable entity goes wrong, or an app's create form for a referenced entity is the second of its kind. Then POST `/widget-categories` in the template's contract, mocks and backend, and Category's combobox on `ReferenceCombobox` with `onCreate` and its spec
