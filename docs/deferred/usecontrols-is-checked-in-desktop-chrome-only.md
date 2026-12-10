# `useControls` is checked in desktop Chrome only

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`useControls` is checked in desktop Chrome only** (6.21). The Gamepad API's `standard` mapping, the first-press rule and a pad press not counting as a click are Chrome's on Windows; Firefox, Safari and phones weren't tried

**Revisit when:** An app is used with a pad in another browser or on a phone. Then try `e2e/controls.spec.ts`'s cases with a real pad there and write what differs into `controls.md`
