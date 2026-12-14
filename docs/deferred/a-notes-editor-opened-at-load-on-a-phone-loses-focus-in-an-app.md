# A notes editor opened at load on a phone loses focus in an app

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A notes editor opened at load on a phone loses focus in an app** (found after 6.48.0). An app's phone spec clicked a record's rich-text notes the moment they showed and found the editor unfocused most runs, with no facts rail on a phone (so not the rail's remount, which the same change fixed). The foundation doesn't reproduce it: `e2e/facts-rail-arrives.spec.ts`'s 390px case passes on Desktop Chrome and on Pixel 7 emulation 20 times in 20, and with the editor's chunk held back 600 ms and 1.5 s the held keys land in the editor and it keeps focus. So the editor's load isn't the cause; something in the app's page (a remount, a refetch's loading state, a focus move of its own) is likelier

**Revisit when:** The app drops its spec's wait and the phone case still fails. Then trace what takes focus in the app (a `focusout` listener on the held textarea gives the next element), and bring a fixture here if it's the foundation's
