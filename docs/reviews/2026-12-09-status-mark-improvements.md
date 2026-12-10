# StatusMark: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Sources: the
package's code (`status-mark.tsx`, `lib/status-kinds.ts`, `option-icon.tsx`,
the facts rail's `status` fact), the conventions (design-language "Status
marks", cell pattern 5 and 19, add-an-entity's status paragraphs), the
harness running (`app/StatusMark`), the template running on its mocks, the
code of the four apps that depend on the package, and similar libraries
(Primer's StateLabel, Ant Design's Badge status dots, Linear's status
icons).

## Summary

The six kinds work: one app sorts 32 status enums into them and never
passes `icon` or `className`. What it writes around StatusMark is the
story. Every enum gets two hand-written maps (kind and word) and a
one-line wrapper component, about 20 of them, and the same maps are fed
again to the select's options, the rail's fact and the edit in place. A
status declared once, giving all of those (I1), would remove most of that.
The kind's icon alone (for a group heading or a menu) has been copied
seven times in the same app (I2). And two of the six kinds, ended and
attention, are a rose and a red about ten degrees of hue apart (I3), so
"stopped, nothing wrong" and "needs a look now" read alike by colour.

## Ideas

### I1. A status declared once: kind, word and every place it's drawn

- **Value:** high. **Effort:** medium. **Confidence:** high. Fable ·
  high (Q1).
- **Track:** structure. The screens: one app's 32 status enums across its
  tables, record headers, facts rails, selects and in-place edits; the
  template's Widget status.
- **What it would do:** for the agent, one table per enum
  (`{ draft: { kind: 'planned', label: 'Draft' }, … }`) gives the mark
  for a value, its kind and word, and the options for `OptionSelect` and
  `ChoiceButtons` with their kinds, so a status is drawn the same in its
  cell, header, rail fact and picker without four lookups at each place.
- **Evidence:** one app: 32 `Record<Enum, StatusKind>` maps, each beside
  a `*_LABELS` map, mostly in a `*-format.ts`; about 20 wrappers whose
  whole body is `<StatusMark kind={MAP[x]}>{LABELS[x]}</StatusMark>`; app
  helpers `statusFact` and `statusEdit`, and three more that take a
  `kinds` map as a parameter. In about 10 places a status-like value is
  still a `Badge`, two of them beside a kind map for the same value (a
  badge in the list, a kind in the rail). The template keeps the same
  pair (`STATUS_KIND`, `WIDGET_STATUS_LABELS`). `STATUS_KIND_LABELS` is
  never used by any app.
- **Where:** `lib/status-kinds.ts` (a builder), StatusMark, and the
  `kind` options of OptionSelect, ChoiceButtons and the facts rail.
- **Contract:** additive (a new export; StatusMark unchanged).
- **Direction:** a typed builder over the app's enum, its result giving
  the mark, the kind and word, and option lists; the playbook's status
  steps use it. Touches several composites' option shapes: see Q1.
- **Outcome:** #540.

### I2. The kind's icon alone, as an export

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: one app's Group By headings and
  menus (seven modules).
- **What it would do:** for the agent, `<StatusIcon kind="paused" />`
  draws the kind's icon in its colour, decorative by default (the words
  beside it name it), with an optional label for where it stands alone.
- **Evidence:** seven copies of the same component in one app, all
  `STATUS_KIND_ICONS[kind]` with `STATUS_KIND_TONES[kind]`, one of them
  commented "a copy of Media's and Reminders'; modules never import each
  other". That app's own docs say an icon-only status fact would be a
  foundation request. The package's `OptionIcon` already draws exactly
  this for an option; it isn't exported for this use.
- **Where:** a new export beside StatusMark (or `OptionIcon` made
  public under a status name).
- **Contract:** additive.
- **Direction:** the same icon and tone StatusMark draws; decorative
  unless given a label, then an `img` with that name.
- **Outcome:** #541.

### I3. Ended and attention apart by colour

- **Value:** medium. **Effort:** small. **Confidence:** medium: settle on
  an options page in both themes and every palette, with a colour-vision
  simulation.
- **Track:** design language.
- **What it would do:** for the person scanning a list, a record that
  stopped with nothing wrong (ended) no longer reads as one that needs a
  look (attention).
- **Evidence:** `--status-ended-text` is rose-700 (light) and rose-400
  (dark); `--destructive-text` is red-700 and red-400. Their hues are
  about ten degrees apart. In the harness's `app/StatusMark` "All kinds"
  in dark on Amber and Periwinkle, "Ended" and "Needs Attention" sit side
  by side in nearly the same colour; only the icons (a slashed ring, a
  triangle) differ. One app maps 13 of its statuses to ended and 4 to
  attention, so ended is the common one.
- **Where:** `theme.css` (`--status-ended-text`, its palette slot),
  design-language "Status marks".
- **Contract:** additive (a token's value).
- **Direction:** needs a look: an ended tone that reads as finished and
  quiet but not grey (the doc rules out grey) and clears 4.5:1, measured
  apart from attention.
- **Outcome:** #542.

### I4. Which kind for the words apps meet

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** design language (the conventions).
- **What it would do:** for the agent sorting a new enum, a table of the
  words that come up (Blocked, Waiting, Scheduled, Failed, Expired,
  Archived, Draft, Closed, Cancelled, Pending approval) with their kind
  and why, and how a worked-out attention (overdue) sits over a stored
  status.
- **Evidence:** design-language gives five examples. The `ended` row says
  "past" while `attention` says "overdue"; the doc says attention is
  "often worked out rather than stored" but shows no pattern for it. One
  app uses attention in 4 of its 32 maps, each a stored value.
- **Where:** design-language "Status marks".
- **Contract:** additive (docs).
- **Direction:** a short table and one paragraph on a computed attention
  (the mark shows attention with the reason as its word; the stored
  status shows in the rail).
- **Outcome:** #543.

### I5. A status's mark icon-only in a narrow column

- **Value:** low. **Effort:** small. **Confidence:** low: settle when a
  table wants a status column narrower than its words.
- **Track:** design language.
- **What it would do:** for the person on a phone or in a dense table,
  the status reads as its icon with the word in a tooltip and to a
  screen reader.
- **Evidence:** the hand-made status dots one app draws with a legend in
  a weekly overview; Linear and similar trackers draw a status as its
  icon alone in a list. No app table asks for it yet.
- **Where:** StatusMark (`iconOnly`), after I2.
- **Contract:** additive.
- **Direction:** the word kept for screen readers and a tooltip; needs a
  look.
- **Outcome:** #544, with I6.

### I6. A legend of the kinds

- **Value:** low. **Effort:** small. **Confidence:** low.
- **Track:** design language.
- **What it would do:** a small row naming each kind an app uses, for a
  board or overview where marks appear without their words.
- **Evidence:** `STATUS_KINDS` is ordered "as a legend lists them", but
  no legend exists; one app hand-makes a legend for its status dots.
- **Where:** a small component beside StatusMark.
- **Contract:** additive.
- **Direction:** only if I5 is built.
- **Outcome:** #544, with I5.

### I7. Retire StatusMark's `icon`

- **Value:** low. **Effort:** small. **Confidence:** medium.
- **Track:** structure. No app passes it.
- **What it would do:** the prop the doc says not to use ("A screen can
  pass `icon` for one place; don't") goes, so an agent can't.
- **Evidence:** `icon` passed 0 times in 31 uses in one app and 2 in the
  template.
- **Where:** `status-mark.tsx`.
- **Contract:** breaking (a removed prop, a major).
- **Direction:** fold into the next major, not one of its own.
- **Outcome:** A `DEFERRED.md` row ("StatusMark's `icon` prop"), for the next major.

## Questions for the Developer

- **Q1. Should one status table feed StatusMark and the pickers' options
  (I1)?** It changes how OptionSelect, ChoiceButtons, `inPlace.select` and
  the facts rail take a status, and the playbook's status steps.
  Recommendation: yes, as an additive builder whose output those
  components already accept (their options keep `kind`), so nothing
  breaks. Fable · high, since it's a change across several composites.

## How This Was Done

- **Harness** (`npm run harness` on :6182): `app/StatusMark` "All kinds"
  in light and dark on Periwinkle, Amber and Silver, at laptop width; the
  record header's mark in `app/EntityView` "Record standard" at 375px.
- **Template** (`vite` on :5182, mocks): the Widget view's header mark
  (edited in place) and the list's status column.
- **Apps:** a sweep of the four apps that depend on the package. One uses
  StatusMark (31 uses in 24 files, `kind` and the word only, 32 kind
  maps, 27 status facts); the template has two; the others have no
  statuses. Counts and patterns only.
- **Libraries:** Primer's StateLabel (a fixed set of states, each with
  its icon and colour), Ant Design's Badge status dot (five states, the
  dot alone or with text), Linear's status icons (the icon carries the
  state). Primer's per-product states (merged, closed as not planned)
  were left out: the six kinds are meant to cover every app.
- **Left out:** the stuck tab bar's status and the ordered-status
  question (both in `DEFERRED.md`).
- **Faults found on the way:**
  - add-an-entity's facts examples (lines 1181 and 1217) write
    `status: STATUS_KINDS[record.status]`. `STATUS_KINDS` is the array of
    the six kinds; the enum's map is the app's own (the template's
    `STATUS_KIND`). Copied, it indexes an array with a string.
  - `status-mark.tsx`'s header table says done and ended are "muted
    text"; they have their own teal and rose tokens.
  - The template's `widget-format.ts` comment says ended is "a muted
    grey"; design-language says neither done nor ended is grey.
