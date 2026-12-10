# A tick sent while a move of the same list is saving can tick the neighbour

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A tick sent while a move of the same list is saving can tick the neighbour.** A quick-action tick (`ChecklistItem` in the template) changes the item *at its position* in the record's latest list; a move or remove from the list edited in place (3.25) is saved before it, so by then a different item may sit there. The list's own changes find their item by content (`locate` in `editable-list.tsx`); the tick doesn't. The window is the move's round trip, and the move's buttons wait while it saves, but the box doesn't

**Revisit when:** Someone reports a tick landing on the wrong item. Then have quick-action ticks find the item the way the list does (by its content at the time of the click), in the template and the playbook's copy of it
