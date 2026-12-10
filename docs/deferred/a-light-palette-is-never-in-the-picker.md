# A light palette is never in the picker

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A light palette is never in the picker** (4.92's `palm-lcd`). `LIGHT_PALETTES` are opt-in by name, the developer's choice: `palettePicker` offers the four dark ones and is ignored beside a light one, so no device can move between Palm LCD and a dark palette. Its cards are the page's own green, as on the device

**Revisit when:** An app wants to offer a light palette beside dark ones, or Palm LCD's cards need to stand off the page. Then the picker's list per app (`palettePicker={[...]}`), switching the forced theme with the pick; or a `--palette-palm-lcd-panel` of its own, measured as the rest are
