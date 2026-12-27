# Timed Screens

<!-- index: written by `npm run docs:index` in the package from the headings below; never edit it by hand -->
## Index

- [The view](#the-view) · lines 41–202
  - [The dark stage](#the-dark-stage) · lines 97–134
  - [Fitting the Stage](#fitting-the-stage) · lines 136–202
- [The clock](#the-clock) · lines 204–234
- [Sound](#sound) · lines 236–304
- [Background tabs](#background-tabs) · lines 306–422
  - [Interruptions](#interruptions) · lines 341–378
  - [A context that stops for good](#a-context-that-stops-for-good) · lines 380–422
- [Motion](#motion) · lines 424–428
- [Testing a timed screen in Playwright](#testing-a-timed-screen-in-playwright) · lines 430–591

<!-- /index -->

A screen that runs on its own for minutes: a paced timer, a step-by-step
player, a recipe step, anything followed from across the room. The
package has the parts, so a screen like this is assembled, not rebuilt:

| Part | What it does |
|---|---|
| `SessionView` | The whole viewport over the app shell: a modal named by its title, focus kept inside, Esc closes it. Optional real fullscreen, a held wake lock, and `dark` for the dark stage |
| `SessionStage`, `SessionStageTime`, `sessionStageLit`, `sessionStageMain`, `sessionStageQuiet` | The stage under the header: a tone, a glow of it behind the centre, the big time that gives way on a short screen, the time lit in the tone, quiet outline controls |
| `useSessionClock` | A clock that doesn't drift, with pause, resume and seek: `idle`, `running`, `done` |
| `useWakeLock` | Keeps the screen on while a session runs (`SessionView`'s `keepAwake={running}` uses it) |
| `unlockAudio`, `chime`, `sequence`, `cancelCues`, `say`, `hush`, `vibrate` | Sound cues with no audio files, booked ahead where they must be on time |
| `canVibrate` | Whether this browser can vibrate, to offer a Vibrate setting only where it works |
| `useMuted` | A mute toggle remembered on this device |
| `usePrefersReducedMotion` | Whether to swap movement for a fade |
| `useControls` | The screen's keys and a game controller as one set of actions, with the legend from the same table: [`controls.md`](controls.md) |

All of them are imported from `@tristan2828/ui-foundation`. In the
foundation repo, the package's fixtures have the whole thing working
together (`session-view.fixtures.tsx`): the Timer story, the same run
on the dark stage, DarkStage, and a reader whose header steps aside,
Reader.

## The view

```tsx
const [open, setOpen] = useState(false)
// The clock lives above the view: closing it holds the time, reopening
// carries on. Inside the view, it would start over on every open.
const clock = useSessionClock({ running: open, endsAt: 5 * 60_000 })
const primary = useRef<HTMLButtonElement>(null)

<Button onClick={() => setOpen(true)}>Start the routine</Button>
<SessionView
  open={open}
  onOpenChange={setOpen}
  title="Morning routine"
  keepAwake={clock.status === 'running'}
  fullscreenControl
  align="center"
  initialFocus={primary}
>
  …the screen, with its main control as `ref={primary}`
</SessionView>
```

- **The title is required.** It names the dialog for screen readers and
  heads the view. The header also holds Close and, with
  `fullscreenControl`, a "Full Screen" toggle.
- **Real fullscreen** asks the browser to take the whole screen too
  (hiding its own bars). Where the browser can't (iOS Safari on a phone),
  the control isn't shown. The view already covers the page. Closing the
  view leaves fullscreen if the view entered it.
- **`keepAwake` takes any condition.** The wake lock is held while the
  view is open and it's true: `keepAwake={clock.status === 'running'}`
  keeps the screen lit only while the run is on. Don't add a second
  `useWakeLock` beside the view.
- **`align="center"`** centres the content both ways, as a timed screen's
  run sits; `SessionStage` takes the same prop. Content taller than the
  view still scrolls from its top. Don't centre it with a `className`.
- **A reader or player (`chrome="auto"`).** The header lies over the
  content and steps aside after three seconds with no pointer movement,
  tap or key; any of those brings it back, and it stays while the pointer
  is on it or focus is in it. It stays in the dialog's focus order and
  names the view while out of sight, Esc closes the view either way, and
  under reduced motion it shows and hides without a fade. Focus starts on
  the view itself, so the header isn't held up on open; pass
  `initialFocus` for a control of the content instead. A full-screen
  comic page or video is this, not a fork of the view.
- **Safe areas.** The view pads itself by the phone's safe-area insets.
  They are zero unless the app's `index.html` viewport meta has
  `viewport-fit=cover`, as the template's does. Without it the browser
  keeps the page out of the notch on its own. With it, AppShell, the
  sheets and the dialogs clear the insets too; anything the app pins to
  the window's edges itself (`fixed`, `sticky`) pads for its own.
- **Never build this from `DialogContent`** with its classes overridden
  piece by piece. That fights the primitive's own classes on every
  upgrade, and gets the details above wrong.

### The dark stage

For a screen followed in a dim room: always dark while it runs, whatever
the app's theme. A black stage, the time lit in the phase's colour with a
soft glow of it behind, everything else dimmed, the controls quiet
outlines.

```tsx
<SessionView open onOpenChange={close} title="Timer" dark={darkStage}>
  <SessionStage fit tone={darkStage ? phaseTone : 'neutral'} glow={darkStage} align="center">
    <SessionStageTime size="17cqi" role="timer" className={cn('font-mono', darkStage && sessionStageLit)}>
      {time}
    </SessionStageTime>
    <Button variant="outline" className={cn('shrink-0', darkStage && sessionStageQuiet)}>Skip</Button>
  </SessionStage>
</SessionView>
```

- **`dark` scopes the dark tokens to the view.** It puts theme.css's
  `.dark` on the view itself, so every token and `dark:` variant inside
  is the dark theme's and the page under it keeps its own. A popup opened
  from the view (a menu, a select) portals to `<body>` and keeps the app's
  theme.
- **`SessionStage`** is the box the run draws in, filling the view below
  the header. `tone` is the phase's (`neutral`, `success`, `info`,
  `warning`, `destructive`); `glow` washes it behind the centre, faintly
  for `neutral`. It sets `--stage-tone` and `--stage-tone-text` for
  what's inside.
- **`sessionStageLit`** on the big time: the tone's text shade (white
  for `neutral`) with a glow around the figures. **`sessionStageQuiet`**
  on an outline `Button`: no fill, a faint border, dimmed text that
  brightens on hover. **`sessionStageMain`** on the main control (Start,
  Done, `variant="outline"`): an outline too, in the foreground colour.
- **Contrast is checked in dark only**, since the stage is never light. An
  app's own Playwright runs axe on its screen with the stage on, under a
  light and a dark app theme.
- **Make it a setting**, remembered per device like Mute, when the app's
  own look is the default.

### Fitting the Stage

A stage is landscape on a TV and a laptop and upright on a phone, so
nothing on it is sized by its width alone: what fits a phone runs off the
bottom of a TV. Pass `fit`, which lets what's inside size by the stage's
height too, and give each kind of size its own unit:

- **Gaps, padding and controls** follow the stage's shorter side
  (`cqmin`, or a unit capped near it). They give way first: they cost
  height and are no easier to read from across the room for being big.
- **Words** follow the width, capped by a share of the height
  (`min(1cqi,1.6cqb)` as the unit), so they shrink a little on a landscape
  stage and not at all on an upright one.
- **The time** keeps its width-based size and gives way last, in a box
  that shrinks: that is `SessionStageTime`. Where there is room it is
  exactly its `size`.

If all of that still doesn't fit (browser zoom, a huge system font), the
content scrolls from its top. That is the last resort, not the plan.

```tsx
<SessionStage fit align="center">
  <div className="flex min-h-0 w-full flex-col items-center gap-[2cqmin] [--u:min(1cqi,1.6cqb)]">
    <h2 className="shrink-0 text-[length:clamp(18px,calc(4.2*var(--u)),84px)]">{step}</h2>
    <SessionStageTime size="clamp(52px,17cqi,330px)" minSize="30px" role="timer" aria-label="Time left">
      {time}
    </SessionStageTime>
    <p className="shrink-0 text-[length:clamp(12px,calc(1.9*var(--u)),34px)]">Next: {next}</p>
  </div>
</SessionStage>
```

- **`fit` makes the stage a size container**, which takes no height from
  its content. Under `SessionView` its height comes from the view; a stage
  in a box of automatic height would collapse, so it's a prop and not the
  default.
- **`SessionStageTime` is a child of a column flexbox with a bounded
  height**: the stage itself, or a column inside it with `min-h-0` on every
  box up to the stage. Its siblings are `shrink-0`, except one that may
  shrink too (a notes box that scrolls), which gives only what the time
  can't.
- **It fits the height only.** Pick a `size` whose longest text (`59:59`,
  `1:00:00`) fits the width. `minSize` is the least it shrinks to; below
  that the stage scrolls. The font size and line height are its own, so
  one in `className` is dropped; colour, weight and face go there.
- **Use the stage's units on what's inside it, never on the stage.** An
  element is not its own container: on the stage itself `cqmin` resolves
  against whatever is around it (the window, under `SessionView`), so gaps
  and padding go on a column inside, as above. A custom property holding a
  container unit (`--u`) may be set on the stage, but is used only on its
  descendants.
- **Test the fullest content the screen can show** (the longest name, a
  note, every optional line) at 1920×1080, 1280×720, 844×390 and 390×844,
  with `expectInside` from `@tristan2828/ui-foundation/testing`:

```ts
for (const [width, height] of [[1920, 1080], [1280, 720], [844, 390], [390, 844]]) {
  test(`the fullest step fits at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openFullestStep(page)
    const stage = page.locator('[data-slot=session-stage]')
    await expectInside(page.getByRole('timer', { name: 'Time left' }), stage)
    await expectInside(page.getByText(/^Next:/), stage)
    await expectInside(page.getByRole('button', { name: 'Skip' }), stage)
  })
}
```

## The clock

`useSessionClock({ running?, endsAt? })` returns
`{ elapsed, status, paused, start, startFrom, seek, pause, resume, stop }`.

- `elapsed` is in milliseconds, read from `performance.now()` each
  animation frame. It is never summed from ticks, so it doesn't drift.
  Paused time is left out, so `resume()` carries on exactly where
  `pause()` stopped.
- `status` is `idle` until `start()`, then `running`, then `done` once
  `elapsed` reaches `endsAt`. `elapsed` stops at `endsAt`. Without
  `endsAt` it runs until `stop()`, which goes back to `idle` at zero.
- `paused` is the person's own pause. `running: false` is different: it
  holds the clock still without pausing it. Use it for time the session
  isn't on screen at all, such as the view closed or a confirmation in
  front of it.
- It re-renders once per frame, only while counting. Format what it shows
  from `elapsed`, never by counting renders.
- A hidden tab draws no frames, but its time still counts. While hidden,
  the clock reads the time on a slow tick instead (once a second at most),
  enough for a countdown in the tab's title, and coming back catches up
  exactly, reaching `done` if it's due. See "Background tabs" below.
- `startFrom(ms)` starts a run at a given elapsed time: one resumed from
  storage after a reload. `seek(ms)` moves a running run there, paused or
  not, for Skip and Back; at or past `endsAt` it's `done`. A seek while
  idle or done does nothing: use `startFrom`. Pause and resume stay exact
  after either. Don't keep a `Date.now()` clock of your own beside it.

For phases (stretch two minutes, rest thirty seconds), keep one clock for
the whole session and work out the phase from `elapsed`. A clock per
phase drifts by the gap between one ending and the next starting.

## Sound

Browsers block sound until the person has clicked or tapped. So:

- **Call `unlockAudio()` from the click that starts the session**, in the
  click handler itself, not in an effect after it. Every cue before that
  is dropped rather than played late. iOS also needs speech started from
  a click, and `unlockAudio()` does that too, while a line may still be
  spoken by the browser (below).
- `chime({ pitch?, volume?, duration?, at? })`: a soft sine tone, a short
  attack and a slow fade. `pitch` is in Hz (660 by default). For a
  closing pair, use `sequence([{ pitch: 660 }, { pitch: 880 }])`, 180 ms
  apart by default. `at` (a `Date.now()` time; `sequence` takes it in its
  options) books it ahead: see "Background tabs". Each returns a handle
  whose `cancel()` takes back what hasn't sounded yet, and `cancelCues()`
  takes back every booked chime.
- **Spoken lines are clips.** List every line the screen may say with
  `useVoiceLines(texts)` as the screen opens (the setup screen, before
  Start), in the order first said. It has the app's backend render them
  (`POST /voice/lines`, the voice extra, the app's docs/deploy.md "Spoken
  cues"), fetches each clip and loads it (`loadLines`). Nothing waits for
  it. The list may grow (overtime minutes); only new lines are fetched.
- `say(text, { at? })` says a line ("Next: stretch, 2 minutes"). A loaded
  line's clip plays through the same audio as the chimes, booked like a
  chime: `at` books it ahead, `cancelCues()` takes it back, and a line
  starting while another sounds cuts that one off. Book a screen's lines
  with its chimes, in the same rebook. `hush()` stops every line sounding
  or booked and leaves chimes; call it when the session stops, the view
  closes, or the voice is turned off. It cancels the browser's speech only
  when a fallback line is speaking or waiting, so with every line a clip
  it never touches iOS's speech.
- **A line with no clip falls back to the browser's speech** (not loaded
  yet, a backend with the voice off, a clip that failed). A future `at`
  holds it until then (`cancelCues()` and `hush()` take it back), and it's
  dropped if the page is hidden by then. Speech and Web Audio fight over
  iOS's audio session, every line interrupting the chimes, so a screen
  that speaks loads its lines. `hasLine(text)` says whether a clip is there.
- `vibrate(pattern)` only works on Android. Elsewhere it does nothing.
- **A Vibrate setting is offered only where `canVibrate()` is true.**
  `canVibrate()` is the same test `vibrate()` makes, so
  the two never disagree. Read it once, since it doesn't change during a
  session: `const [vibrates] = useState(canVibrate)`. Show the toggle (a
  pressed button named "Vibrate", like Mute) only when `vibrates` is
  true, and check the setting before each `vibrate()` call.
- **`keepAudioAlive({ title, onToggle? })`** keeps the sound going with the
  phone locked. iOS pauses a page's audio on the lock screen unless the
  page is playing media, so this plays a silent looped track and shows
  `title` with Pause and Play on the lock screen; `onToggle(playing)` is
  called when the person presses them, to pause or resume the run. Call it
  from the click that starts the run, and keep it **behind a setting that
  is off by default**: it takes the device's audio session, which pauses
  another app's music. It returns `{ pause(), stop() }`: `pause()` shows
  Play (without calling `onToggle`), `stop()` ends it (on done, on leaving);
  to start again after `pause()`, call `keepAudioAlive` again from a click.
  Only one runs at a time. Where Safari has an audio session
  (`navigator.audioSession`) it's set to `"playback"` while the track
  runs, so the ringer switch doesn't mute the cues either, and put back on
  `stop()`.
- Every one of them is a no-op where the browser can't make the sound, so
  none needs a check around it.
- **Mute** is the app's: `const [muted, setMuted] = useMuted('my-app:routine:muted')`,
  and check `muted` before each cue. Name the key for the app and screen.
  It's remembered on this device. Where storage is blocked it still works
  for the page's life. Show the toggle as a pressed button
  (`aria-pressed={muted}`) named "Mute".
- **Cue on a change of state** in an effect that compares the previous
  state with the current one, so the cue plays once. Never play a cue
  during render. A cue that must be on time while the tab is in the
  background (a phase ending) is booked ahead instead, below.

## Background tabs

A timer is often left running in a tab behind another. The browser draws
no frames there and slows its timers (Chrome to about once a minute after
a few minutes), so anything driven by them runs late: a chime from an
effect on a phase change sounds when the person comes back, not when the
phase ends. Web Audio's own clock keeps time, so:

- **Book the cues ahead from the run's plan.** When counting starts
  (start, resume, the view reopened, unmuted), work out when each coming
  cue is due from the plan and the clock's position, and book it:
  `sequence(closingPair, { at: Date.now() + endsAt - clock.elapsed })`,
  a `chime({ at })` for each phase boundary. They strike on time whatever
  the page's timers do.
- **Take them back whenever counting stops, and rebook when the run
  moves:** `cancelCues()` on pause, on closing the view, on mute and on
  leaving the screen (an effect's cleanup); on Skip and Back, `seek`,
  then `cancelCues()` and book again from the new position. A chime
  already sounding rings out. Reaching `done` takes nothing back: the
  closing cue is sounding then.
- **Do it in the handlers**, where you know why counting stopped, not in
  an effect on `paused`: an effect's cleanup can't tell pause from done.
  The Timer story does exactly this.
- **Lines are booked too:** `say(text, { at })` for each coming line,
  beside its chime. A loaded line plays on time in the background and with
  the phone locked. Only the speech fallback waits for the page's timers,
  and is dropped while hidden.
- **The tab's title** (`Focus 18:42`) can count down from `elapsed`: the
  clock's slow tick re-renders while hidden. Set it in an effect, and put
  the plain title back when the run ends. A tick a browser has slowed to
  once a minute shows a coarser countdown; the time itself is never off.
- Booked cues need `unlockAudio()` from a click, like any other. iOS
  Safari may suspend audio in a background tab altogether; nothing in a
  web page gets round that.

### Interruptions

On iOS the audio clock **stops** while the context is interrupted: speech
speaking, a notification, a call, the lock screen. Booked strikes after
that are silent, or come late by as long as the clock stood still. The
package resumes the context as soon as it stops (and again when the page is
visible, and on the next `unlockAudio()`), but only the screen knows where
its run is now, so it rebooks:

- **`onCuesRecovered(callback)`** calls back when the audio runs again
  after stopping, and returns the unsubscribe. By then every booked strike
  has been taken back, since each would have struck late, so the callback
  books again from the run's position, the same way as when counting
  starts. Subscribe in an effect and return the unsubscribe from its
  cleanup. It also fires once when the context first runs after the
  start click booked on it: a context still starting has a clock that
  stands still, so that first run takes back the bookings still to come
  (a line or chime already due, such as one said at once from the click,
  plays on) and the callback books once more on the running clock. A first
  run with nothing booked fires nothing.
- **`cuesInSync()`** is false when the audio clock has drifted from
  `Date.now()` by more than 250 ms since the bookings were made, or the
  audio is stopped. It's true when nothing is booked, and until the
  context first runs (that run rebooks, above), so a tick at Go doesn't
  read the still clock as drift. Check it on a tick,
  for where no recovery was announced: when it's false, `cancelCues()` and
  book again.

Booked lines are taken back with the chimes, and the callback books them
again with the rest.

**The speech fallback is the one wait.** A line the browser speaks starting
to speak is itself what stops the context, and resuming it then cuts the line off partway, so
while a line is being spoken the resume waits for its end (or `hush()`, or
a fallback a few seconds past its length). A chime due while the line
speaks stays silent, as it already did while the context stood still; the
recovery after the line rebooks from there on. Clips never stop the
context: that's why lines are clips.

### A context that stops for good

A page kept open for days (an app on a phone's home screen) can be left
with an audio context that never comes back: on iOS it can stay
`interrupted` with a `resume()` that never settles, have its resume
refused, or say `running` while its clock stands still and nothing is
heard. A context made after the click can't start, so the package mends
it in the one place it can, **`unlockAudio()`**, before the click books
anything:

- A context that has said `running` with a clock that stood still for a
  second is **restarted** first: suspended, and resumed once that settles,
  which reopens an audio output iOS closed under it. Its recovery rebooks,
  as after any interruption. If its clock still stands at the next click,
  it's replaced.
- It's **replaced** there and then by a new context when the old one has
  run and is stopped now (not while a fallback line holds it, above), is
  closed, has a resume asked for more than 2 s ago that hasn't settled, or
  had the click's resume refused. A watch 2 s after each click, and
  `cuesInSync()` on a screen's tick, look for a clock standing still, so a
  context that dies in a run is mended by the next click (Pause, then
  Resume).
- Around a replacement, where Safari has an audio session
  (`navigator.audioSession`) whose type isn't `"playback"`, the type is
  changed and put back, which reports say is what lets a new context be
  heard in a tab whose output died. `keepAudioAlive`'s `"playback"` is
  left alone.
- Nothing else for a screen to do: the start and resume clicks already
  call `unlockAudio()`. What was booked on the old context is silenced,
  and the new context's first run calls `onCuesRecovered()` once, as any
  first run with bookings does, so the screen rebooks as it does after an
  interruption. Loaded lines play on the new context as clips, without
  decoding again or falling back to speech.
- The old context is closed and its events and settling resume are
  ignored. A healthy context is never replaced: one that's running with
  its clock moving, as it is on a pause and resume mid-run.
- **`onAudioMended(callback)`** calls back with what was done
  (`action`: `restarted` or `replaced`) and why (`reason`: `stopped`,
  `closed`, `resume-stuck`, `resume-refused`, `clock-frozen`), for a sound
  log, and returns the unsubscribe. A log that wraps the browser's
  `AudioContext` sees a restart as `suspend()` then `resume()` on the same
  context, and a replacement as a new context made in the click and the
  old one's `close()`.

## Motion

`usePrefersReducedMotion()` is true while the person's system asks for
less motion. Swap a sweeping ring or a breathing circle for a fade or a
still state then. Don't drop the information it carried.

## Testing a timed screen in Playwright

**Install the fake clock before `goto`, then `fastForward` to each state:**

```ts
test('running, paused and done', async ({ page }) => {
  await page.clock.install()          // before goto, or the page keeps the real clock
  await page.goto('/routine')
  await page.getByRole('button', { name: 'Start' }).click()

  await page.clock.fastForward('00:20')
  await expect(page.getByRole('timer', { name: 'Time left' })).toHaveText('4:40')

  await page.getByRole('button', { name: 'Pause' }).click()
  await page.clock.fastForward('05:00')
  await expect(page.getByRole('timer', { name: 'Time left' })).toHaveText('4:40')

  await page.getByRole('button', { name: 'Resume' }).click()
  await page.clock.fastForward('04:40')
  await expect(page.getByRole('status')).toHaveText('Done')
})
```

- **`fastForward`, not `runFor`.** `runFor` over a long span doesn't fire
  every animation frame. A screen that adds time up per frame comes out
  short. `useSessionClock` reads the time each frame, so one frame
  after `fastForward` lands on the right state.
- Give the time on screen `role="timer"` and a name, and the state line
  `role="status"`, so tests (and screen readers) find them by role.
- **The wake lock** does nothing in headless Chromium. To check it's
  held, replace `navigator.wakeLock` in `page.addInitScript` with one that
  records `request` and `release`. The package's own spec does this
  (`e2e/session-view.spec.ts` in the foundation repo).
- **Sound in tests.** Headless browsers play to nothing, so a test never
  needs sound off to pass. The voice mocks (`voiceHandlers` from
  `@tristan2828/ui-foundation/mocks`) serve every line a 100 ms tone, under
  `mockVoiceLineId(text)`, with the line's text as the WAV's comment (a
  `LIST`/`INFO`/`ICMT` chunk; `mockVoiceClipText` reads it). To check which
  line plays as a clip, wrap `decodeAudioData` in `addInitScript` to read
  the comment and keep it against the decoded buffer, and wrap
  `createBufferSource` to record each source's buffer as it starts; to check one falls back, force a 404 on
  `GET /voice/lines/<its id>` and wrap `speechSynthesis.speak` to record
  each utterance's `text`. To run a headed test in silence, set the mute key
  before the page loads:
  `page.addInitScript(() => localStorage.setItem('my-app:routine:muted', 'true'))`.
- **Reduced motion:** `await page.emulateMedia({ reducedMotion: 'reduce' })`.
- **It fits the screen:** `expectInside` for the time, the line under it
  and the controls, on the fullest content, at four screen sizes: the
  recipe in "Fitting the Stage" above.

**A background tab:** set the page's visibility yourself, stop its
animation frames, and record what's booked on a stand-in `AudioContext`:

```ts
test.beforeEach(async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(() => {
    let visibility: DocumentVisibilityState = 'visible'
    Object.defineProperty(document, 'visibilityState', { get: () => visibility })
    Object.defineProperty(document, 'hidden', { get: () => visibility === 'hidden' })
    const booked: { pitch: number; at: number; cancelled: boolean }[] = []
    const contexts: RecordingAudioContext[] = []
    class RecordingAudioContext {
      state = 'running'; currentTime = 0; destination = {}
      listeners: (() => void)[] = []
      addEventListener = (_type: string, listener: () => void) => void this.listeners.push(listener)
      resume = async () => this.change('running')
      change(state: string) {
        this.state = state
        this.listeners.forEach((listener) => listener())
      }
      constructor() { contexts.push(this) }
      last = { pitch: 0, at: 0, cancelled: false }
      createOscillator() {
        const cue = (this.last = { pitch: 0, at: 0, cancelled: false })
        return {
          frequency: { setValueAtTime: (hz: number) => (cue.pitch = hz) },
          connect: (node: unknown) => node,
          start: (at: number) => booked.push(Object.assign(cue, { at })),
          stop: () => {},
        }
      }
      createGain() {
        const cue = this.last
        return {
          gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
          connect: (node: unknown) => node,
          disconnect: () => (cue.cancelled = true),
        }
      }
    }
    Object.assign(window, {
      AudioContext: RecordingAudioContext,
      __booked: booked,
      __interrupt: () => contexts.forEach((context) => context.change('interrupted')),
      __hide() {
        visibility = 'hidden'
        window.requestAnimationFrame = () => 0   // a hidden tab draws no frames
        document.dispatchEvent(new Event('visibilitychange'))
      },
    })
  })
})

test('the end is booked ahead, and the title counts down while hidden', async ({ page }) => {
  await page.goto('/routine')
  await page.getByRole('button', { name: 'Start' }).click()
  // Seconds ahead on the audio clock: the closing pair five minutes on.
  const booked = () => page.evaluate(() => (window as any).__booked.map((c: any) => [c.pitch, Math.round(c.at), c.cancelled]))
  await expect.poll(booked).toContainEqual([660, 300, false])

  await page.evaluate(() => (window as any).__hide())
  await page.clock.fastForward('00:10')
  await expect(page).toHaveTitle(/^4:50/)
})
```

Pause, Skip and Back are asserted the same way: the earlier booking's
`cancelled` turns true and a new one appears at the new time.

An interruption is the same again: `__interrupt()` stops the stand-in
context, which the package resumes. Expect the earlier booking's
`cancelled` to turn true and a new one to appear from the run's position,
the screen's `onCuesRecovered` callback having rebooked.

**An open-ended count-up: pause the fake clock.** After
`clock.install()` the fake clock still moves in real time between
steps, so every reading picks up however long the machine took since the
last `fastForward`. A count-up with no end (a stopwatch, a hold that
ends on a tap) has nothing to stop at, so under load its readings are
off by a second or more. Pause the clock before the session starts, at a
time fixed from the install, and move it only with `fastForward`:

```ts
test('the hold counts up until the tap', async ({ page }) => {
  const t0 = Date.now()
  await page.clock.install({ time: t0 })
  await page.goto('/routine')
  // The page's clock runs no faster than real time, so a minute on is still
  // ahead for the whole test timeout; nothing on the start screen is timed.
  await page.clock.pauseAt(t0 + 60_000)
  await page.getByRole('button', { name: 'Start' }).click()

  await page.clock.fastForward('00:42')
  await expect(page.getByRole('timer', { name: 'Held for' })).toHaveText('0:42')

  // A paused clock stops axe and the dialog's close animation: resume first.
  await page.clock.resume()
  await expectNoAxeViolations(page)   // @tristan2828/ui-foundation/testing
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
})
```

- **Pause at a time fixed from `install`, before the session starts.**
  Never at one read after it (`pauseAt(Date.now() + 50)` after Start):
  until the pause lands the page's fake clock runs in real time, so a
  slow round trip or a busy first frame puts it past that time, and
  `pauseAt` fails with "Cannot fast-forward to the past".
- **`clock.resume()` before axe or closing the view.** With the clock
  paused, axe's scan never finishes and the dialog's close animation
  never ends, so the test times out with nothing pointing at the clock.
