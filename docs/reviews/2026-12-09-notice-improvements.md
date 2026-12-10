# Notice: Improvements

**Status:** `/improve` (Opus · high), on `@tristan2828/ui-foundation` 6.22.1.
Drawn from the package's code (`notice.tsx`, `form-conflict-notice.tsx`,
`action-error.tsx`), the harness running, the conventions, the apps' code
(homebase's `main`, quick-jot, palm-datebook, the template), and similar
libraries (Mantine's Alert, Ant Design's Alert, shadcn's Alert).

## Summary

Notice itself is right: homebase passes `tone` and `title` nearly
everywhere, and nothing reaches into it. What's missing is around it. The
package's own "Changed elsewhere" Notice isn't exported, so homebase
rebuilt it (`ChangedElsewhere`, used in three dialogs, and once more
pasted inline) (I1). Its rule that a Notice appearing after the page loads
sits in a status region that's already there lives in prose only, and
homebase's conflict Notices in its own dialogs have none, so a screen
reader never hears that nothing was saved (I2). And three of homebase's
callouts are shadcn's `Alert` restyled by hand into Notice's wash, one of
them announced as an alert on page load (I3). A lint that points `Alert`
at Notice, a dismissible result, a content callout and a neutral tone
follow.

## Ideas

### I1. The "Changed elsewhere" Notice for an app's own dialog

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: homebase's plan feature, zone and
  spot dialogs, and a protocol item editor: dialogs that save a record
  FormDialog doesn't hold.
- **What it would do:** for the agent, the conflict Notice EntityForm and
  FormDialog draw (warning, "Changed elsewhere", Show Saved and Keep Mine,
  the message saying nothing was saved and what's typed is kept) is one
  import for any dialog that saves with a version, so every app says it
  the same way.
- **Evidence:** `FormConflictNotice` is internal; homebase's
  `ChangedElsewhere` is the same Notice with its own copy of the message,
  used in three dialogs, and a fourth place pastes the Notice inline
  instead of using the wrapper. The playbook's "Saves that don't
  overwrite" sends apps with their own dialogs to build it.
- **Where:** `form-conflict-notice.tsx`, `index.ts`, `add-an-entity.md`.
- **Contract:** additive (an export; props that don't require a
  `FormConflict` object: `pending`, `onShowSaved`, `onKeepMine`).
- **Direction:** export it with plain props, EntityForm and FormDialog
  passing theirs from the conflict; it carries its own status region
  (I2), as `ActionError` does.
- **Outcome:** #592

### I2. A Notice that appears is announced: `live`

- **Value:** medium. **Effort:** small. **Confidence:** medium (would be
  settled by a screen-reader pass over one of homebase's dialogs).
- **Track:** structure. The screens: homebase's dialogs that show a
  conflict Notice after a save, and any page whose Notice can appear
  after it loads.
- **What it would do:** for the person using a screen reader, a Notice
  that shows up after the page has loaded is read out; for the agent, no
  second element to remember. `live` renders the empty `role="status"`
  region that stays (taking no room), and the Notice inside it when there
  is one.
- **Evidence:** the header says "render it inside a `role="status"` region
  that is already there (as EntityView does)"; EntityView and ActionError
  do it, and nothing checks it elsewhere. Homebase's three dialogs that
  show `ChangedElsewhere` after a refused save have no status region.
- **Where:** `notice.tsx` (or a `NoticeRegion` part), the Notices section
  of `design-language.md`.
- **Contract:** additive.
- **Direction:** the region always rendered, the Notice inside it only
  when `show` (or children) say so; EntityView and ActionError move onto
  it so there's one way.
- **Outcome:** #593

### I3. Callouts in a record's content

- **Value:** low. **Effort:** small. **Confidence:** medium (would be
  settled by the developer: is a highlighted rule in content a Notice, or
  Markdown's callout?).
- **Track:** design language (the conventions).
- **What it would do:** for the agent, the conventions say how to draw a
  value that must stand out in a record's content (a rule to stop at, a
  warning that belongs to the record, not its state): a Notice in its
  tone, or Markdown's `[!CAUTION]` callout, not a restyled `Alert`.
- **Evidence:** homebase draws an exercise's stop rule as
  `<Alert variant="destructive" className="border-destructive/40
  bg-destructive/10 *:data-[slot=alert-description]:text-foreground">`,
  Notice's own wash rebuilt by hand, and, being `Alert`, it carries
  `role="alert"`, so it's announced as an interruption whenever the page
  opens. The Notices section speaks only of a page's state.
- **Where:** `design-language.md` "Notices".
- **Contract:** additive (docs).
- **Direction:** one paragraph: a highlighted value in content is a
  Notice with no `title` (or Markdown's callout in written text); never
  `Alert` directly.
- **Outcome:** #595

### I4. A lint that points `Alert` at Notice

- **Value:** medium. **Effort:** small. **Confidence:** medium (would be
  settled by running it over homebase and counting the hits that really
  are something else).
- **Track:** design language (a guardrail).
- **What it would do:** for the agent, importing
  `@tristan2828/ui-foundation/ui/alert` in an app is reported with the
  choices: Notice for a state or a callout, `ActionError` for a failed
  action, `ErrorState` for a failed load.
- **Evidence:** homebase imports shadcn's `Alert` in three places, each a
  job the package has a part for: the callout above (I3), a dialog's save
  failure (`ActionError`'s job), and an action's result with Close (I5).
  The template never imports it.
- **Where:** the conventions' ESLint config (`no-restricted-imports` with
  a message), with its negative control.
- **Contract:** additive for the package; a new warning in apps.
- **Direction:** a warning, not an error, so a real exception says why
  with a disable comment.
- **Outcome:** #594

### I5. A result that stays until it's read: `onDismiss`

- **Value:** low. **Effort:** small. **Confidence:** medium (would be
  settled by a second screen that reports a background job's result).
- **Track:** structure. The screen: homebase's price refresh, whose result
  (what changed, as a list of links) stays on the list until closed.
- **What it would do:** for the person, a long result of something they
  ran (a refresh, an import) stays in place with a Close button, too much
  for a toast and not a lasting state.
- **Evidence:** homebase draws it as `Alert` with a Close button of its
  own. Mantine's and Ant Design's alerts take a close button and a
  callback.
- **Where:** `notice.tsx`, the Notices section (a dismissible Notice is a
  result, not a state).
- **Contract:** additive.
- **Direction:** `onDismiss` adds a ghost close button named "Dismiss"
  at the Notice's top right, focus moving to what follows when it goes.
- **Outcome:** Not now

### I6. A neutral tone

- **Value:** low. **Effort:** small. **Confidence:** low (one fixture uses
  `info` with a lock for "Archived"; would be settled by a state that is
  neither good, bad nor news).
- **Track:** design language. Needs a look.
- **What it would do:** for the person, an archived or read-only record
  reads as quiet, not as news: a `neutral` tone on the muted surface with
  the foreground icon.
- **Evidence:** the fixture's "Archived" Notice borrows `info` and swaps
  the icon; the design language's tones have no neutral one for Notice
  (SessionStage has one).
- **Where:** `notice.tsx`, `design-language.md`.
- **Contract:** additive.
- **Direction:** an options page beside the four tones, both themes,
  every palette, the icon at 3:1.
- **Outcome:** Not now

## Questions for the Developer

None.

## How This Was Done

- **Harness** on :6184: `app-notice--default` at 375px (dark, Graphite and
  Green) and at laptop width (light with no palette, and Palm LCD): the
  four tones with and without a title and action, the icon swap, Notices
  in a card. The action wraps under the message on the phone as designed.
- **Package:** `notice.tsx`, `form-conflict-notice.tsx`,
  `action-error.tsx`, where EntityView keeps its status region.
- **Conventions:** `design-language.md` "Notices", `add-an-entity.md` on
  `notice`, failed saves and "Saves that don't overwrite".
- **Apps:** homebase's `main`: its nine Notices and two EntityView
  `notice`s, the `ChangedElsewhere` wrapper and its inline twin, the three
  `Alert` forks, its other inline errors (one-line `role="alert"`
  paragraphs, left to the form and ErrorState reviews). quick-jot,
  palm-datebook and the template draw no Notice.
- **Libraries:** Mantine's Alert (a close button with its own label),
  Ant Design's Alert (closable, a page-wide banner), shadcn's Alert
  (Notice's base). Ideas only.
- **Queue checked:** no `DEFERRED.md` row or open issue covers Notice
  (#159, its origin, is closed); the form-conflict row in `DEFERRED.md`
  is about the message's words.
- **Faults found on the way:** none in Notice. In homebase (app-side): its
  conflict Notices in three dialogs have no status region, and its
  restyled `Alert` callout is announced as an alert on every page load.
