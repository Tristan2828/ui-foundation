# Couch Screens: an App for a TV and a Controller

<!-- index: written by `npm run docs:index` in the package from the headings below; never edit it by hand -->
## Index

- [Setting an app up](#setting-an-app-up) · lines 60–100
- [Actions and the hint bar](#actions-and-the-hint-bar) · lines 102–144
- [A remote](#a-remote) · lines 146–191
- [Focus](#focus) · lines 193–250
  - [Where a page starts](#where-a-page-starts) · lines 218–239
  - [Moving focus from code](#moving-focus-from-code) · lines 241–250
- [Pages](#pages) · lines 252–316
  - [Card sizes](#card-sizes) · lines 281–316
- [A section's own colour](#a-sections-own-colour) · lines 318–346
- [Menus, dialogs and toasts](#menus-dialogs-and-toasts) · lines 348–378
- [Typing](#typing) · lines 380–400
- [The player](#the-player) · lines 402–452
- [Testing a couch screen](#testing-a-couch-screen) · lines 454–482
- [Trying it on a TV](#trying-it-on-a-tv) · lines 484–497

<!-- /index -->

An app used from across the room, with a game controller, on a TV: a rail,
rows of cards, menus, an on-screen keyboard, a player. One thing on screen
is focused at a time, with a ring around it, and the controller, the arrow
keys and the mouse all move it. The kit owns that focus and the parts a
couch screen is built from. The app keeps what knows its records: which
rows there are, what a card can do, the video itself.

Everything is imported from `@tristan2828/ui-foundation/tv`, a separate
entry, so a desk app never loads it. Its styles come with the package's
own. For a pad on a desk screen, read [`controls.md`](controls.md)
instead; its rules for keys, buttons and `does` hold here too.

| Part | What it does |
|---|---|
| `TvShell` | The frame: the rail, the page, the hint bar, going back. Holds the app's one `FocusProvider` |
| `TvPage`, `PillTabs` | A page's title, and tabs under it |
| `Shelf`, `CardGrid` | Cards in a row that scrolls sideways, or in rows that wrap |
| `MediaCard`, `MediaRow`, `MediaBadge` | A record as a card, or as a row; the badge in a card's corner |
| `TvList`, `TvRow`, `TvButton` | A column of rows (settings, sections); a button |
| `BASE_CONTROLS` | The kit's own actions, with their keys, buttons and names on a remote |
| `HintBar` | What the buttons do now (`TvShell` and `PlayerChrome` draw it) |
| `TvLoading`, `TvErrorState` | A shelf on its way; what failed, with one button |
| `ActionMenu`, `TvDialog` | What a card can do, with sub-pages; a question that starts on Cancel |
| `TvToaster`, `tvNotify` | What just happened, with an Undo on a button |
| `useDiscardGuard` | Asks before Back throws away changes |
| `OnScreenKeyboard`, `TvTextField`, `TextEntry` | Keys to type with, the text being typed, and both over the page |
| `PlayerChrome`, `SeekBar`, `useIdleChrome` | What is drawn over a video, and when it hides |
| `PLAYER_CONTROLS`, `chapterStep`, `currentChapter`, `formatClock` | A player's buttons, its chapters, a time |
| `accent`, `usePageAccent`, `Accent` | A section's own colour: on one item, on a page, around a part (the last two are the package's main entry's) |
| `Focusable`, `useFocusable`, `FocusGroup` | A focusable item or a group of the app's own |
| `useFocusRestore`, `useFocus`, `useFocusActions` | Where a page starts, moving focus from code, a page's actions |
| `useFocusedKey`, `useFocusWithin`, `useInputMode`, `usePad`, `useShownCount` | What is focused, what is in use, how much of a paged row is loaded |
| `tvFocus`, `pressOnClock` | Playwright helpers (`@tristan2828/ui-foundation/testing`) |

In the foundation repo, `src/tv/app.fixtures.tsx` is a whole couch app
made of these alone: read it for a page of each kind.

## Setting an app up

`data-density="extra-large"` goes on `<html>` in `index.html`. `TvShell`
is the layout route, inside the Router:

```tsx
type Action = 'queue' | 'menu' | 'undo'

const CONTROLS: readonly Control<Action>[] = [
  { action: 'queue', keys: ['x'], buttons: ['west'] },
  { action: 'menu', keys: ['m'], buttons: ['start'] },
  { action: 'undo', keys: ['u'], buttons: ['select'] },
]

const SECTIONS: readonly TvSection[] = [
  { key: 'home', label: 'Home', to: '/' },
  { key: 'shows', label: 'Shows', to: '/shows', count: 12 },
]

<TvShell brand="evening" sections={SECTIONS} footer={FOOTER} controls={CONTROLS}>
  <Outlet />
  <TvToaster />
</TvShell>
```

- **The current section** is the one whose `to` the path starts with.
- **A on a section** opens it and puts focus in its page. Moving along
  the rail opens nothing; the same goes for tabs.
- **Back**, when nothing on the page takes it: on a section's own page,
  focus goes to the rail; deeper, to the page before; in the rail,
  nowhere, unless the app says so (`onBackAtRail`, "A remote"). It reads
  the browser's history, so use a browser or hash router, not a memory
  one. Pressed before a page just opened is drawn, it waits for that page
  and goes back from it, to the card that was left.
- **One `FocusProvider` in an app.** `TvShell` has it, so every page goes
  inside the shell, the player too ("The player").
- **Sizes follow the screen's width**: a page looks the same at 1920 and
  3840 wide, whatever the TV's scaling, and reflows below 1440. This
  holds only for `rem`, so never size anything in `px` or `vw`.
- **Semantic tokens and Title Case as everywhere.** `focused:` styles
  what is focused; `input-mouse:` applies while the mouse is in use.

## Actions and the hint bar

The directions (the arrows, the D-pad, the left stick), `select` (Enter,
A) and `back` (Escape, Backspace, B) are built in. The app's `controls`
name the rest; what one means is said where it applies:

```tsx
<MediaCard
  id={`inbox-${video.id}`}
  shape="landscape"
  image={video.thumbnail}
  title={video.title}
  meta={video.channel}
  does="Play"
  onSelect={() => navigate(`/play/${video.id}`)}
  actions={{
    queue: { does: 'Add to Queue', run: () => queue(video) },
    menu: { does: 'More', run: () => openMenu(video) },
  }}
/>
```

- **Who hears an action**, the first to take it ending it: the focused
  item, the groups around it from the inside out, then the page
  (`useFocusActions`). A handler that returns `false` passes it on. It is
  told whether `'pad'` or `'key'` asked.
- **`does`** puts an action in the hint bar while it applies. One with no
  words still works and isn't listed. A hint that doesn't fit is left out
  whole, so keep the words short and the most useful action first in the
  table.
- **Back is never listed by itself.** A page that wants it there says
  `useFocusActions({ back: { does: 'Back', run: () => false } })`.
- **One button can be several actions** (X queues a card and opens a
  player's chapters), and every one of them fires. So never have two on
  one button taken on the same screen.
- **A list of every button** (a legend, a guide) takes the kit's own rows
  from `BASE_CONTROLS`, ahead of the app's table:
  `legendRows([...BASE_CONTROLS, ...CONTROLS].map((row) => ({ ...row, does: WORDS[row.action] })))`
  ([`controls.md`](controls.md) has `legendRows`). They are the rows the kit
  binds, so never write them out again, and never put them in `controls`.
  Each has its button on a remote as `remote`.
- **Every action needs a key too**, except one that only types
  ("Typing").

## A remote

A couch app on an Android TV can have only the TV's own remote: the
arrows, OK, Back, Play/Pause, Rewind and Fast-Forward, which reach the page
as keys (`Enter` for OK, `Escape` for Back, `MediaPlayPause`, `MediaRewind`,
`MediaFastForward`). Three props of `TvShell` make it enough, each on its
own:

```tsx
const CONTROLS: readonly Control<Action>[] = [
  { action: 'queue', keys: ['x'], buttons: ['west'] },
  { action: 'menu', keys: ['m'], buttons: ['start'], remote: 'Hold OK' },
]

<TvShell
  controls={CONTROLS}
  remote={onTheTv}
  holdSelect="menu"
  onBackAtRail={(section) => (section.key === 'home' ? leave() : navigate('/'))}
  …
>
```

- **`remote`** says the keys are a remote's: `useInputMode()` is `remote`
  where it would be `keys`, from the start. Hints then name its buttons,
  and an action with no `remote` in the table is left out of them. The kit
  names the directions, `select`, `back` and `PLAYER_CONTROLS`' own. A pad or the mouse used
  beside it shows its own hints until the next press of the remote.
- **`holdSelect`** names the action that holding OK (Enter, or the pad's A)
  for half a second runs: a card's menu, the player's. Where something takes
  that action now, a short press acts on the release, and letting go after a
  hold does nothing. Everywhere else a press acts at once. So take the
  action only where it does something. A press whose focus moved or whose
  page changed before the release does nothing. It works with or without
  `remote`.
- **`onBackAtRail`** is called when Back is pressed in the rail, with the
  section the page is in: the place to leave the app. A Back pressed before
  a page just opened is drawn never calls it.
- **What has no button** has to be in a menu: every action of a card in its
  own, and a player's chapters and captions in the player's. A toast's Undo
  isn't shown with the remote unless its action has a `remote`, so what it
  takes back needs another way.
- **Typing** is on the on-screen keyboard, as with a pad: Back deletes a
  letter, and with nothing typed goes back. Its keys take no hold.
- **Words that name a button** in the app's own text ("Press A to Play")
  follow `useInputMode()`.

## Focus

An item is anything with an `id`: every focusable part here, or the app's
own `Focusable` (a `<button>`) or `useFocusable` (props to spread). Keys
are unique among the items drawn at once, so a record that shows in two
rows is `queue-12` in one and `inbox-12` in the other. `ItemProps` is the
type of what every such part takes, for a component of the app's own that
passes it on.

- **Moving** picks the nearest item inside the group first, then the next
  group that way. A row gives back the card it was left on; one never
  visited gives the card straight below or above. A held direction stops
  at the end of its row.
- **`FocusGroup`** (`name`) makes a group of the app's own items. `enter`
  is where focus lands: `remembered` (the default), `current` (a list of
  sections) or `first`. `backTo="parts"` sends Back to another group
  first, for a panel beside its list.
- **An item that goes** hands focus to its neighbour, an emptied row to
  the next row. Write no code for it: remove the record and that's all.
- **`trap`** keeps focus and every action in a group while it is drawn,
  with `onClose` as its Back. The menu, the dialog and `TextEntry` are
  traps. One with nothing focusable in it hears every action itself. With
  `toastUndo` it lets one action in, a toast's Undo ("Menus, dialogs and
  toasts").

### Where a page starts

```tsx
useFocusRestore({ ready: !query.isPending, fallback: ['resume'] })
```

**Every page calls it, once.** After Back or a reload, focus lands where
it was; otherwise on the first of `fallback` that is drawn, else in the
page. `ready` is false while the cards are loading, so focus waits for
them.

A row that loads a page at a time keeps how far it got with
`useShownCount(name, pageSize)`, so the card Back returns to is there:

```tsx
const [count, showMore] = useShownCount('history', 40)
const { data } = useHistory({ limit: count })

<Shelf name="history" title="History" total={data.total} onNearEnd={() => data.items.length < data.total && showMore()}>
```

Call `showMore` only while there are more: it adds a page each time.

### Moving focus from code

`useFocus()` gives `focus(key)`, for an item that is drawn, and
`request(keys, { group })`, for one that will be. A request is met by what
is on screen when it is made: after a `navigate()` that is still the old
page, so make it in an effect on the new one. While one waits, an item
that leaves isn't replaced: nothing is focused until the request is met or
a direction is pressed. A menu or dialog that closes still gives focus
back, and the request takes it once its item is drawn. Never call
`.focus()` on an element, and never wait with a timer.

## Pages

- **A page that fits the screen isn't scrolled**: its title stays in view
  with focus on a button at its foot. A longer one is scrolled to keep
  what is focused in the middle. Take none of the shell's room at the foot
  back with a negative margin.
- **`Shelf`** goes straight in the page, not inside a padded box: its row
  runs to the screen's edge. `total` shows the focused card's place ("7
  of 125"). `empty` is a line for no cards; without it an empty row isn't
  drawn.
- **`CardGrid`**'s `minCard` is the narrowest a card gets, in `rem`
  (default `20rem`; about `12rem` for portrait ones).
- **`MediaCard`**: `art` is drawn until `image` has loaded and when it
  can't. Text in `topLeft` and `bottomRight` gets a badge; one in the main
  colour is `<MediaBadge tone="primary">`, never a pill of the app's own,
  which wouldn't change size with the rest. `progress` is 0 to 1.
- **Smaller cards** ("Card sizes" below) take two title lines and small
  badges from custom properties, not props.
- **`TvRow`**: `value` is a setting's value; `checked` draws a switch, and
  A runs `onSelect`, which changes it.
- **`MediaRow`**'s `current` is the one a list is entered at, drawn
  filled: the next episode in a season, with `enter="current"` on its
  `TvList`. The list is entered there every time, not at the row last
  used; Back to the page still lands on the row it was left on.
- **Loading and failing**: `TvLoading` while a page loads.
  `TvErrorState` takes the page's `AppError` and shows Try Again when that
  can help, else Go Back, so a failed page always has something focused. A
  lapsed proxy sign-in shows Go Back: signing in again needs a keyboard.

### Card sizes

A card is as wide as its shape's custom property in a `Shelf` (its column
in a `CardGrid`), and its words and badges follow others. Set them on
`<html>` or on any part of a page, for one shape or both:

```css
.small-cards {
  --tv-landscape-width: 9.25rem; /* default 22rem; portrait 12.75rem */
  --tv-landscape-title-lines: 2; /* default 1 */
  --tv-landscape-title-size: 1.125rem;
  --tv-landscape-title-leading: 1.35rem;
  --tv-landscape-meta-size: 1.0625rem;
  --tv-landscape-meta-leading: 1.4rem;
  --tv-landscape-badge: small; /* default normal */
}
```

`--tv-portrait-…` are the same for 2:3 cards. Unset, each is as the
density has it. Sizes and leadings are lengths in `rem`.

- **From 2 `title-lines`** (up to 5), a shorter title keeps no empty line,
  and a focused card shows more of a longer one, with its `meta` under it:
  up to 4 lines in a `Shelf` and 3 in a `CardGrid`, whose rows are closer.
  That is drawn over the gap below: nothing moves, and the page scrolls for
  it only where the foot of the screen would cut it off.
- **Focus never shows fewer lines than rest.** With `title-lines` at the
  limit or past it (4 or 5 in a shelf, 3 to 5 in a grid), a focused title
  has as many lines as at rest, and a longer one stays cut.
- **Four lines need the small type above.** At the density's own size, two
  at rest and four focused cover about 1rem of the next shelf's heading: set
  `--tv-focus-title-lines: 3` with it. A grid's 3 is clear at both sizes.
- **The words are drawn on `background`**, so keep such cards on the page
  itself, not in a `Card`.
- **An older browser** without CSS style queries keeps one line and the
  full-size badge.

## A section's own colour

A section can wear a second main colour, and so can its cards on a page
that mixes sections ("Section accents" in
[`design-language.md`](design-language.md) has the names and the rules):

```tsx
function ClipsLayout() {
  usePageAccent('red') // from '@tristan2828/ui-foundation'
  return <Outlet />
}

<MediaCard id={clip.id} accent="red" title={clip.title} … />

<TvShell brand={<Accent accent="app" render={<span />}>evening</Accent>} … />
```

- **A page or a section**: `usePageAccent` in it. The rail, the ring, the
  menus, the dialogs and the toasts wear it until the page goes.
- **One card**: `accent` on a `MediaCard`, `MediaRow`, `TvRow`,
  `TvButton` or `Focusable` (an item made with `useFocusable` goes inside
  an `<Accent>`). The ring is its colour while
  focus is on it, and an `ActionMenu` or `TvDialog` opened from it wears it
  too, wherever the page keeps them. The rest of the page never changes as
  focus moves.
- **`accent="app"`** keeps the app's own colour inside a page that wears
  another.
- **A `danger` button is quiet in the red**, so it never reads as the main
  button beside it.

## Menus, dialogs and toasts

- **`ActionMenu`** takes `items`: each with `onSelect`, or with `items` of
  its own for a sub-page. `checked` marks one of a set, and the menu opens
  on it. Selecting closes the menu unless the item says `keepOpen`.
- **`TvDialog`** opens on Cancel, so a stray A does nothing. Use it for
  what can't be undone, and an Undo for everything else.
- **`tvNotify('Removed', { undo })`** shows for 4 seconds, 6.5 with an
  Undo. The Undo is an action of the app's table (`undo`, or the one named
  by `TvToaster`'s `undoAction`), since focus never goes to a toast. Only
  the newest toast can be undone; with nothing to undo, a page's own
  handler for that action hears it.
- **An Undo inside a trap** can be pressed only when the trap says so:
  `toastUndo` on its `FocusGroup`, which the player's has. The toast is
  then asked before the trap's own `actions`, as it is before the page's.
  A menu, a dialog and `TextEntry` keep the action to themselves, over a
  player with `toastUndo` too, until they close. So offer no Undo from
  something that leaves one of them open.
- **A toast is drawn over an open menu or dialog**, with its Undo hidden
  while it can't be pressed. The Undo is back if the menu closes while the
  toast is up.
- **A toast goes with its `TvToaster`:** a desk screen opening next doesn't
  draw it, and another `TvToaster` opening in its place keeps it. Call
  `tvNotify` on couch screens only: one called once a desk screen is up
  (by a request that ends late) takes that screen down.
- **The controller coming and going** is said by `TvToaster`. A browser
  shows a pad only at its first press, so "Controller connected" comes
  then, after every load.
- **`useDiscardGuard({ dirty, onDiscard })`** returns `guard`, to render
  in the page. It covers Back only: choosing another section in the rail
  leaves without asking.

## Typing

`TvTextField` shows the text. With the pad or a remote it is a display, and the
keyboard beside it types; with the keys or the mouse it is a text box. A
search page puts both in the page, with `layout="search"`; anything else
is a `TextEntry`, which asks over the page.

- **Shortcuts** for Space, submit, Shift and the symbols page are actions
  of the app's table, named by `spaceAction`, `submitAction`,
  `shiftAction` and `pageAction` (`TextEntry` uses their defaults,
  `secondary`, `menu`, `shift` and `symbols`). Give an action used for
  this no letter keys, or typing that letter would run it.
- **B deletes** a letter, and with nothing typed goes back. Escape goes
  back at once.
- **On a search page**, a letter typed on a real keyboard while the pad
  is in use does nothing until an arrow has been pressed. `TextEntry`
  takes it.
- **The text box takes focus as it appears**, except on Back, where
  focus goes to the item the page was left on. Keep the text in state
  that outlives the page (not the URL, where each letter would be a new
  history entry), so the results are there to land on.

## The player

The player is a page of the shell, drawn over all of it. Nothing in it
takes focus: its group is a trap, so it hears every action itself and the
rail behind can't be reached. Its hint bar is `PlayerChrome`'s own.

```tsx
const { visible } = useIdleChrome({ hold: paused || menuOpen })

<FocusGroup
  name="player"
  trap
  toastUndo
  onClose={() => navigate(-1)}
  className="fixed inset-0"
  actions={{
    playPause: { does: paused ? 'Play' : 'Pause', run: togglePaused },
    seekBack: { does: '10 Seconds', run: () => seekBy(-SEEK_SECONDS) },
    seekForward: { does: '10 Seconds', run: () => seekBy(SEEK_SECONDS) },
    left: () => seekBy(-SEEK_SECONDS),
    right: () => seekBy(SEEK_SECONDS),
    up: () => seekTo(chapterStep(position, chapters, 'next') ?? position),
    down: () => seekTo(chapterStep(position, chapters, 'previous') ?? position),
  }}
>
  <PlayerChrome visible={visible} title={title} back="Home" seek={{ position, duration, chapters }}>
    <video … />
  </PlayerChrome>
</FocusGroup>
```

- **`PLAYER_CONTROLS`** goes into the app's table, whole or in part:
  `playPause`, `seekBack`, `seekForward`, `seekBackLong`,
  `seekForwardLong`, `chapterPrev`, `chapterNext`, `chapters`, `captions`
  and `menu`. Leave out the app's own action of the same name.
- **Take `playPause`, never `select`**: both are on A and Enter, and both
  fire. An item in focus keeps Enter for itself.
- **The media keys** play, pause and seek too. A Play/Pause the browser has
  already answered itself, by starting or stopping the page's media, isn't
  counted again.
- **`chapterStep`** returns the seconds to go to, or null for nowhere.
- **The chrome hides** 3.5 seconds after the last press or mouse move,
  the cursor with it, unless `hold`. For a first press that only brings
  it back, start a handler with `if (!bump()) return`.
- **`--tv-chrome-inset`**, on `<html>`, is the height of what is drawn at
  the bottom while it shows. Toasts sit above it; put captions there too.
- **A stretch the player skips by itself** (a sponsor) is said with an
  Undo that goes back to it: `tvNotify('Skipped a sponsor', { undo })`.
  `toastUndo` on the group is what lets it be pressed. After an Undo, don't
  skip that stretch again.
- **Menus** over the video go inside the group.

## Testing a couch screen

```ts
import { fakeGamepad, tvFocus } from '@tristan2828/ui-foundation/testing'

test('a removed card hands focus to the next', async ({ page }) => {
  const pad = await fakeGamepad(page)
  await page.goto('/')
  await pad.connect()
  const { expectKey } = tvFocus(page)
  await expectKey('inbox-1')
  await pad.press('north')
  await expectKey('inbox-2')
})
```

- **A remote** is `page.keyboard`: `down('Enter')`, wait for the menu,
  `up('Enter')` for a hold. Playwright's keyboard has no media keys, so
  dispatch a `keydown` with that `key`.
- **`tvFocus(page)`**: `expectKey(key)`, `expectOne()` (one item is
  focused, no more and no fewer), `focused()`, `key()` and `mode()`.
- **Walk each page twice**, with the pad and with the arrow keys, and
  check Back lands on the card it left.
- **Time** (a held direction, the chrome hiding) runs on Playwright's
  clock: `page.clock.install()` before `goto`, `pauseAt` once the page is
  up, then `pressOnClock(page, pad, button)`, where `pad.press` would wait
  for ever. A toast is drawn after about 50 ms of it.
- **Find a toast by its text**: "Controller connected" may be up as well.
- **Find a menu's items by role and name**: their keys are the kit's own.

## Trying it on a TV

A test can't say whether a screen reads from the couch. Before a couch
screen is done, use it on the TV it is for, with the real controller:

1. Run the app on the PC the TV is plugged into, and open it there at its
   `localhost` address, full screen (F11). Browsers may refuse a
   controller to a page that is neither `localhost` nor `https`.
2. Press a button: "Controller connected" shows. "This controller can't
   be read" means another mode (X-input on most).
3. From where you sit, check that the smallest text reads, that the ring
   is easy to find after a glance away, and that holding a direction moves
   at a speed you can stop.
4. Go into every page and back out with B alone.
