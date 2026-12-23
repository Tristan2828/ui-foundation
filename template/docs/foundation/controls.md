# Controls: Keys and a Game Controller

A screen driven from the keyboard, or from a game controller held across
the room (a player, a reader, a paced routine), declares its actions once,
each with the keys and the pad buttons that fire it, and calls
`useControls`. The same table draws its legend. Never a `keydown`
listener of the screen's own: the hook's rules for what a key may take
are what keep a field, a button and a dialog working under it.

A whole app used from a couch (one focus across a rail, rows, menus and an
on-screen keyboard) has a kit of its own: [`tv.md`](tv.md).

| Part | What it does |
|---|---|
| `useControls` | Turns a key press or a pad button into an action and its source (`key` or `pad`); returns the pad's state |
| `legendRows`, `keyLabel` | The legend's rows from the same controls; a binding as a keycap says it |
| `ControlsLegend` | The rows as a list: keycaps, the pad's glyphs once one is connected, what each does |
| `useGridFocus` | A focus the pad moves across a grid of cards, by where they're drawn, with a ring on the focused one |
| `PadGlyph`, `PadGlyphs` | A pad button as a small mark in `currentColor`, to sit inside a button or a line |
| `Kbd` | A keycap (`@tristan2828/ui-foundation/ui/kbd`) |
| `fakeGamepad` | A stand-in pad for Playwright (`@tristan2828/ui-foundation/testing`) |

All but `Kbd` and `fakeGamepad` are imported from
`@tristan2828/ui-foundation`. In the foundation repo the fixtures have
them working together (`controls.fixtures.tsx`): the Controls story, a
counter five actions move, and Glyphs, every button in both letter sets. `grid-focus.fixtures.tsx`'s Wall is a
wrapping wall of covers in two runs, steered with the D-pad.

## The controls

```tsx
type Action = 'prev' | 'next' | 'main' | 'mute'

const CONTROLS: readonly Control<Action>[] = [
  { action: 'prev', keys: ['ArrowLeft'], buttons: ['left', 'lsLeft', 'l1'], repeat: true, does: 'Previous / next' },
  { action: 'next', keys: ['ArrowRight'], buttons: ['right', 'lsRight', 'r1'], repeat: true, does: 'Previous / next' },
  { action: 'main', keys: ['Space'], buttons: ['south'], does: 'Start or pause' },
  { action: 'mute', keys: ['m'], buttons: ['north'], does: 'Mute' },
]

const { pad } = useControls({
  controls: CONTROLS,
  onAction: (action, source) => {
    if (action === 'main' && !running) return false // Space keeps its default here
    run(action)
  },
  enabled: open,
})
```

- **`action`** is the screen's name for what happens. **`onAction`** says
  what it means now, from the screen's state: the hook only turns an
  input into a name and a source. One action can mean different things
  in different states (the main button starts, then pauses, then runs
  again), and that stays in the screen, where the state is.
- **`keys`**: `KeyboardEvent.key` values (`'ArrowLeft'`, `'Escape'`,
  `'PageUp'`, `'?'`, `'Home'`), `'Space'` for the space bar, a single
  letter in either case, and `'Ctrl+'` before any of them.
- **`buttons`**: by place on the pad, never by letter, because Xbox and
  Nintendo pads print different letters in the same place. `south`,
  `east`, `west`, `north` are the face buttons; `l1` `r1` the bumpers,
  `l2` `r2` the triggers, `select` `start` the two small middle buttons
  (Xbox's View and Menu), `l3` `r3` a stick pressed in; `up` `down` `left`
  `right` the D-pad; `lsUp` … `rsRight` a stick pushed that way.
- **`repeat`**: fires again while held. A key repeats at the keyboard's
  own pace; a button fires again after 400 ms, then every 130 ms. Leave
  it off for anything that switches or jumps, so a held key or button
  doesn't flip it back and forth.
- **`does`**: the legend's words. Controls with the same words share a
  row, in the order they first appear; one with none isn't in the legend.
- **`enabled`** (default true): off, nothing is listened to and `pad` is
  `none`. Turn it on for as long as the screen that owns the controls is
  open.
- **`sticks`**: `{ left?, right? }`, each `(x, y, elapsedMs)`, called each
  frame a stick is past a 0.2 dead zone, its position rescaled to 0 to 1
  (each axis -1 to 1, up negative), with the milliseconds since the last
  frame: for something that follows the stick, such as moving a large
  page. They and the stick's four direction names are independent: bind
  either, or both.
- **`dominantStick`** (default false): of a stick's two axes only the
  further one counts as down, so a diagonal is one direction, not two:
  for moving a focus or a cursor one step at a time.

`controls`, `onAction` and `sticks` are read through refs, so a new array
or function each render subscribes nothing again.

### Keys

One `keydown` listener on `window`, in the capture phase, so a dialog
that takes a key on the way up doesn't hide it.

- A press with **Alt or Meta** down is left alone.
- A press in an **`input`, `textarea`, `select` or `contenteditable`**
  belongs to it.
- **Space and Enter** in a `button`, a link, a `summary`, or an element
  whose role takes them (`button`, `switch`, a menu's `menuitem`,
  `menuitemcheckbox` and `menuitemradio`, `option`, `tab`, `checkbox`,
  `radio`) press that element instead.
- A binding with **`Ctrl+`** needs Ctrl down; one without needs it up.
  Shift isn't looked at: `?` arrives as `?`.
- A **held key** (`event.repeat`) fires only a control with `repeat`.
- The key's **default is prevented** unless `onAction` returns `false`,
  which leaves it (the page scrolls, the arrow moves a slider); its
  repeats then keep it too. Propagation is never stopped, so a widget's
  own key handler still runs.

### The pad

While enabled, the hook reads `navigator.getGamepads()` once (a pad may
already be showing from an earlier screen), listens for
`gamepadconnected` and `gamepaddisconnected`, and reads the pads each
animation frame **only while one is connected**.

- Only pads the browser maps as **`standard`** are read. A name is down
  when it is down on any of them: a button when pressed or past half way
  (the triggers are analog), a stick direction past 0.6, and up again
  under 0.4, so a stick resting near the edge doesn't chatter.
- **A press fires its controls once.** A held one with `repeat` fires
  again after 400 ms and then every 130 ms.
- **What is already down when reading starts fires nothing** until it's
  let go: on enable, on connect and when the tab is shown again, the first
  frame only records. So a button held across a screen change can't fire
  on the next screen.
- **`pad`** is `connected` when any pad is `standard`, `unsupported` when
  only pads the browser can't map are there, else `none`. It's the hook's
  only state: a frame with nothing new re-renders nothing.
- A hidden tab draws no frames, so the pad does nothing there.

### What a screen must know

- **The first press only connects.** Browsers show a pad to a page on
  its first button press, and that press does nothing else. Say so where
  it would surprise: a short message the first time `pad` becomes
  `connected` ("Controller connected · A starts").
- **A pad press may not count as a click.** Anything a browser allows
  only after one (real full screen, the first sound on a page nobody has
  clicked or typed in) may be refused from the pad: catch the refusal and
  carry on without it, or say what to press instead.
- **Say on screen when `pad` is `unsupported`**: the pad is there, but
  nothing it does will work. Most pads have a mode the browser maps
  (X-input on most PC pads).
- **The keys and the mouse stay whole.** A pad adds a way in; every
  action a screen offers on the pad stays reachable without it.

## The legend and the glyphs

```tsx
const ROWS = legendRows(CONTROLS)

<ControlsLegend rows={ROWS} showButtons={pad === 'connected'} />
```

- **`legendRows(controls)`** gives `{ keys, buttons, does }[]`: the keys
  already as keycaps say them (`keyLabel`: `ArrowLeft` → `←`, `PageUp` →
  `PgUp`, `PageDown` → `PgDn`, `Escape` → `Esc`, `Space`, `Ctrl+ArrowLeft`
  → `Ctrl+←`, a letter in capitals). Add or change rows before drawing
  them for what isn't a control (`{ keys: ['Drag'], buttons: [], does:
  'Move the page' }`).
- **`ControlsLegend`** (`rows`, `showButtons`, `letters?`, `className?`):
  a `<dl>`, one column and two from `sm`. Each row is its keycaps
  (bordered, mono), its glyphs when `showButtons`, then what it does in
  the muted colour. A row with buttons and no keys shows only when
  `showButtons`. Pass `pad === 'connected'`, so the column comes with the
  pad and goes with it; title the list "Keys", or "Keys and Buttons" with
  a pad.
- **`PadGlyph`** (`button`, `letters?`): one button, the size of a `Kbd`,
  in `currentColor`. A face button is a round cap with its letter; a
  bumper, trigger, View, Menu or stick click a rounded one; a D-pad
  direction a small cross with that arm lit; a stick direction a ring
  with the stick's letter and an arrowhead. Each has an `aria-label` in
  words ("A button", "D-pad left", "Right bumper").
- **`PadGlyphs`** (`buttons`, `letters?`): a row of them that draws all
  the D-pad directions given as one cross with those arms lit, and each
  stick's as one ring, so "previous / next" is two glyphs, not four.
- **`letters`**: `xbox` (default) is A B X Y for south, east, west,
  north, then LB RB LT RT, View, Menu, LS, RS. `nintendo` is B A Y X, L R
  ZL ZR, −, +, LS, RS. Pick the set of the pad the app expects; a pad of
  another layout still works, with the other letters.
- **On a button**, a glyph says which pad button presses it: put
  `{pad === 'connected' && <PadGlyph button="south" />}` before its icon.
  Show none before a pad connects.

## A grid of cards

A screen whose pad picks one of many cards (covers, tiles) keeps the
focus with `useGridFocus`, and moves it from its own controls. The hook
binds no buttons: one table of controls and one legend, as above, and the
screen decides what A and B mean.

```tsx
type Action = 'up' | 'down' | 'left' | 'right' | 'open'

const CONTROLS: readonly Control<Action>[] = [
  { action: 'up', buttons: ['up', 'lsUp'], repeat: true, does: 'Move' },
  { action: 'down', buttons: ['down', 'lsDown'], repeat: true, does: 'Move' },
  { action: 'left', buttons: ['left', 'lsLeft'], repeat: true, does: 'Move' },
  { action: 'right', buttons: ['right', 'lsRight'], repeat: true, does: 'Move' },
  { action: 'open', buttons: ['south'], does: 'Open' },
]

const grid = useGridFocus({ rememberAs: 'books' })
const { pad } = useControls({
  controls: CONTROLS,
  onAction: (action) => (action === 'open' ? grid.press() : grid.move(action)),
})

// Coming back to the screen: the ring on the card left last, with a pad only.
useEffect(() => {
  if (pad === 'connected') grid.restore()
}, [pad, grid])
```

- **The items** are the elements marked `data-grid-item="<key>"` under
  `within()` (default: the whole page) that are drawn. `DataTable`'s card
  layouts mark every card with its row id and `tabIndex={-1}`: focusable
  from code, not in the Tab order. Anything else marks its own.
- **`move(direction)`** (`'up' | 'down' | 'left' | 'right'`): with no
  card focused, the remembered one if it's drawn, else the first in view.
  Otherwise the nearest that way by where the cards are drawn, so it
  follows a wrapping grid at any width and crosses a grouped list's
  headings: left and right along the row, up and down to the nearest row
  and the closest card in it. At an edge it stays and returns `false`; it
  never wraps to the next row. The card is scrolled into view.
- **`press()`** clicks the focused card's `[data-grid-main]` (mark the
  card's main button with it), else its first link. `false` with nothing
  to press.
- **`focusedKey()`**: the focused card's key, for an A that does
  something no single control on the card does.
- **`restore()`** focuses the remembered card if it's drawn, scrolled to
  the middle. The key is kept in sessionStorage
  (`ui-foundation:grid-focus:<rememberAs>`), so it outlives a route away
  and back or a reload, not the tab. **`forget()`** drops it, for a view
  that changed what's listed.
- **The ring** is a 3px outline in the ring colour, 2px out, around the
  whole card, while the card has `data-grid-focused`. The hook sets it on
  focus and takes it off when the card loses focus, so a click elsewhere
  or a Tab away removes it, and a mouse user never sees one. It isn't
  `:focus-visible`: browsers differ on whether a focus from code shows it.
  A card of your own draws the same from `data-grid-focused`.

## Testing with a pad

`fakeGamepad(page, { mapping?, id? })`, called before `goto`, puts a
stand-in pad behind `navigator.getGamepads()` (17 buttons, 4 axes,
`mapping: 'standard'` unless told otherwise), not yet connected.

```ts
import { fakeGamepad } from '@tristan2828/ui-foundation/testing'

test('A starts the run', async ({ page }) => {
  const pad = await fakeGamepad(page)
  await page.goto('/player')
  await pad.connect()
  await pad.press('south')
  await expect(page.getByRole('status')).toHaveText('Running')
})
```

- **`connect()`** shows the pad and dispatches `gamepadconnected`;
  **`disconnect()`** takes it away and dispatches `gamepaddisconnected`.
- **`hold(button)`**, **`release(button)`** and **`tilt('left' | 'right',
  x, y)`** only set the stand-in; the page reads it on its next frame. A
  stick direction name (`lsLeft`) held tilts that stick fully.
- **`press(button)`** holds, waits two animation frames, releases and
  waits two more.
- **The first press only connects**, here too: to test it, `hold` before
  `connect()`, then `release`.
- **With the fake clock paused** (`clock.pauseAt`) no frame is drawn, so
  `press()` would wait for ever. There, `hold`, `clock.fastForward(50)`,
  `release`, `clock.fastForward(50)`: each `fastForward` draws one frame.
- **`{ mapping: '' }`** is a pad the browser can't map: `pad` is
  `unsupported` and nothing fires.
