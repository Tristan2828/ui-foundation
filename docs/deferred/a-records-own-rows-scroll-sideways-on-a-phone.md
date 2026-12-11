# A record's own rows scroll sideways on a phone

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A record's own rows scroll sideways on a phone** (the record sub-tables review, [`reviews/2026-12-11-record-sub-tables.md`](../reviews/2026-12-11-record-sub-tables.md)). `RelatedTable` with `limit={null}` and `add` draws a record's own rows as a table on every width, its cells edited in place, so a phone scrolls it sideways, as homebase's hand-built ones do. `phoneRow` is for rows that open a record (a link per row), and with it the add row isn't drawn

**Revisit when:** homebase moves a record's own rows to `RelatedTable` and wants them on a phone. Then draw options for an editable row on a phone (each row a card whose values are editable values, the add row as a card) and build the pick
