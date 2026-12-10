# A fact has one action, and the record's status is a flag on a fact

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A fact has one action, and the record's status is a flag on a fact** (4.115). `action` is a single small button under the value; the status is the fact marked `recordStatus`, with no `status` prop of the rail's own and no warning when two are marked (the first wins)

**Revisit when:** An app needs two actions under one fact, or marks the status twice by mistake. Then an `actions` list (or a menu), or a dev warning
