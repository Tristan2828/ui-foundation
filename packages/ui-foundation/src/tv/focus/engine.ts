import { createEntries } from './entries'
import {
  afterLoss,
  enterGroup,
  meetRequest,
  nextFocus,
  placeOf,
  remember,
  restoreRequest,
  trapsAfter,
  type Direction,
  type Enter,
  type FocusRequest,
  type GroupBox,
  type OpenTrap,
  type Place,
  type Rect,
  type Snapshot,
} from './rules'
import { bringIntoView } from './scroll'

// The focus engine: one focused item across a whole app, moved by a pad, the
// arrow keys and the mouse. Nothing registers an item: the page is the
// registry. An item is a drawn element with `data-focus-item`, a group one
// with `data-focus-group`, and both are read, with where they are, at each
// press, so a place is never stale. rules.ts decides, this applies: it marks
// the item `data-focused`, gives it the browser's focus, scrolls to it,
// remembers it, and watches the page for a request met, a trap opened or
// closed and the focused item leaving. React-free; focus-provider.tsx owns one.

export type InputMode = 'pad' | 'keys' | 'remote' | 'mouse'
export type InputSource = 'pad' | 'key'

/** What an action does, told whether the pad or a key asked for it; `does` is its words in a hint bar. A handler that returns `false` passes the action on. */
export type FocusAction = ((source: InputSource) => boolean | void) | { does: string; run: (source: InputSource) => boolean | void }
export type FocusActions<A extends string> = Partial<Record<A | 'select' | 'back' | Direction, FocusAction>>

/** An item's, a group's or the page's handlers, changed in place each render. */
export type Handlers = {
  actions?: FocusActions<string>
  does?: string
  onClose?: () => void
  backTo?: string
  /** The page's: a toast's Undo. */
  isToast?: boolean
  /** A trap's: it lets a toast's Undo in. */
  toastUndo?: boolean
}

/** A page's restore, from its mount until it is met or dropped. */
export type RestoreHold = { readonly saved: string | null }

type Pending = {
  request: FocusRequest
  /** A page's restore, asked for but not ready yet: nothing meets it. */
  hold?: RestoreHold
  waiting: boolean
  /** The item offered focus while a page's restore waits: pressing it leaves the restore to land. */
  offered?: string
  /** The root it was asked in: a trap opening over it doesn't wait for it. */
  root: string
  /** A hold made with a trap open: what that trap gives focus back to is the last page's. */
  underTrap?: boolean
}

/** What the app's table and `TvShell` say of the buttons the engine hears itself. */
export type EngineButtons = {
  /** The keys are a TV's own remote. */
  remote: boolean
  /** The action a held Enter or a held bottom pad button runs. */
  hold: string | undefined
  /** The actions on Enter, on the pad's bottom button and on the Play/Pause key. */
  key: readonly string[]
  pad: readonly string[]
  media: readonly string[]
}

/** A press that may turn into a hold: its actions wait for the release. */
type Press = {
  source: InputSource
  actions: readonly string[]
  timer: ReturnType<typeof setTimeout>
  on: { item: string | null; trap: string | undefined; entry: string; address: string | null }
}

type Page = { root: Element; snapshot: Snapshot; elements: Map<string, HTMLElement> }

const ITEM = '[data-focus-item]'
const GROUP = '[data-focus-group]'
const TRAP = '[data-focus-trap]'
const FOCUSED = 'data-focused'
const NO_HOLD = '[data-focus-no-hold]'
const TYPING = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

/** The mouse takes over after this far with no pause... */
export const MOUSE_TRAVEL = 24
/** ...longer than this, so a knocked table doesn't. */
export const MOUSE_PAUSE_MS = 400
/** Enter or the pad's bottom button is held after this long. */
export const HOLD_MS = 500
/** Media that started or stopped by itself this soon before a Play/Pause key was the browser answering that key. */
export const MEDIA_KEY_MS = 250

const DIRECTIONS: readonly string[] = ['up', 'down', 'left', 'right'] satisfies Direction[]
const isDirection = (action: string): action is Direction => DIRECTIONS.includes(action)

const isDrawn = (el: Element) => el.getClientRects().length > 0
const keyOf = (el: HTMLElement) => el.dataset.focusItem ?? ''

const run = (action: FocusAction, source: InputSource) => (typeof action === 'function' ? action(source) : action.run(source)) !== false
const wordsOf = (action: FocusAction) => (typeof action === 'function' ? undefined : action.does)

// The history entry the address is on, as `location.key` names it, from what
// React Router keeps in `history.state`; null where it keeps nothing there.
function addressEntry(): string | null {
  const state = window.history.state as { idx?: unknown; key?: string } | null
  return typeof state?.idx === 'number' ? (state.key ?? 'default') : null
}

function rectOf(el: Element): Rect {
  const { top, bottom, left, right } = el.getBoundingClientRect()
  return { top, bottom, left, right }
}

function groupBox(el: HTMLElement): GroupBox {
  return {
    kind: 'group',
    key: el.dataset.focusGroup ?? '',
    rect: rectOf(el),
    enter: (el.dataset.focusEnter as Enter | undefined) ?? 'remembered',
    trap: el.matches(TRAP),
    children: [],
  }
}

const drawnTraps = () => Array.from(document.querySelectorAll<HTMLElement>(GROUP + TRAP)).filter(isDrawn)

export type FocusEngine = ReturnType<typeof createFocusEngine>

export function createFocusEngine({ remote = false }: { remote?: boolean } = {}) {
  const entries = createEntries()
  const listeners = new Set<() => void>()
  const activity = new Set<() => void>()
  const itemHandlers = new Map<string, Handlers>()
  const groupHandlers = new Map<string, Handlers[]>()
  const pageHandlers: Handlers[] = []

  let entryKey = ''
  let buttons: EngineButtons = { remote, hold: undefined, key: ['select'], pad: ['select'], media: [] }
  let mode: InputMode = remote ? 'remote' : 'pad'
  let traps: OpenTrap[] = []
  let place: Place | null = null
  let focusedEl: HTMLElement | null = null
  let pending: Pending | null = null
  let onBack: (() => void) | undefined
  let mouse: { x: number; y: number; at: number; travel: number } | null = null
  let pressedKey: string | null = null
  // The item this visit's history entry was left on, until something is saved for the visit.
  let returnsTo: string | null = null
  // A Back pressed between two pages, for the entry whose page wasn't drawn yet.
  let waitingBack: { entry: string; source: InputSource } | null = null
  let backWaited = false
  let pressing: Press | null = null
  // When something was last pressed or the mouse moved, and when media last changed with neither just before it.
  let activeAt = -Infinity
  let mediaAt = -Infinity

  const emit = () => {
    for (const listener of listeners) listener()
  }
  const active = () => {
    activeAt = Date.now()
    for (const listener of activity) listener()
  }

  const modeOf = (source: InputSource): InputMode => (source === 'pad' ? 'pad' : buttons.remote ? 'remote' : 'keys')

  // A press being held comes to nothing: focus moved, the page changed, the mouse took over.
  const dropPress = () => {
    clearTimeout(pressing?.timer)
    pressing = null
  }

  // The element focus is kept in: the trap on top, else the page.
  const rootElement = (): Element => {
    const top = traps.at(-1)?.key
    return (top !== undefined && drawnTraps().find((el) => el.dataset.focusGroup === top)) || document.body
  }

  const read = (): Page => {
    const root = rootElement()
    const viewport: Rect = { top: 0, left: 0, bottom: window.innerHeight, right: window.innerWidth }
    const rootBox: GroupBox =
      root === document.body
        ? { kind: 'group', key: '', rect: viewport, enter: 'remembered', trap: false, children: [] }
        : groupBox(root as HTMLElement)
    const boxes = new Map<Element, GroupBox>([[root, rootBox]])
    const elements = new Map<string, HTMLElement>()
    for (const el of root.querySelectorAll<HTMLElement>(`${ITEM}, ${GROUP}`)) {
      const around = el.parentElement?.closest(GROUP)
      const parent = (around && boxes.get(around)) ?? rootBox
      if (el.matches(GROUP)) {
        const box = groupBox(el)
        boxes.set(el, box)
        parent.children.push(box)
      }
      if (el.matches(ITEM) && isDrawn(el) && !elements.has(keyOf(el))) {
        elements.set(keyOf(el), el)
        parent.children.push({
          kind: 'item',
          key: keyOf(el),
          rect: rectOf(el),
          current: el.hasAttribute('data-focus-current'),
          start: el.hasAttribute('data-focus-start'),
        })
      }
    }
    return { root, snapshot: { root: rootBox, viewport }, elements }
  }

  // The entry the address has moved on to while the page left is still drawn:
  // React Router changes the address first and draws the page in a
  // transition. Null once the page is here.
  const entryAhead = () => {
    const address = addressEntry()
    return address === entryKey ? null : address
  }

  const memory = () => entries.get(entryKey).memory

  const mark = (el: HTMLElement | null) => {
    if (el === focusedEl) return
    focusedEl?.removeAttribute(FOCUSED)
    el?.setAttribute(FOCUSED, '')
    focusedEl = el
  }

  // A mouse passing over the page never takes the caret out of a text field.
  const takeFocus = (el: HTMLElement) => {
    if (mode === 'mouse' && document.activeElement?.matches(TYPING)) return
    if (document.activeElement !== el) el.focus({ preventScroll: true })
  }

  const settle = (page: Page, key: string, scroll: 'smooth' | 'jump' | 'none') => {
    const el = page.elements.get(key)
    if (!el) return false
    if (pressing && pressing.on.item !== key) dropPress()
    mark(el)
    place = placeOf(page.snapshot, key)
    // What a waiting restore is for stays saved, for a reload meanwhile, and so does the page's under a trap.
    const saves = traps.length === 0 && !pending?.waiting
    // A page being left keeps the place it was left on.
    if (entryAhead() === null) {
      if (saves) returnsTo = null
      entries.set(entryKey, {
        memory: remember(page.snapshot, memory(), key),
        last: saves ? key : entries.get(entryKey).last,
      })
    }
    takeFocus(el)
    if (scroll !== 'none') bringIntoView(el, page.root, scroll === 'smooth')
    emit()
    return true
  }

  const clear = () => {
    if (!focusedEl && !place) return
    dropPress()
    mark(null)
    place = null
    emit()
  }

  // Brings the engine level with the page: traps that came or went, a
  // request that can be met, the focused item gone. Every press starts with
  // it, and every change of the page.
  const check = (): Page => {
    const change = trapsAfter(
      traps,
      drawnTraps().map((el) => el.dataset.focusGroup ?? ''),
      place,
    )
    traps = change.traps
    const page = read()
    const { snapshot, elements } = page

    if (pending && !pending.waiting) {
      const key = meetRequest(snapshot, memory(), pending.request)
      if (key !== null) {
        pending = null
        settle(page, key, 'jump')
        return page
      }
    }

    const el = place && elements.get(place.key)
    if (place && el) {
      if (el !== focusedEl) {
        // The same item, drawn afresh.
        mark(el)
        takeFocus(el)
      }
      place = placeOf(snapshot, place.key)
      return page
    }

    const went = change.returnTo !== undefined
    if (!place && !went && traps.length === 0) return page
    const lost = went ? (change.returnTo ?? null) : change.opened ? null : place
    const back = lost && elements.has(lost.key) ? lost.key : null
    // A lost item isn't replaced while a request waits, so focus doesn't
    // touch a neighbour on its way. A trap that went still gives focus back.
    if (pending && pending.root === snapshot.root.key && !change.opened && (back === null || pending.underTrap)) {
      clear()
      return page
    }
    const key = back ?? (lost ? afterLoss(snapshot, memory(), lost) : enterGroup(snapshot, memory(), snapshot.root))
    if (key !== null) settle(page, key, mode === 'mouse' ? 'none' : 'smooth')
    else if (place) clear()
    // Nothing had focus and nothing takes it, but a trap came or went, so others hear the actions.
    else if (change.opened || went) emit()
    return page
  }

  const setMode = (next: InputMode) => {
    if (next !== 'mouse') mouse = null
    if (next === mode) return
    if (next === 'mouse') dropPress()
    mode = next
    document.documentElement.dataset.input = next
    emit()
  }

  // Focus into a group, as a request for it lands; false when that leads nowhere else.
  const enter = (group: string): boolean => {
    const page = read()
    const key = meetRequest(page.snapshot, memory(), { keys: [], group })
    if (key === null || key === place?.key) return false
    pending = null
    return settle(page, key, mode === 'mouse' ? 'none' : 'smooth')
  }

  // A group's `backTo` comes after everything in the group that takes back.
  const handlersOf = (group: string): Handlers[] => {
    const list = groupHandlers.get(group) ?? []
    const backTo = list.find((handlers) => handlers.backTo !== undefined)?.backTo
    return backTo === undefined ? list : [...list, { actions: { back: () => enter(backTo) } }]
  }

  // Whether a toast's Undo is heard over this trap (none: the page's own place).
  const letsToastsIn = (trap: OpenTrap | undefined) => !trap || (groupHandlers.get(trap.key)?.some((handlers) => handlers.toastUndo) ?? false)

  // Who hears an action, in order: the focused item, its groups from the
  // inside out, then the page, which an open trap keeps out. One that lets a
  // toast's Undo in hears it just before its own, as the page does.
  const chain = (): Handlers[] => {
    const trap = traps.at(-1)
    const groups = place ? place.levels.map((level) => level.group) : trap ? [trap.key] : []
    const item = place && itemHandlers.get(place.key)
    const heardIn = (group: string) =>
      group === trap?.key && letsToastsIn(trap) ? [...pageHandlers.filter((handlers) => handlers.isToast), ...handlersOf(group)] : handlersOf(group)
    return [...(item ? [item] : []), ...groups.flatMap(heardIn), ...(trap ? [] : pageHandlers)]
  }

  const move = (page: Page, direction: Direction, repeat: boolean) => {
    if (!place) {
      // Nothing focused: a fresh press starts somewhere; a press held since
      // before the page was there leaves its restore to land.
      if (repeat) return
      const key = enterGroup(page.snapshot, memory(), page.snapshot.root)
      if (key === null) return
      pending = null
      settle(page, key, 'smooth')
      return
    }
    const key = nextFocus(page.snapshot, memory(), place.key, direction, { repeat })
    if (key === null) return
    pending = null
    settle(page, key, repeat ? 'jump' : 'smooth')
  }

  // An action, whatever asked for it: its handlers in turn, then its default.
  const perform = (action: string, source: InputSource, repeat = false): boolean => {
    const ahead = action === 'back' ? entryAhead() : null
    if (ahead !== null) {
      // Back is the new page's, so it waits for it.
      waitingBack = { entry: ahead, source }
      return true
    }
    const page = check()
    for (const { actions } of chain()) {
      const handler = actions?.[action]
      if (handler && run(handler, source)) return true
    }
    if (isDirection(action)) {
      move(page, action, repeat)
      return true
    }
    if (action === 'select') {
      const target = focusedEl?.querySelector<HTMLElement>('[data-focus-main]') ?? focusedEl
      target?.click()
      return true
    }
    if (action === 'back') {
      const trap = traps.at(-1)
      if (trap) groupHandlers.get(trap.key)?.find((handlers) => handlers.onClose)?.onClose?.()
      else onBack?.()
      return true
    }
    // Nobody took it: a trap keeps it from the page behind; elsewhere the key keeps its default.
    return traps.length > 0
  }

  /** An action from the pad or a key. Its answer is `useControls`': `false` leaves a key's default alone. */
  const act = (action: string, source: InputSource, { repeat = false }: { repeat?: boolean } = {}): boolean => {
    active()
    const next = modeOf(source)
    if (mode === 'mouse') {
      // The press that puts the mouse down only shows where focus is.
      setMode(next)
      return true
    }
    setMode(next)
    return perform(action, source, repeat)
  }

  // The action holding Enter or the pad's bottom button would run now, if any.
  const holdNow = (): string | null => {
    const { hold } = buttons
    if (hold === undefined || focusedEl?.closest(NO_HOLD)) return null
    return chain().some(({ actions }) => actions?.[hold]) ? hold : null
  }

  const placeNow = (): Press['on'] => ({ item: place?.key ?? null, trap: traps.at(-1)?.key, entry: entryKey, address: addressEntry() })

  // Whether the press is still where it was made, with the page looked at first.
  const pressStays = (press: Press) => {
    check()
    const now = placeNow()
    return pressing === press && now.item === press.on.item && now.trap === press.on.trap && now.entry === press.on.entry && now.address === press.on.address
  }

  /**
   * Enter or the pad's bottom button goes down: every action on it, at once.
   * Where holding it does something now, they wait for `letGo` instead,
   * and after a hold it does nothing.
   */
  const press = (source: InputSource, actions: readonly string[] = buttons[source]): boolean => {
    dropPress()
    if (buttons.hold !== undefined) check()
    const wasMouse = mode === 'mouse'
    const hold = holdNow()
    // The press that puts the mouse down only shows where focus is.
    if (hold === null || (wasMouse && place)) return actions.map((action) => act(action, source)).some(Boolean)
    setMode(modeOf(source))
    const made: Press = {
      source,
      actions: wasMouse ? actions.slice(1) : actions,
      on: placeNow(),
      timer: setTimeout(() => {
        const stays = pressStays(made)
        dropPress()
        if (stays) act(hold, source)
      }, HOLD_MS),
    }
    pressing = made
    return true
  }

  /** The button of `press` comes up: what waited for it runs. */
  const letGo = (source: InputSource) => {
    const made = pressing
    if (made?.source !== source) return
    const stays = pressStays(made)
    dropPress()
    if (stays) for (const action of made.actions) act(action, source)
  }

  const itemAt = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>(ITEM) : null)

  // Enter on an item goes the way the pad's button does. Space presses a
  // native button by itself; a held one of either never presses twice.
  const onKeyDown = (event: KeyboardEvent) => {
    pressedKey = event.key
    if (event.key === 'MediaPlayPause' && !event.repeat && browserTook()) {
      active()
      setMode(modeOf('key'))
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }
    if (event.key !== 'Enter' && event.key !== ' ') return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const item = itemAt(event.target)
    if (!item || (event.target as Element).closest(TYPING)) return
    if (event.key === ' ' && !event.repeat && mode !== 'mouse') {
      active()
      setMode(modeOf('key'))
      return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.repeat) return
    if (event.key === ' ') act('select', 'key')
    // With nothing focused the browser's own focus was left on an item behind a player: Enter is the player's.
    else press('key', place ? ['select'] : undefined)
  }

  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key === 'Enter') letGo('key')
  }

  // A browser may answer the keyboard's Play/Pause key itself, then hand the
  // page the same press: media that changes with nothing pressed in the page
  // just before the key is that.
  const onMedia = () => {
    if (Date.now() - activeAt > MEDIA_KEY_MS) mediaAt = Date.now()
  }
  const browserTook = () => {
    if (Date.now() - mediaAt > MEDIA_KEY_MS) return false
    check()
    const took = chain().some(({ actions }) => buttons.media.some((action) => actions?.[action]))
    if (took) mediaAt = -Infinity
    return took
  }

  const hover = (target: EventTarget | null) => {
    const el = itemAt(target)
    if (!el || el === focusedEl) return
    const page = read()
    if (page.elements.get(keyOf(el)) !== el) return
    pending = null
    settle(page, keyOf(el), 'none')
  }

  const onPointerMove = (event: PointerEvent) => {
    active()
    const { clientX: x, clientY: y, timeStamp: at } = event
    const step = mouse ? Math.hypot(x - mouse.x, y - mouse.y) : 0
    const travel = mouse && at - mouse.at <= MOUSE_PAUSE_MS ? mouse.travel + step : 0
    mouse = { x, y, at, travel }
    if (mode !== 'mouse' && travel >= MOUSE_TRAVEL) setMode('mouse')
    if (mode === 'mouse') hover(event.target)
  }

  const onPointerDown = () => {
    active()
    setMode('mouse')
  }

  // Every way an item is pressed ends in a click. Outside an open trap it is
  // stopped here, before the item hears it.
  const onClick = (event: MouseEvent) => {
    const el = itemAt(event.target)
    if (!el) return
    const page = check()
    if (!page.root.contains(el)) {
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (pending?.offered !== keyOf(el)) pending = null
    if (el !== focusedEl) settle(page, keyOf(el), mode === 'mouse' ? 'none' : 'smooth')
  }

  const focus = (key: string): boolean => {
    const page = check()
    if (!page.elements.has(key)) return false
    pending = null
    return settle(page, key, mode === 'mouse' ? 'none' : 'smooth')
  }

  const without = <T>(list: T[], entry: T) => {
    const at = list.indexOf(entry)
    if (at !== -1) list.splice(at, 1)
  }

  return {
    act,
    press,
    letGo,
    /** The pad went: a button held on it comes to nothing. */
    padGone() {
      if (pressing?.source === 'pad') dropPress()
    },
    setButtons(next: EngineButtons) {
      buttons = next
      if (mode === 'keys' || mode === 'remote') setMode(modeOf('key'))
      emit()
    },
    hasRemote: () => buttons.remote,
    holdNow,
    /** Whether the back being done was pressed before its page was drawn. */
    backWaited: () => backWaited,
    /** Goes back, as the action does, for a button that says so: with the mouse too. */
    back: () => void perform('back', mode === 'pad' ? 'pad' : 'key'),
    /** The key of the last key press: an action bound to several keys can ask which it was. */
    pressedKey: () => pressedKey,
    /** Starts listening to the page. Returns the stop. Called before `useControls` listens, so Enter on an item is taken here. */
    start(): () => void {
      document.documentElement.dataset.input = mode
      const observer = new MutationObserver(() => void check())
      observer.observe(document.body, { childList: true, subtree: true, attributeFilter: ['data-focus-item', 'data-focus-trap'] })
      window.addEventListener('keydown', onKeyDown, true)
      window.addEventListener('keyup', onKeyUp, true)
      window.addEventListener('blur', dropPress)
      document.addEventListener('visibilitychange', dropPress)
      document.addEventListener('play', onMedia, true)
      document.addEventListener('pause', onMedia, true)
      window.addEventListener('pointermove', onPointerMove, true)
      window.addEventListener('pointerdown', onPointerDown, true)
      document.addEventListener('click', onClick, true)
      return () => {
        dropPress()
        observer.disconnect()
        window.removeEventListener('keydown', onKeyDown, true)
        window.removeEventListener('keyup', onKeyUp, true)
        window.removeEventListener('blur', dropPress)
        document.removeEventListener('visibilitychange', dropPress)
        document.removeEventListener('play', onMedia, true)
        document.removeEventListener('pause', onMedia, true)
        window.removeEventListener('pointermove', onPointerMove, true)
        window.removeEventListener('pointerdown', onPointerDown, true)
        document.removeEventListener('click', onClick, true)
        delete document.documentElement.dataset.input
      }
    },
    /** The history entry the page is on: its memory is used from here, and a request made on the last one ends. */
    setEntry(key: string) {
      if (key === entryKey) return
      entryKey = key
      dropPress()
      pending = null
      returnsTo = entries.get(key).last
    },
    /** The entry's page is drawn, its own effects run: a Back pressed before it was goes back from it now. */
    arrived() {
      const back = waitingBack
      waitingBack = null
      if (back?.entry !== entryKey) return
      backWaited = true
      perform('back', back.source)
      backWaited = false
    },
    setOnBack(next: (() => void) | undefined) {
      onBack = next
    },
    /** Focuses a drawn item; false when it isn't. */
    focus,
    /**
     * Focuses an item as it appears (a text box), unless the page was come
     * back to and left on another item not focused since: there the page's
     * restore lands on that one. An open trap takes it all the same. It
     * doesn't call `check()` before deciding: on a page come back to, before
     * its hold, that would take the last page's item as lost and save a
     * neighbour in its place.
     */
    appear(key: string) {
      if (returnsTo !== null && returnsTo !== key && drawnTraps().length === 0) return
      focus(key)
    },
    /** Focuses the first of `keys` that is drawn, or enters `group`, as soon as one can be. */
    request(keys: readonly string[], { group }: { group?: string } = {}) {
      pending = { request: { keys, group }, waiting: false, root: traps.at(-1)?.key ?? '' }
      check()
    },
    /**
     * Holds focus for a page that isn't ready: a lost item isn't replaced
     * meanwhile. `stay`: the page was already here and only its history
     * entry changed, so without a saved key a focused item keeps focus.
     */
    hold({ stay = false }: { stay?: boolean } = {}): RestoreHold | null {
      const saved = entries.get(entryKey).last
      if (stay && saved === null && focusedEl && isDrawn(focusedEl)) return null
      const hold: RestoreHold = { saved }
      pending = { request: { keys: [] }, hold, waiting: true, root: '', underTrap: traps.length > 0 }
      return hold
    },
    /** The held page is ready: its request is made, unless the user has moved since. */
    release(hold: RestoreHold, fallback: readonly string[]) {
      if (pending?.hold !== hold || !pending.waiting) return
      pending = { ...pending, waiting: false, request: restoreRequest(read().snapshot, hold.saved, fallback) }
      check()
    },
    /**
     * Focuses a drawn item if focus is nowhere: nothing focused, or a page
     * still holding it for its restore, which lands all the same once the
     * page is ready.
     */
    offer(key: string) {
      const nowhere = pending?.waiting === true || !focusedEl || !isDrawn(focusedEl)
      if (!nowhere) return
      const page = read()
      if (!page.elements.has(key)) return
      if (pending?.waiting) pending = { ...pending, offered: key }
      settle(page, key, mode === 'mouse' ? 'none' : 'smooth')
    },
    drop(hold: RestoreHold) {
      if (pending?.hold === hold) pending = null
    },
    /** Looks at the page again, for a change no observer sees (an item hidden by a style). */
    check: () => void check(),
    focusedKey: () => place?.key ?? null,
    focusedElement: () => focusedEl,
    /** Whether focus is in the group, however deep. */
    isWithin: (group: string) => place?.levels.some((level) => level.group === group) ?? false,
    /** How many of a paged row a history entry had loaded; undefined before `keepCount`. */
    countOf: (entry: string, name: string): number | undefined => entries.get(entry).counts[name],
    keepCount(entry: string, name: string, count: number) {
      entries.set(entry, { counts: { ...entries.get(entry).counts, [name]: count } })
      emit()
    },
    mode: () => mode,
    /** What each action does now, first the focused item's words, then its groups', then the page's. `select` without words of its own takes the item's `does`. */
    doesNow(action: string): string | undefined {
      for (const { actions, does } of chain()) {
        const handler = actions?.[action]
        const words = (handler && wordsOf(handler)) ?? (action === 'select' ? does : undefined)
        if (words) return words
      }
      return undefined
    },
    /** Whether a toast's Undo can be pressed now: no trap is open, or the one on top lets it in. */
    hearsToasts: () => letsToastsIn(traps.at(-1)),
    /** Called when the focused item, the open traps, the input mode or a handler's words may have changed. */
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    /** Called on every action and every mouse move, whatever they do. */
    onActivity(listener: () => void) {
      activity.add(listener)
      return () => void activity.delete(listener)
    },
    addItem(key: string, handlers: Handlers) {
      itemHandlers.set(key, handlers)
      return () => {
        if (itemHandlers.get(key) === handlers) itemHandlers.delete(key)
      }
    },
    /** A group's handlers, or the page's (`null`), the newest first. */
    addGroup(key: string | null, handlers: Handlers) {
      const list = key === null ? pageHandlers : (groupHandlers.get(key) ?? [])
      if (key !== null) groupHandlers.set(key, list)
      list.unshift(handlers)
      return () => without(list, handlers)
    },
    /** An item's (`item`) or a group's (`group`, null for the page) handlers have new words. */
    handlersChanged({ item, group }: { item?: string; group?: string | null }) {
      const heard =
        group === null ||
        (item !== undefined && item === place?.key) ||
        // With nothing focused, an open trap is heard itself (`chain`).
        (place ? place.levels.some((level) => level.group === group) : group !== undefined && group === traps.at(-1)?.key)
      if (heard) emit()
    },
  }
}
