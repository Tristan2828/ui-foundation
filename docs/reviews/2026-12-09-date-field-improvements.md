# DateField: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Covers `DateField`,
with `DateChoices` and `RecurrenceField`. Drawn from the package's code
(`date-field.tsx`, `date-choices.tsx`, `recurrence-field.tsx`), the
conventions (`add-an-entity.md` "A date" and "A recurrence",
`design-language.md` quick picks, `reminders.md`), the fixtures harness
running, the three apps' code and the template, and similar apps and
libraries (Mantine Dates, MUI X Date and Time Pickers, Google Calendar,
Todoist).

## Summary

DateField is the one date control in homebase (34 uses) and palm-datebook
(2). Typing a day, the calendar and the quick picks all work at phone
width. What the apps build next to it is the part the package doesn't
have:

- **A time.** palm-datebook's event start and end, homebase's routine
  time and a chat session's moment are all raw `<input type="time">` or
  `datetime-local` (I1).
- **A pick of weekdays.** homebase's routines and training and palm's
  weekly repeat each draw their own row of seven toggles (I2).
- **Quick picks.** Nobody passes `quickPicks`, though homebase has due,
  review and start days that the design language says should have them
  (I3).
- **Raw date inputs.** Seven still slip in where DateField or FilterDate
  belongs, and a lint rule would catch them (I4).

## Ideas

### I1. A Time Field

- **Value:** high. **Effort:** medium. **Confidence:** high.
- **Track:** structure. palm-datebook's event form and homebase's
  routines need it.
- **What it would do:** for the person, a time typed or picked the way a
  day is ("9", "9:30 pm", a short list of times), in the app's look, in
  place of the browser's time input. That input looks and behaves
  differently on each browser and phone. For the agent, a time value
  (`'HH:MM'` or `''`) that works in a form and edited in place, and a
  day with a time when a moment is needed.
- **Evidence:**
  - palm-datebook's `event-details.tsx` uses `<Input type="time">` for an
    event's start and end, beside two DateFields.
  - homebase's `routine-form.tsx` uses `type="time"` for a routine's
    start.
  - homebase's `chat-session-view.tsx` uses `type="datetime-local"`.
  - RecurrenceField already parses times inside a phrase ("at 9am"), so
    the parsing exists.
  - Similar libraries pair their date picker with a time input of the
    same look.
- **Where:** a new field control beside DateField, and an `inPlace.time`
  preset.
- **Contract:** additive (new exports).
- **Direction:**
  - It types like DateField, with a short list of times when opened.
  - It follows the locale's 12- or 24-hour clock.
  - A combined day-and-time is two fields side by side, not a new
    picker.
  - Needs a look.
- **Outcome:** Not now.

### I2. A Weekday Picker

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. homebase's routines and training and
  palm-datebook's weekly repeat need it.
- **What it would do:** for the agent, a field for "which days of the
  week", seven toggles in the week's order (`weekStart`), named in full
  for a screen reader, in a form or edited in place. For the person, the
  same control wherever days of the week are picked.
- **Evidence:**
  - homebase's `routines/routine-form.tsx` and
    `health/training/training-today.tsx` each draw a `ToggleGroup` of
    weekdays, with the list kept in the app's `lib/weekday.ts`.
  - palm-datebook draws its own (`WEEKDAY_LETTERS`) for a weekly repeat.
  - The package already exports `recurrenceFromWeekdays`, which homebase
    imports.
- **Where:** a new field control, beside DateField.
- **Contract:** additive (a new export, and an `inPlace` preset).
- **Direction:** the value is the recurrence module's weekday codes, so
  it feeds `recurrenceFromWeekdays` directly. Needs a look.
- **Outcome:** Not now.

### I3. Due and Start Days Get Their Quick Picks

- **Value:** medium. **Effort:** small. **Confidence:** medium. Asking
  whether homebase left them out on purpose would settle it.
- **Track:** structure (the conventions and the `inPlace.date` preset).
- **What it would do:** for the person, Today, Tomorrow, This Weekend and
  Next Week offered on a due, review or start day. The design language
  asks for them, but no app has them.
- **Evidence:**
  - `quickPicks` is passed on none of homebase's 34 DateFields or
    palm-datebook's 2.
  - homebase has days that are due or ahead: a discussion's due day, a
    medication's review day, a protocol's start, and a closing day.
  - The rule "give quick picks to due and start days, not to days
    something happened" is in `add-an-entity.md` and
    `design-language.md` only. The plan template doesn't ask which a
    date is.
- **Where:** `entity-plan-template.md` (a date field says whether it's
  ahead or past), the playbook's "A date", and `inPlace.date`.
- **Contract:** additive.
- **Direction:**
  - The plan names the kind of day.
  - The playbook maps "ahead" to `quickPicks` and "past" to none.
  - The template's "Available From" (a day ahead) shows it.
- **Outcome:** #660.

### I4. A Lint Rule for Raw Date and Time Inputs

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure (a gate).
- **What it would do:** for the agent, a lint warning on `<Input
  type="date">`, `type="time"` and `type="datetime-local"`. It names the
  control to use: DateField for a value, FilterDate for a filter, and
  I1's time field once it exists.
- **Evidence:**
  - homebase has seven raw `type="date"` inputs:
    - a list filter (`board-games-table.tsx`);
    - row cells (`podcasts-table.tsx`, and `watchlist-cells.tsx`'s
      `DateCell`);
    - three timeline forms.
  - homebase builds its own From and To DateFields for a test filter
    rather than FilterDate.
  - The rule "a date is DateField" is prose. #594 is the same kind of
    rule for alerts.
- **Where:** the package's ESLint plugin.
- **Contract:** additive (a new rule, warning by default or opt-in, as
  the others are).
- **Direction:** a negative control on a fixture file. The message names
  the replacement for each input type.
- **Outcome:** #661.

### I5. One Week Start for the Whole App

- **Value:** low. **Effort:** small. **Confidence:** medium.
- **Track:** structure. No app yet. It would come on when an app's
  person wants weeks from Sunday.
- **What it would do:** for the agent, one app-wide setting in place of
  passing `weekStart="SU"` to each of DateField, DateChoices, FilterDate,
  MonthCalendar, RecurrenceField and `inPlace.date`. Missing one would
  mix week starts on one screen.
- **Evidence:** `weekStart` is a prop on six controls, and no app passes
  it (every app uses Monday). `reminders.md` and `add-an-entity.md` tell
  an agent to pass it to each control.
- **Where:** `FoundationProviders` (a context the six read), with the prop
  still winning.
- **Contract:** additive.
- **Direction:** the same place the locale would go.
- **Outcome:** `DEFERRED.md`, "Each date control takes its own `weekStart`".

### Already Queued, Left Out

- **The template's own date picker:** the template's "Available From"
  draws its own Popover and Calendar, and shows the day before east of
  UTC. That is `DEFERRED.md` "Next" step 14. Moving it onto DateField is
  the natural fix, and it would show I3 there too.
- **Typed days:** `DEFERRED.md`, "A typed day with no year is this
  year's" and "An unreadable typed day on a required field can say two
  things".
- **RecurrenceField's work per keystroke:** "Next" step 8 (PR #534).
- **A day cell for rows edited in place:** #640 (the EditableValue
  review).

## Questions for the Developer

### Q1. A Repeat Picked From Fields, Beside the Phrase Box

RecurrenceField is a phrase box with presets and a preview, and it has one
use (homebase's reminders). The other two repeat editors are built from
fields:

- palm-datebook's event repeat is a select (daily, weekly, monthly,
  yearly), an "every N", weekdays, monthly by day or by date, and an
  "until" DateField;
- homebase's routines are a weekday row and a time.

Neither uses RecurrenceField. palm-datebook's form also matches its own
look, by the developer's choice. Whether RecurrenceField should offer a
field-by-field form as well as the phrase box is a call about the
component's shape, not one this review can make.

**Recommendation:** not now. Build I1 and I2 first, which are the pieces
such a form would be made of. Revisit if a second app writes a repeat
form from fields. **Fable · high.** **Outcome:** Not now.

## How This Was Done

- **Harness** (`npm run harness` on :6185):
  - `app/DateField` Quick Picks, Typed and Every Calendar,
    `app/DateChoices` Move To and `app/RecurrenceField` Default;
  - at 1366px and 375px, light and dark, on the Green and Silver
    palettes;
  - with the keyboard: typing a day, the calendar's arrows, and Escape.
- **Apps:**
  - homebase: 34 DateFields in 28 files, every prop counted, and 1
    RecurrenceField. Never passed: `typing`, `onPick`, `onProblem`,
    `defaultOpen`, `modal`, `format`, `weekStart`, `quickPicks` and
    `locale`. DateChoices has no uses. Also read: its raw date and time
    inputs and its weekday toggles.
  - palm-datebook: 2 DateFields, its raw time inputs and its own repeat
    form.
  - quick-jot: none.
- **Template:** `widget-form.tsx`'s own date picker, read.
- **Similar apps and libraries** (ideas only):
  - Mantine Dates and MUI X: a time input in the date picker's look.
  - Google Calendar: repeats picked from fields.
  - Todoist: a due day typed in words.
- **Faults found:** none in the package.
