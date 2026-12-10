# OverviewPage: A Long Tile Value

**The question:** when a money value is too wide for its 170px tile
(`$1,240,330.12` beside a 16rem sidebar), does the tile shrink the full
figure, or show a compact one (`$1.24M`) with the full value in a tooltip
and to a screen reader?

Harness: `Options/overview-long-value` (`npm run harness`, then
`options-overview-long-value--option-<n>-…`). The finance overview's six
parts, as `app-overviewpage--money-values` has them. Screenshots at 1280px
(`<n>-light.png`, `<n>-dark.png`) and 1456px (`<n>-1456-light.png`,
`<n>-1456-dark.png`). Options 2 and 3 show the Retirement tile's tooltip
open.

Measured in these states: at both widths a tile is about 172px, and the
shipped step-down draws `$1,240,330.12` at 21.6px (1280) and 21.3px (1456)
instead of 22px, `3 of 6 collected` at 20px. Nothing is cut.

## 1. Step the Size Down (Shipped in 6.28.0)

- **What it does:** a value wider than its tile steps its font size down
  until it fits, to 70% of the numeric type at most, and is cut only past
  that. A value that fits keeps its size. The exact figure, cents and all.
- **What it costs:** nothing more to build. Values in one row can differ
  in size by a pixel or two, more as figures grow: a value of eight
  figures (`$12,400,330.12`) would sit near the 70% floor. No tooltip,
  since nothing is hidden.

![Option 1, light](overview-long-value/1-light.png)
![Option 1, dark](overview-long-value/1-dark.png)

## 2. A Compact Figure, Always

- **What it does:** money of $100,000 or more shows compact (`$409K`,
  `$1.24M`) in every tile. The full value is the tile's tooltip (hover or
  focus) and its text for a screen reader. Text values (`3 of 6
  collected`) still step down.
- **What it costs:** the tile drops the cents and the exact figure from
  sight on every screen, even a wide one where it would fit. A prop on
  `OverviewPart` (a `fullValue`, or a compact formatter) and the tile as a
  tooltip trigger. The app decides the threshold, or the package fixes
  one.

![Option 2, light](overview-long-value/2-light.png)
![Option 2, dark](overview-long-value/2-dark.png)

## 3. Full Where It Fits, Compact Where It Doesn't

- **What it does:** the tile measures the full figure; while it fits it
  shows whole at full size, and once it doesn't, the compact one shows,
  with the full value in the tooltip and to a screen reader. In these
  states `$408,512.37` fits and `$1,240,330.12` turns compact.
- **What it costs:** the most to build: the part gives both forms (a
  number and a formatter, or two strings), and the tile measures and
  re-measures on resize. A value changes form when the window is resized,
  and two tiles of the same kind can read differently (`$408,512.37`
  beside `$1.24M`).

![Option 3, light](overview-long-value/3-light.png)
![Option 3, dark](overview-long-value/3-dark.png)

## Recommendation

**Option 1, as shipped.** At the widths that prompted this, the step-down
is under 3% (22px to 21.3px), which no one sees, and the tile keeps the
exact figure a finance overview is for. Revisit with option 3 if an app's
values reach eight figures, where the step-down nears its floor.
