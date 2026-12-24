# `useGridFocus` stays beside the TV kit's focus

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`useGridFocus` stays beside the TV kit's focus.** The kit (`/tv`) moves one focus across a whole app; `useGridFocus` moves one across a single grid on a desk screen. Both pick the nearest card with the same function (`nearestItem`), and the older hook wasn't changed or retired

**Revisit when:** Homebase's comics grid moves to the kit. Then check whether anything still uses `useGridFocus`, and retire it in the next major if not
