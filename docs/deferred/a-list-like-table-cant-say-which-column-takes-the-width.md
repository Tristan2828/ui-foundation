# A list-like table can't say which column takes the width

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A list-like table can't say which column takes the width.** `header={false}` tables (4.8) look best with the thumbnail inside the title's cell, because `DataTable` has no column width (its column meta is `align`, `clip`, `maxWidth`, `wrap` and `label`) and the table shares spare width across columns

**Revisit when:** A real list needs a separate narrow column (a checkbox, an avatar). Then a `meta.width` (`'min'`, the cell as narrow as its content)
