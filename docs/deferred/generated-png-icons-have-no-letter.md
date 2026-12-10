# Generated PNG icons have no letter

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Generated PNG icons have no letter.** iOS's Home Screen icon must be a PNG, and drawing the name's initial into one needs a font rasteriser (`sharp`, `@resvg/resvg-js`) on neither allowlist, so 4.17's PNGs are the theme colour alone (the SVG has the letter); `pwa({ icon })` takes an app's own, with `smallIcon`, `maskableIcon` and `iconSvg` beside it (4.151). The same rasteriser is what resizing an app's one 512px PNG into the 192 and maskable copies would need, so an app makes those itself

**Revisit when:** Someone wants the generated iOS icon to show the app's initial, or an app can't make its own 192 and maskable PNGs. Then the rasteriser's case in `BLOCKERS.md`
