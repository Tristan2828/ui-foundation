# ErrorState and PartEmpty: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Sources: the
package's code (`error-state.tsx`, `part-empty.tsx`, the `Empty`
primitive, and where they're drawn: DataTable, EntityView, WidgetCard,
OverviewPage, Board, ModuleCard), the conventions (AGENTS.md's "Correct
Patterns", design-language's widget and overview sections, add-an-entity's
"Sign In Again"), the harness running, the template running on its mocks,
the code of the four apps that depend on the package, TanStack Query's
docs, and similar libraries (Ant Design's Result, shadcn's Empty).

## Summary

ErrorState is used everywhere and used right: 72 of one app's 73 pass
`onRetry`, and every EntityView, DataTable and WidgetCard in the apps
passes its error through. Two things keep apps building their own. A
missing record isn't ErrorState's: EntityView draws its own "Not found"
with a way back, and two apps copy that (I1), while ErrorState shows "Try
Again" for kinds a retry can't fix. And "Try Again" gives no sign it's
working: after an error the query's status stays `error` while it
refetches, so the button sits there until the answer lands (I2).
PartEmpty, meanwhile, is used by no app at all: one app writes about 41
"No …" lines by hand in its record sections and gives bare `Empty`s
borders to look like a part, because PartEmpty is sized for a dashboard
card and nothing says it's for a section too (I3).

## Ideas

### I1. ErrorState knows a missing record: no retry, a way back

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: EntityView's not-found (every app's
  record pages), two notes screens in one app, an event's details in
  another.
- **What it would do:** for the agent, `<ErrorState error={e} back={{
  label: 'Widgets', to: '/widgets' }} />` covers a missing record: "Not
  found", its message, and "Back To Widgets". For the person, "Try Again"
  only shows where trying again can help (a lost connection, a server
  error, too many attempts), never for not found, not authorized or a
  check-the-form.
- **Evidence:** EntityView draws its own `Empty` for `notfound` with a
  "Back To …" button and no retry (`entity-view.tsx:1070-1090`), so the
  record pages never reach ErrorState for it. One app's two record pages
  write their own `NotFound` cards before their `ErrorState`; another
  shows a plain line for not found before a compact ErrorState. Every
  app passes `onRetry` regardless of kind, and the unit test keeps "Try
  Again" for `notfound`, `auth` and `validation`. Ant Design's Result
  gives each kind (403, 404, 500) its own picture and a slot for the way
  out.
- **Where:** `error-state.tsx` (a `back` action; retry only for the
  kinds it can fix), then EntityView drawing its not-found with it.
- **Contract:** additive (a new optional prop). "Try Again" disappearing
  for those kinds is a visible change with no API change.
- **Direction:** the kind decides whether a retry is offered; `back` is
  a link or a button (a dialog's close), as PartEmpty's action is.
- **Outcome:** #545.

### I2. "Try Again" shows it's trying

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: every list, record and widget in
  the apps (they all pass `onRetry`).
- **What it would do:** for the person who pressed it, the button shows a
  spinner and is busy until the retry answers, then the content or the
  error again. Today nothing changes until the answer.
- **Evidence:** TanStack Query keeps `status: 'error'` with `isLoading`
  false while it refetches after an error (`isLoading` is
  `isFetching && isPending`), so DataTable and EntityView keep the error
  state up and the button looks dead; on a slow connection it invites
  repeated presses. Every app's `onRetry` is `() => query.refetch()`,
  which already returns a promise.
- **Where:** `error-state.tsx`; the hosts pass `onRetry` through as they
  do.
- **Contract:** additive (`onRetry` may return a promise).
- **Direction:** a returned promise drives a pending look on the button
  (as InlineCreate's Add does); a `void` return behaves as now.
- **Outcome:** #546.

### I3. PartEmpty for a record's section, not only a card

- **Value:** medium. **Effort:** small. **Confidence:** medium: settle by
  trying it on two of the app's sections and seeing if it reads better
  than its plain line.
- **Track:** design language (a size of an existing part) and the
  conventions.
- **What it would do:** for the agent, a section with nothing in it (no
  linked notes, no guides, no zones) is one call with its words and,
  when there is one, its way to start; for the person, those empties look
  alike across the app.
- **Evidence:** PartEmpty and WidgetCard's `empty` are used by none of
  the four apps; one app's 12 WidgetCards all use `emptyMessage`. The
  same app writes about 41 `<p className="… text-muted-foreground">No …
  </p>` empties in its record sections, a local `None` component used
  four times, and gives eight bare `Empty`s a hand-set border to look
  like a part. design-language says a widget's empty is "one quiet line
  the app writes" while PartEmpty's default is a bordered box with
  "Nothing here yet", and nothing says which a section gets.
- **Where:** `part-empty.tsx` (a `size="line"`: the words and a link
  button, no box), design-language and add-an-entity's sections.
- **Contract:** additive.
- **Direction:** the playbook names one empty for a section and one for
  a card, both PartEmpty. Needs a look for the line size.
- **Outcome:** #547, with I4.

### I4. A one-line error for a part of a screen

- **Value:** medium. **Effort:** small. **Confidence:** medium.
- **Track:** design language.
- **What it would do:** for the agent, a section, a list inside a record
  or a picker's options that fail to load show one line ("Couldn't load
  the pages. Try Again") in the error text colour, where a boxed state
  would push the page around.
- **Evidence:** one app has three `role="alert"` panels of its own with a
  retry (a list of pages, a step's picker, a reader page), and about six
  one-line "couldn't load" texts with no retry at all. The package's
  ModuleCard draws its own "Couldn't load" with a "Retry" button.
- **Where:** `error-state.tsx` (`size="line"`), the same look as I3's
  line.
- **Contract:** additive.
- **Direction:** the title and the button in one line; `proxy_auth`
  still offers Sign In Again. Needs a look.
- **Outcome:** #547, with I3.

### I5. Every kind on a fixture, and the kinds in the docs

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** design language (the gates and the conventions).
- **What it would do:** the axe, token and glyph checks measure each
  kind's title and button in both sizes (and I3's and I4's lines once
  built); an agent reads which title each kind shows and whether it
  offers a retry, instead of finding it in the code.
- **Evidence:** the one `app/ErrorState` story shows `proxy_auth` only;
  `conflict` ("Changed elsewhere") and `rate_limited` ("Too many
  attempts") have no story, and the unit test's kind list leaves out
  `conflict`. No doc lists the kinds' titles.
- **Where:** `error-state.fixtures.tsx`, design-language (a short table).
- **Contract:** none (gates, docs).
- **Direction:** a story of every kind, full and compact, with and
  without `onRetry`; the table beside the widget section.
- **Outcome:** #548, with I7.

### I6. One wording for "couldn't load" and its retry

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** design language.
- **What it would do:** the person sees one phrase and one button word
  for the same thing everywhere.
- **Evidence:** ErrorState says "Try Again"; ModuleCard says "Couldn't
  load" and "Retry"; FillInQueue falls back to its own "Something went
  wrong" for a non-AppError; WidgetCard's and OverviewPage's tiles say
  "Couldn't load".
- **Where:** ModuleCard, FillInQueue, the docs.
- **Contract:** additive (words only).
- **Direction:** "Try Again" everywhere a retry is offered.
- **Outcome:** #549.

### I7. When to pass `onRetry`, in AGENTS.md's example

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** design language (the conventions).
- **What it would do:** the agent copies the pattern every app ended up
  with.
- **Evidence:** AGENTS.md's "Correct Patterns" shows `if (error) return
  <ErrorState error={error} />`; 72 of one app's 73 uses, and every use
  in the other three apps, pass `onRetry`. The one that doesn't is a
  form's submit error, which the feedback table gives to a `Notice`.
- **Where:** `conventions/AGENTS.md`.
- **Contract:** none (docs).
- **Direction:** the example with `onRetry={() => query.refetch()}`, and
  a line that a form's failed save is a `Notice`, not an ErrorState.
- **Outcome:** #548, with I5.

### I8. One notice when every part of an overview fails the same way

- **Value:** low. **Effort:** medium. **Confidence:** low: settle by
  watching a hub page with the server down. Fable · high (Q1).
- **Track:** structure. The screen: one app's hub of 12 widget cards.
- **What it would do:** for the person, a lost connection shows one
  notice over the page instead of the same "Connection problem / Try
  Again" in every card.
- **Evidence:** the harness's `app/WidgetCard` "All states": four cards
  in a row each with the same network error and its own button. No app
  has asked for it.
- **Where:** OverviewPage and WidgetCardGroup. See Q1.
- **Contract:** additive.
- **Direction:** when every part's error is the same network kind, one
  page-level notice with one Try Again; the cards keep a quiet line.
- **Outcome:** Not now (the developer passed on it).

### I9. Offline is said as offline

- **Value:** low. **Effort:** small. **Confidence:** low.
- **Track:** structure. No app yet: an app used on a phone that loses
  its signal would bring it on.
- **What it would do:** a `network` error while the browser is offline
  says so and retries by itself when the connection is back.
- **Evidence:** the package already has `OfflineNotice`; ErrorState's
  `network` title is "Connection problem" whatever the cause.
- **Where:** `error-state.tsx`.
- **Contract:** additive.
- **Direction:** read `navigator.onLine` and the `online` event; the
  retry button stays.
- **Outcome:** Added to `DEFERRED.md`'s `OfflineNotice` row (no app yet).

## Questions for the Developer

- **Q1. Should an overview fold the same error from every part into one
  notice (I8)?** It changes OverviewPage and WidgetCardGroup, not only
  ErrorState. Recommendation: not now; keep it for when an app's hub is
  seen failing whole. Fable · high if taken up.

## How This Was Done

- **Harness** (`npm run harness` on :6182): `app/ErrorState` "Sign In
  Again", `app/WidgetCard` "All states", `app/PartEmpty` "Default" and
  "In Widget Cards", in light and dark on Silver, Green, Amber and
  Periwinkle, at laptop width.
- **Template** (`vite` on :5182, mocks): a missing Widget (EntityView's
  own "Not found" with "Back To Widgets"), the Widget form's ErrorState.
- **Apps:** a sweep of the four apps that depend on the package. ErrorState:
  one app 73 uses (72 with `onRetry`, 13 compact), the others 2, 3 and 1;
  PartEmpty and WidgetCard's `empty`: none. Counts and patterns only.
- **Libraries:** Ant Design's Result (a status per kind, a title, a
  subtitle and an "extra" area for the way out), shadcn's Empty (the
  primitive both are built on). Result's large illustrations were left
  out: the design language keeps states quiet.
- **Left out, already queued:** a refetch error replacing loaded data,
  and an object `detail` crashing ErrorState (`REVIEW-2026-12.md`,
  queued in `DEFERRED.md` "Next"); EditableList's and the settings card's states (their own
  rows).
- **Faults found on the way:** design-language's `empty={{ text?, action
  }}` reads as if `action` were required; the type has it optional and a
  fixture uses none.
