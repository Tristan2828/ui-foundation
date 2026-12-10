# Pad glyphs in two letter sets only

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Pad glyphs in two letter sets only** (6.21). `PadGlyph` draws Xbox's letters and Nintendo's; a PlayStation pad's shapes (cross, circle, square, triangle) and a diamond that shows the button's place aren't drawn, and a pad of another layout shows the set the app picked

**Revisit when:** An app expects a PlayStation pad, or one app serves pads of several layouts. Then a `playstation` set in `pad-glyph.tsx`'s table, with its shapes as small SVGs, in the Glyphs story
