# Rich text: dragging a table's rows and columns

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Rich text: dragging a table's rows and columns.** Since 4.62 a grip on a row or a column opens its menu (move up, down, left, right), but it can't be dragged to a new place, and there's no line break inside a cell (GFM can't store one). Column widths came in 4.79, kept as a comment after the table

**Revisit when:** Moving a row several places by the menu is a complaint. Then drag on the grips (Milkdown has `moveRowCommand`/`moveColCommand`)
