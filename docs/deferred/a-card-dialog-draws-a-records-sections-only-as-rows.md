# A card dialog draws a record's sections only as rows

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A card dialog draws a record's sections only as rows** (4.98, 8A). `look="card"` is for a few fields and no notes: tabs or long text inside it render in one plain column, untested; the strip is left out (4.105, `cardStrip` keeps it)

**Revisit when:** A tiny record wants a tab or a strip in its card. Then decide whether it's still tiny (the full record dialog) or give the card those parts
