# Search's records come from a function only

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Search's records come from a function only.** `AppShell search.findRecords` is the app's own call (its gateway, through TanStack Query); the palette takes no endpoint URL of its own, since a fetch outside `src/api/transport/` breaks the Hard Rules and the result's shape is the app's API (4.87). Recent records are per device and per browser, not per account (cleared on logout)

**Revisit when:** A second app wires search the same way and the mapping repeats, or recent records are wanted across devices
