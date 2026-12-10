# A subscription the browser renews is only noticed on the next send

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A subscription the browser renews is only noticed on the next send.** `push-sw.js` has no `pushsubscriptionchange` handler (4.17): when a browser rotates a subscription (Firefox does, rarely), the old endpoint answers 410 on the next send and is deleted, and the device gets nothing until the person allows reminders again

**Revisit when:** A real device stops getting reminders this way. Then the worker re-subscribes with the old options' key and posts the new subscription itself
