# `DeleteAction reason` is one optional textarea

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`DeleteAction reason` is one optional textarea** (4.96, #330). No required reason, no other kind of field (a choice of reasons), no second field

**Revisit when:** An app needs a reason it can't remove without, or picks from a list. Then `reason.required` (the button waits for words) or a `reason.options` choice; more than one field stays a `FormDialog`
