# A checklist is clicked, not typed

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A checklist is clicked, not typed** (the ListEditor review, [`reviews/2026-12-09-list-editor-improvements.md`](../reviews/2026-12-09-list-editor-improvements.md) I5). In a ListEditor of one text field (the template's Widget checklist, homebase's task checklist), each item is type, click Add, type; Enter doesn't add the next item, Backspace in an empty one doesn't remove it, and pasting several lines makes one item

**Revisit when:** Someone types a checklist and asks for Enter, or an app adds its own key handling around a ListEditor. Then an opt-in `quickEntry` for items of one text field: Enter adds an item after and focuses it, Backspace in an empty item removes it and focuses the one before, a paste of several lines makes an item of each (through `insert`, or #570's hook); Enter's meaning in a form without it doesn't change
