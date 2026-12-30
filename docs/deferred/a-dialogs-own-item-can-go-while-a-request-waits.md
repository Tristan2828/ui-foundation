# A dialog's own item can go while a request waits

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A dialog's own item can go while a request waits.** A `request()` made while a trap is open belongs to that trap, since the engine can't tell one for the page behind from one for the trap's next step. So if the page behind asks, and then the focused item of an open dialog (or a menu's, on the same menu page) leaves, nothing in it is focused until a direction is pressed. `ActionMenu` enters a new page of its own itself. Placing focus on a neighbour instead, in every trap, would let a press land on the wrong button while a dialog's own next step loads

**Revisit when:** A dialog on a couch screen drops an item while the page behind it asks for focus
