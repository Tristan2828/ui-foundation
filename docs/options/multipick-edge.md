# MultiPick: The Picked Chip's Edge

**The question:** how should a picked MultiPick chip stand apart from an
unpicked one: keep the foreground edge it shipped with, or another look?

The page is `Options/multipick-edge` in the package's harness
(`story.html?id=options-multipick-edge--option-<n>&palette=graphite-<name>`).
Each option draws a record's ten labels (each with its category glyph,
four picked) and a week's meeting days (no glyphs, three picked), as
MultiPick draws its chips; only the chip's classes change, and the chips
still toggle. Pictures: `multipick-edge/<n>-default-light.png` and
`multipick-edge/<n>-<palette>-dark.png` for Periwinkle, Amber, Silver and
Green.

"Edge to edge" is a picked chip's edge against an unpicked one's, the
difference a glance has to catch; 3:1 is the bar. The greys are shared,
so options 1 and 4 measure the same in every palette.

## Option 1: A Foreground Edge (Recommended, As It Ships)

- **Changes:** nothing: an unpicked chip has the soft line (`--border`),
  a picked one the foreground colour, the muted fill and a tick.
- **Contrast:** edge to edge 15.72 in light, 8.43 in every palette. A
  picked edge 19.8 on the card in light, 13.35 in every palette; words
  on the picked fill 18.16 / 11.55; glyphs on the picked fill 3.68 or
  more in light, 3.9 or more in every palette.
- **Costs:** nothing to build. Neutral: it doesn't show the palette's
  colour.
- **Why recommended:** the only coloured look that clears 3:1 edge to
  edge in every palette is the shipped one; it needs no glyph re-check,
  and it already has a check (`fixtures-visual.spec.ts`).

## Option 2: A Theme-Colour Edge and Wash

- **Changes:** a picked chip has the primary edge and a 15% (20% in
  dark) wash of it; unpicked as shipped.
- **Contrast:** edge to edge 14.23 in light, 6.07 under Silver, 3.11
  under Green, and **2.73 under Periwinkle and 2.80 under Amber**, under
  3:1. Words on the wash 8.27 or more; glyphs on the wash 2.92 or more in
  light, 2.79 or more under Silver (some under 3:1).
- **Costs:** one class change, plus a darker wash or a second cue on
  Periwinkle and Amber to clear 3:1, and the glyph check again.

## Option 3: A Solid Theme-Colour Fill

- **Changes:** a picked chip filled with the primary, its words and tick
  in the primary's own text colour; the category glyph keeps its colour.
- **Contrast:** fill on the card 17.93 in light, 4.32 to 9.61 in the
  palettes; words on the fill 17.18 / 5.28 or more. **Glyphs on the fill
  1.02 to 2.46 in every palette** and 2.34 or more in light: the label
  colours vanish on it.
- **Costs:** the glyphs need a white or on-accent version on a picked
  chip (losing the label's colour), and a 3:1 check per palette. The
  loudest look: a set of picks becomes a row of buttons.

## Option 4: An Edge Only When Picked

- **Changes:** an unpicked chip has no edge and muted words; a picked one
  the foreground edge, foreground words, the muted fill and a tick.
- **Contrast:** edge to edge 19.8 in light, 13.35 in every palette;
  unpicked words 4.74 in light, 6.69 in every palette.
- **Costs:** one class change. An unpicked chip no longer looks like a
  control, so a set with nothing picked reads as plain words, and the
  chips' size and spacing are hard to see.
