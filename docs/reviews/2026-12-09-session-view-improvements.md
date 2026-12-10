# SessionView: Improvements

**Status:** `/improve` (Opus · high), on `@tristan2828/ui-foundation` 6.22.1.
Drawn from the package's code (`session-view.tsx` with `SessionStage`),
the harness running, `timed-screens.md`, the apps' code (homebase's
`main`, quick-jot, palm-datebook, the template), and similar full-screen
players (YouTube's and a comic reader's chrome, the browser Fullscreen and
Presentation APIs).

## Summary

SessionView does its job on four homebase screens (two breathing
sessions, a routine player and an interval timer), and each passes
`fullscreenControl`. The gaps show where a screen wanted more control than
the view gives. The interval timer enters the browser's real fullscreen
itself when Go is pressed and draws its own "Fill the Screen" button,
because the view's fullscreen is a button only it can press (I1). Both
players call `useWakeLock` themselves to hold the screen only while
running, though `keepAwake={running}` would do it (I2: the docs don't say
so). And homebase's comic reader is a fork, a headerless dark overlay,
because the view's title bar can't step aside (I3). Smaller: every use
centres its content by hand (I4).

## Ideas

### I1. Fullscreen a screen can ask for: `fullscreen` and `onFullscreenChange`

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screen: homebase's interval timer, which goes
  full screen on Go and Resume and leaves it at the end.
- **What it would do:** for the agent, the view's real-fullscreen
  handling (supported or not, entered by the view, left on close, followed
  through the browser's own Esc) is usable from the screen's own
  controls: Start can enter it in the same click, the end can leave it.
- **Evidence:** `useDocumentFullscreen` is private and only the header's
  button calls it. The timer has its own `requestFullscreen` and
  `exitFullscreen` flow, its own `fullscreenchange` listener, and its own
  "Fill the Screen" button, whose comment says it isn't "Full screen"
  because "that's the view's own button". The two can disagree about who
  entered fullscreen.
- **Where:** `session-view.tsx`.
- **Contract:** additive (controlled props; uncontrolled stays the
  default), or an exported `useSessionFullscreen()` the header uses too.
- **Direction:** one owner of the browser's fullscreen while the view is
  open; a request made outside a click is refused quietly as today.
- **Outcome:** Not now

### I2. `keepAwake` follows the run, said in the docs

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** design language (the conventions).
- **What it would do:** for the agent, the screen stays lit only while
  something runs with one prop, `keepAwake={running}`, instead of a second
  wake-lock hook beside the view.
- **Evidence:** the view already does `useWakeLock(open && keepAwake)`,
  but its doc says "while the view is open", and `timed-screens.md`
  presents `keepAwake` the same way. Both homebase players call
  `useWakeLock(running…)` themselves next to a SessionView.
- **Where:** `session-view.tsx`'s prop comment, `timed-screens.md`.
- **Contract:** none (docs).
- **Direction:** say that it takes any condition and that the lock is
  held while the view is open and it's true; the fixture passes
  `running`.
- **Outcome:** #607

### I3. A header that steps aside: `chrome="auto"`

- **Value:** medium. **Effort:** medium. **Confidence:** medium (would be
  settled by moving homebase's comic reader onto it and seeing what it
  still draws itself).
- **Track:** structure. The screen: homebase's comic reader.
- **What it would do:** for the person, a full-screen reader or player
  shows only its content until the pointer moves, the screen is tapped or
  a key is pressed; then the title and Close come back, and Esc always
  closes. For the agent, a reader is a SessionView, with its focus trap,
  dark stage and wake lock, not a fork.
- **Evidence:** the comic reader is a portal with `fixed inset-0 z-50
  dark`, its own wake lock and its own fullscreen, and says why: "Not the
  foundation's SessionView: its header (title, Close) is what 1B leaves
  out, the toolbar coming up only near the bottom." Video players and
  comic readers hide their chrome the same way.
- **Where:** `session-view.tsx`.
- **Contract:** additive.
- **Direction:** the header hidden but still in the dialog's focus order
  (focusing it shows it), shown on pointer movement and touch, hidden
  again after a pause; reduced motion shows and hides without a fade. The
  dark-stage palette fix already queued (the December review's step 15)
  applies to it unchanged.
- **Outcome:** #606

### I4. A centred stage by default

- **Value:** low. **Effort:** small. **Confidence:** medium (would be
  settled by checking whether any timed screen wants its content at the
  top).
- **Track:** structure. The screens: all four homebase uses.
- **What it would do:** for the agent, the content sits centred in the
  view without a `className`, as a timed screen's does.
- **Evidence:** every homebase SessionView passes `className` to centre
  its content (`items-center justify-center gap-6` twice, `gap-3`
  twice); `SessionStage` doesn't centre either.
- **Where:** `session-view.tsx` (an `align` prop), or `SessionStage`.
- **Contract:** additive if a prop; a changed default if not.
- **Direction:** a prop, so existing screens don't move.
- **Outcome:** #608

### I5. Show the session on another screen

- **Value:** low. **Effort:** large. **Confidence:** low (an app's plan
  mentions it as conditional).
- **Track:** structure, no app yet. Revisit when an app wants a phone to
  run a session shown on a TV.
- **What it would do:** the view's content on a second display (the
  Presentation API, or a cast), the phone keeping the controls.
- **Evidence:** homebase's cast-to-TV plan: "If a phone-as-remote is
  wanted, build the Presentation API as a foundation feature ('send this
  SessionView to a display')".
- **Where:** `session-view.tsx` and a receiver page.
- **Contract:** additive.
- **Direction:** against that screen, not in advance.
- **Outcome:** `DEFERRED.md` row "A session shown on another screen"

## Questions for the Developer

None. One finding goes beyond SessionView: its safe-area padding (like the
bottom bar's, the sheets' and ImageViewer's) does nothing in any app,
because none sets `viewport-fit=cover` (the template's `index.html` doesn't
either). It's raised in the AppShell review, where the template's page
and the shell's edges are.

## How This Was Done

- **Harness** on :6184: `app-sessionview--dark-stage` and
  `app-sessionview--timer` at laptop width, light page with the dark
  stage; Esc and the Close button; the Full Screen button where the
  browser allows it.
- **Package:** `session-view.tsx` (the view, `useDocumentFullscreen`,
  `SessionStage` and its classes), `timed-screens.md`,
  `e2e/session-view.spec.ts`.
- **Apps:** homebase's `main`: the four SessionViews and two
  SessionStages, the timer's own fullscreen flow, the players' wake
  locks, the comic reader's fork and its reason, the cast-to-TV plan.
  quick-jot and the template have no timed screen; palm-datebook's
  findings note SessionView was not a fit for its root (a modal that Esc
  closes), which is AppShell's `frame="bare"` job now.
- **Libraries:** video players' and comic readers' auto-hiding chrome,
  the browser Fullscreen and Presentation APIs. Ideas only.
- **Queue checked:** the December review's step 15 (a dark popup's
  palette) and its finding on a timer that undercounts on a locked phone
  are left out.
- **Fault found on the way:** none in SessionView. Its safe-area insets
  are inert in every app (above).
