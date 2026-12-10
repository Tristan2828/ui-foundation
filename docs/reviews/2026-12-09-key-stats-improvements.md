# KeyStats: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Sources: the
package's code (`key-stats.tsx`, EntityView's `strip`, OverviewPage's
`stats`, `fact-extras.tsx`), the conventions (design-language "Key numbers
on a record", add-an-entity's strip paragraphs), the harness running
(EntityView's strip stories), the template running on its mocks, the code
of the four apps that depend on the package, and similar libraries (Ant
Design's Statistic, Chakra UI's Stat, the shadcn dashboard blocks).

## Summary

KeyStats does its one job well and apps use it a lot: one app has 41
record views with a strip, about 120 figures in all, and none overrides
its look. What costs them is around it. Every strip value that's edited in
place goes through an app-written wrapper (59 uses in 21 files) because a
stat can't take an `edit` the way a rail fact can: that's the biggest
saving (I1). The strip also appears from nowhere when the record loads,
since the record's skeleton has no place for it (I2), and on a phone four
figures wrap three-and-one (I3). The rest is small: the figures already
set tabular numbers, which apps wrap by hand anyway; a figure has no tone;
the template shows no strip at all.

## Ideas

### I1. A stat takes `edit`, as a rail fact does

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screen: one app's 41 record views, whose
  strips are edited in place.
- **What it would do:** for the agent building a record view, a strip
  value edited in place becomes `{ label, value, edit }`, the same shape
  as a rail fact's, and KeyStats draws the inline `EditableValue` and the
  empty dash itself. Today each app writes a `StripValue` wrapper
  (`isEmptyValue` → `EmptyText`, else `EditableValue layout="inline"`) and
  puts it in every stat's `value`.
- **Evidence:** one app: a `StripValue` component with 59 uses in 21
  files, 33 of them passing `edit`, its header saying it exists so the
  empty value reads "Not set" and the pencil keeps its room. The rail's
  facts already take `edit?: EditInPlace` (`entity-view-facts.tsx:169`),
  so the playbook teaches two shapes for the same record's values.
- **Where:** `key-stats.tsx` (`KeyStat.edit`), add-an-entity's strip
  paragraph, a fixture.
- **Contract:** additive (a new optional field on `KeyStat`).
- **Direction:** a stat with `edit` renders as a rail fact's value does,
  inline, with `emptyLabel` as its empty text; `value` stays for a stat
  that isn't edited. The playbook's strip example uses it.
- **Outcome:** #537.

### I2. The strip in the record's loading skeleton

- **Value:** medium. **Effort:** small. **Confidence:** medium: settle by
  measuring the jump on a record with a strip under a throttled network.
- **Track:** structure. The screen: the same 41 record views.
- **What it would do:** for the person opening a record, the page's
  sections stop jumping down by a strip's height (about 70px) when the
  record arrives. The view knows its strip's labels before the record
  does; only the figures wait.
- **Evidence:** `EntityViewSkeleton` (`entity-view.tsx:666-700`) has no
  strip, while its own comment says the skeleton is there "so nothing
  jumps when it loads". Every app strip is `strip={record && <Strip />}`,
  so EntityView can't tell a strip is coming. No doc says what a strip
  shows while it loads; a strip fed by a second query has nothing either
  (the app uses an `emptyLabel` of its own meanwhile, which reads as a
  real empty).
- **Where:** EntityView (a skeleton strip when told how many figures),
  KeyStats (a `loading` look: the labels with a bar for each value).
- **Contract:** additive (an optional prop on each).
- **Direction:** the skeleton reserves the strip's box; a strip whose own
  query is out shows its labels with placeholder bars, never the empty
  dash.
- **Outcome:** #538.

### I3. An even layout on a phone

- **Value:** medium. **Effort:** small. **Confidence:** medium: settle on
  an options page against three, four and five figures.
- **Track:** design language.
- **What it would do:** for the person on a phone, the figures fall into
  even columns (two, or three when they're short) instead of wrapping
  ragged.
- **Evidence:** the harness's `app/EntityView` "Record standard" at
  375px, dark, Amber: four figures wrap three over one, the last one
  alone on its row; "Record extras" puts one figure with a hint on a row
  of its own and two under it. The app's strips hold one to five figures.
- **Where:** `key-stats.tsx`, design-language "Key numbers on a record".
- **Contract:** additive (a look change only).
- **Direction:** needs a look: a grid at phone width, the box still as
  wide as its figures on a laptop.
- **Outcome:** Not now (the developer passed on it).

### I4. Say that the strip already sets tabular figures, and what `value` takes

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** design language (the conventions).
- **What it would do:** for the agent, a strip value is the formatted
  text (`formatMoney(x)`, `formatDay(d)`, a count) with nothing around
  it. The `<dd>` already has `tabular-nums`; the docs don't say so.
- **Evidence:** the app's strip files hold 56 hand-written
  `tabular-nums` spans around their figures, every one redundant. The
  fixtures pass both `'12'` and `2`, and no doc says which.
- **Where:** design-language "Key numbers on a record", add-an-entity's
  strip paragraph.
- **Contract:** additive (docs only).
- **Direction:** one line in each: the figure is the cell's formatted
  value; the strip sets the type and the tabular numbers.
- **Outcome:** #539.

### I5. A figure's tone

- **Value:** low. **Effort:** small. **Confidence:** low: settle when a
  second screen wants a figure in a tone.
- **Track:** design language.
- **What it would do:** for the person reading a strip, a figure that's
  wrong (over budget, overdue) reads in the warning or destructive text
  colour, with its word saying why.
- **Evidence:** one app hand-rolls a figure card with a tone of its own
  beside a table, instead of a strip; Ant Design's Statistic and Chakra's
  Stat both colour a figure and add an up or down marker, which the
  apps' screens don't show yet.
- **Where:** `key-stats.tsx`, design-language.
- **Contract:** additive (`tone` on `KeyStat`).
- **Direction:** the `*-text` tokens only, never colour alone (the hint
  or the word says it). Needs a look.
- **Outcome:** Not now (the developer passed on it).

### I6. KeyStats off a record: a page's headline figures

- **Value:** low. **Effort:** small. **Confidence:** low: settle by
  asking whether those screens should be strips.
- **Track:** structure. The screens: three of one app's pages that show
  figures with no record (a projection, a budget's totals, one headline
  total).
- **What it would do:** the agent reaches for KeyStats for a page's
  figures, not only a record's, or the playbook says when a figure is a
  headline instead.
- **Evidence:** three hand-made label-over-figure components in one app
  (a `Stat`, a `Figure` in a `Card`, a lone `type-numeric` total), and one
  page-level `KeyStats` already in use there. OverviewPage's `stats` is a
  strip too.
- **Where:** design-language "Key numbers on a record" (renamed or
  widened), maybe a `size` for one large headline figure.
- **Contract:** additive.
- **Direction:** the doc says a page's few figures are a strip too; a
  single headline figure gets a look of its own if wanted (needs a look).
- **Outcome:** Not now (the developer passed on it).

### I7. A strip in the template's Widget view

- **Value:** low. **Effort:** small. **Confidence:** medium: settle by
  watching whether a Fresh UI Build gets a strip right from the playbook
  alone.
- **Track:** structure. The screen: the template's Widget view (the demo
  every new app copies).
- **What it would do:** for the agent copying the demo, a worked strip:
  three figures, one edited in place, one empty.
- **Evidence:** the template has no `strip=` anywhere; the only examples
  are the package's EntityView stories.
- **Where:** the template (`widget-view.tsx`) with its spec.
- **Contract:** additive (template only).
- **Direction:** after I1, so the demo shows the shape apps should copy.
- **Outcome:** Not now (the developer passed on it).

### I8. KeyStats' own fixture

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** design language (the gates).
- **What it would do:** the axe, token and glyph checks measure the strip
  in the states no story shows: one figure, a long label and value, a
  numeric value, `width="full"`, a hint with `info`, phone width.
- **Evidence:** there is no `key-stats.fixtures.tsx`; the strip is seen
  only inside EntityView, OverviewPage and RecordDialog stories.
- **Where:** `key-stats.fixtures.tsx`.
- **Contract:** none (gates).
- **Direction:** one story of every state, in both themes.
- **Outcome:** Not now (the developer passed on it).

### I9. A check for "three to five"

- **Value:** low. **Effort:** small. **Confidence:** low: no app breaks
  the rule today (its strips hold one to five).
- **Track:** design language (a guardrail).
- **What it would do:** a dev-only warning when a strip has more than
  five figures, or a figure with an icon and no label.
- **Evidence:** both rules live only in prose (design-language "Three to
  five", "Never an icon alone in the strip").
- **Where:** `key-stats.tsx`.
- **Contract:** additive.
- **Direction:** a console warning in development, nothing in a build.
- **Outcome:** Not now (the developer passed on it).

## Questions for the Developer

- **Q1. Should a strip figure and a rail fact be one shape?** I1 gives a
  stat `edit`; a stat already borrows a fact's `info` and `action`
  (`fact-extras.tsx`). Going further (one `RecordValue` type for both,
  the strip and the rail drawing it two ways) would change EntityView,
  KeyStats and the facts rail together. Recommendation: not now. Take I1,
  and revisit if an app moves values between its strip and its rail
  often. Fable · high if taken up.

## How This Was Done

- **Harness** (`npm run harness` on :6182): `app/EntityView` "Record
  standard" and "Record extras" at laptop width and at 375px, light and
  dark, on Silver, Amber and Periwinkle; the strip's `info` and `action`
  reached by keyboard.
- **Template** (`vite` on :5182, mocks): the Widget view, which has no
  strip.
- **Apps:** a sweep of the four apps that depend on the package. Only one
  uses KeyStats (42 uses in 42 files, 41 of them a record view's strip;
  `stats` is the only prop ever passed; `info` and `action` are never
  used, `hint` twice). The others have no record strips. Counts and
  patterns only.
- **Libraries:** Ant Design's Statistic (a prefix and suffix, decimal
  precision, a loading placeholder, a coloured trend), Chakra UI's Stat
  (help text and up or down indicators), the shadcn dashboard blocks (a
  figure with its change since last period). The trend markers were left
  out: no app screen shows a change over time in a strip.
- **Left out:** the record's not-found and error states (EntityView's, in
  the ErrorState review); anything already queued in `DEFERRED.md` (the
  strip's chevron on a phone, the stuck bar).
- **Faults found on the way:** none in KeyStats itself.
