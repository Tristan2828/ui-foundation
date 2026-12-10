# MultiPick: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Sources: the
package's code (`multi-pick.tsx`, the ToggleGroup primitive, its siblings
MultiReference and MultiChoice), the conventions (cell pattern 18,
add-an-entity's `multi` and controls paragraphs), the harness running
(`app/MultiPick` "In Place" and "On A Form"), the template running on its
mocks, the code of the four apps that depend on the package, and similar
libraries (Mantine's Chip.Group, Ant Design's checkable tags, shadcn's
toggle group).

## Summary

MultiPick is a well-used control: one app has 30 of them in 24 files,
many on forms and a few saving each pick in place, and eight with Create.
What apps build around it says where it stops. For a small fixed set
(the days of the week, a reminder's channels) apps skip it and hand-make
toggle chips or checkbox rows, five times across two apps, because
MultiPick always opens with a filter box (I1). Every Create goes through
an app-written hook that turns the app's create dialog into the promise
`onCreate` wants, written twice in one app and once more in the package's
own fixture (I2). And in dark, a picked chip differs from the others by a
fill about 1.2:1 against the page and a 14px tick, so the set's state
doesn't read at a glance (I3).

## Ideas

### I1. No filter box for a few fixed options

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: a routine's days, a reminder's
  delivery channels, an event's weekdays (two apps), and a stores and a
  programs list picked as checkbox rows.
- **What it would do:** for the agent, a set of up to about eight fixed
  options (`filter={false}`, or none shown below a count) is MultiPick
  with the chips alone, so its keyboard, wrapping, order-keeping and
  in-place saving come with it.
- **Evidence:** one app has two multi `ToggleGroup`s of its own inside
  form `Controller`s and two checkbox-row pickers; another hand-writes a
  seven-day `ToggleGroup multiple` with its own order-keeping
  `onValueChange`, on a package version that has had MultiPick since
  long before. The same app's `ChoicePick` wraps MultiPick for its fixed
  enums 13 times. Mantine's Chip.Group and Ant Design's checkable tags
  have no filter box; the chips are the control.
- **Where:** `multi-pick.tsx`, cell pattern 18's small-set paragraph.
- **Contract:** additive (an optional prop).
- **Direction:** the chips alone, Down and Up between them and nothing
  else; the threshold, if it's by count, stays about the box only, never
  about how saving works.
- **Outcome:** #550.

### I2. The bridge from Create to the app's create form

- **Value:** high. **Effort:** small. **Confidence:** high. Fable · high
  (Q1).
- **Track:** structure. The screens: eight Create-enabled MultiPicks and
  three MultiReferences in one app.
- **What it would do:** for the agent, `const create =
  usePickerCreate((name, done) => <NewTagDialog name={name} onDone={done}
  />)` gives `onCreate` and the dialog to render beside the picker, with
  no hand-written promise.
- **Evidence:** one app has two separate `usePickCreate` hooks doing
  this (one shared, one in a module), feeding 8 MultiPicks and 3
  MultiReferences; the package's own `app/MultiPick` fixture writes the
  same bridge (`useNewLabelForm`). Cell pattern 18 describes the promise
  and leaves the code to each app.
- **Where:** a small hook beside the pickers, used by MultiPick,
  MultiReference and ReferenceCombobox's `onCreate`.
- **Contract:** additive (a new export).
- **Direction:** one dialog at a time; resolves with the saved option or
  `null` on a cancel; the playbook's Create paragraph uses it.
- **Outcome:** #551.

### I3. A picked chip reads at a glance in dark

- **Value:** medium. **Effort:** small. **Confidence:** medium: settle
  on an options page in both themes and every palette.
- **Track:** design language.
- **What it would do:** for the person, the picked chips stand out from
  the rest in dark as they do in light.
- **Evidence:** in `app/MultiPick` "On A Form" in dark on Silver at
  375px, a picked chip's fill is `rgb(45 45 45)` on a page of about
  `rgb(26 26 26)` (about 1.2:1), with the same border and text as an
  unpicked one; only the 14px tick tells them apart. In light the picked
  chip is a solid fill. Seen the same on Green in "In Place".
- **Where:** the outline ToggleGroupItem's pressed look as MultiPick
  uses it (`theme.css` or the item's classes), design-language.
- **Contract:** additive (a look).
- **Direction:** needs a look: a pressed fill or border that clears 3:1
  against an unpicked chip in both themes.
- **Outcome:** #552.

### I4. `loading` that apps find

- **Value:** medium. **Effort:** small. **Confidence:** medium.
- **Track:** design language (the conventions and the gates).
- **What it would do:** for the agent, the options' query loading is
  `loading`, which says "Loading…" in a status line, not the empty text.
- **Evidence:** `loading` is passed once in one app's 30 MultiPicks; a
  shared wrapper there instead sets `emptyText={isLoading ? 'Loading
  categories…' : 'No categories yet.'}`. No fixture shows `loading`,
  `emptyText`, `readOnly` or a `limit` below the options' count, and the
  closed-before-the-answer toast has no spec.
- **Where:** cell pattern 18's example, `multi-pick.fixtures.tsx`,
  `e2e/multi-pick.spec.ts`.
- **Contract:** none (docs, fixtures).
- **Direction:** the example passes `loading`; one story of each state.
- **Outcome:** #553, with I6.

### I5. One threshold for "small"

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** design language (the conventions).
- **What it would do:** the agent reads one number for when a set is
  MultiPick's.
- **Evidence:** cell pattern 18 says "up to about 25"; `limit` defaults
  to 30; add-an-entity says "a few dozen records". No doc says what to do
  when a `small` set grows past it.
- **Where:** cell pattern 18, add-an-entity.
- **Contract:** none (docs).
- **Direction:** one figure, and the move to MultiReference when the
  set grows, as a plan change.
- **Outcome:** Not now (the developer passed on it).

### I6. A warning when neither save is given

- **Value:** low. **Effort:** small. **Confidence:** low: settle by
  checking whether any app passes neither outside `readOnly`.
- **Track:** design language (a guardrail).
- **What it would do:** a dev-only warning when a MultiPick that isn't
  `readOnly` has neither `onValueChange` nor `onPick`, whose chips would
  toggle and save nothing.
- **Evidence:** both props are optional and nothing checks them. One
  app's wrapper passes both and lets `onPick` win, a fair use, so a type
  that forbids both would break it.
- **Where:** `multi-pick.tsx`.
- **Contract:** additive (a dev warning, not a type).
- **Direction:** a console warning in development only.
- **Outcome:** #553, with I4.

### I7. Clear all and a picked count

- **Value:** low. **Effort:** small. **Confidence:** low: no app has asked.
- **Track:** structure. No app yet: a set of 20 or more where people
  pick most or none would bring it on.
- **What it would do:** a "Clear" link beside the box and "4 picked" when
  the set is capped behind "Show All".
- **Evidence:** none in the apps; Mantine's and Ant Design's multi
  selects offer a clear.
- **Where:** `multi-pick.tsx`.
- **Contract:** additive.
- **Direction:** in place, Clear saves each removal as any pick does.
- **Outcome:** Not now (the developer passed on it).

## Questions for the Developer

- **Q1. Should the package own the Create-to-form bridge for every picker
  (I2)?** It's a new export shared by MultiPick, MultiReference and
  ReferenceCombobox, and the Create paragraph of cell pattern 18.
  Recommendation: yes; it's small, the app has written it twice and the
  package once. Fable · high, since it spans several pickers.

## How This Was Done

- **Harness** (`npm run harness` on :6182): `app/MultiPick` "In Place"
  (opened from its value, filtered, Create offered, then Down, Right,
  Right and Space to remove a pick, saved and counted) and "On A Form",
  at laptop width and 375px, light and dark, on Periwinkle, Green and
  Silver; the pressed chip's colours read from the page.
- **Template** (`vite` on :5182, mocks): no MultiPick (Tags is free text,
  Extra Categories is a MultiReference); already a `DEFERRED.md` row.
- **Apps:** a sweep of the four apps that depend on the package. One
  uses MultiPick (30 in 24 files; `limit` and `className` never passed,
  `onCreate` 8, `onPick` 4, `loading` 1); one hand-makes a weekday
  picker; one has no pickers. Counts and patterns only.
- **Libraries:** Mantine's Chip.Group (`multiple`, chips as the whole
  control), Ant Design's checkable tags and Select's clear, shadcn's
  ToggleGroup (the primitive). Their tag-input with free typing was left
  out: Create covers it.
- **Left out, already queued:** an `inPlace` preset for a small set, the
  template's MultiPick example, and the other pickers' silent failed
  Create (`DEFERRED.md`).
- **Faults found on the way:** add-an-entity's badges example (line
  1245) gives MultiPick `value={props.value} onValueChange={props.onChange}`
  inside `editInPlace`, the drafted shape; cell pattern 18 says in place
  it takes the record's value and `onPick`, and that `props.value` never
  moves. Two fixtures (`fact-badge-tones`, `page-gaps`) use the drafted
  shape too, untested.
