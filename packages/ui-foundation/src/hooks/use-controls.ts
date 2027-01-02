import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { signInHold } from '@/lib/sign-in-hold'

// Keys and a game controller as one input layer. A screen declares its
// actions once, each with the keys and the pad buttons that fire it, and
// says what an action means now in `onAction`; the same table draws its
// legend (`legendRows`, `ControlsLegend`). docs/foundation/controls.md.
//
// Keys: one `keydown` listener on `window`, in the capture phase. The pad:
// the Gamepad API, read each animation frame, and only while a pad the
// browser maps as `standard` is connected; with no pad the hook costs two
// listeners. The loop sets no React state: `pad` changes only when a pad
// comes, goes or can't be mapped.
//
// The rules live in createControls, React-free, so they're unit tested
// with a hand-moved clock and hand-set pads (tests/use-controls.test.ts).

/** A pad button, named by its place on the pad (`south` is Xbox's A and Nintendo's B). */
export type PadButton =
  | 'south'
  | 'east'
  | 'west'
  | 'north'
  | 'l1'
  | 'r1'
  | 'l2'
  | 'r2'
  | 'select'
  | 'start'
  | 'l3'
  | 'r3'
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'lsUp'
  | 'lsDown'
  | 'lsLeft'
  | 'lsRight'
  | 'rsUp'
  | 'rsDown'
  | 'rsLeft'
  | 'rsRight'

/** A TV remote's button, by the name a hint gives it. */
export type RemoteButton = 'Up' | 'Down' | 'Left' | 'Right' | 'OK' | 'Hold OK' | 'Back' | 'Play/Pause' | 'Rewind' | 'Fast-Forward'

export type Control<A extends string = string> = {
  action: A
  /** `'ArrowLeft'`, `'Space'`, `'a'` (either case), `'?'`, `'Ctrl+ArrowLeft'`. */
  keys?: readonly string[]
  buttons?: readonly PadButton[]
  /** The button of a TV's own remote that does it, for a couch app's hints: the remote itself is heard as `keys`. */
  remote?: RemoteButton
  /** Fires again while held: a key by the keyboard's own repeat, a button after 400 ms and then every 130 ms. */
  repeat?: boolean
  /** The legend's words; controls with the same words share a row. None: not in the legend. */
  does?: string
}

export type ControlSource = 'key' | 'pad'

/** `connected`: a pad the browser maps as `standard`. `unsupported`: only pads it can't map. */
export type PadState = 'none' | 'connected' | 'unsupported'

/** A stick's position past its dead zone (each axis -1 to 1, up negative) and the milliseconds since the last frame. */
export type StickHandler = (x: number, y: number, elapsedMs: number) => void

export type ControlSticks = { left?: StickHandler; right?: StickHandler }

/** `onAction`'s answer: `false` leaves a key's default (a page scroll, a button's press) alone. */
export type ControlHandler<A extends string = string> = (action: A, source: ControlSource) => boolean | void

/** The standard mapping's buttons 0 to 15, in order. */
export const PAD_BUTTON_INDEX: readonly PadButton[] = [
  'south',
  'east',
  'west',
  'north',
  'l1',
  'r1',
  'l2',
  'r2',
  'select',
  'start',
  'l3',
  'r3',
  'up',
  'down',
  'left',
  'right',
]

/** A held button with `repeat` fires again after this long... */
export const REPEAT_DELAY_MS = 400
/** ...and then this often. */
export const REPEAT_EVERY_MS = 130
/** A stick direction is down past this far... */
export const STICK_PRESS = 0.6
/** ...and up again under this far, so a stick resting near the edge doesn't chatter. */
export const STICK_RELEASE = 0.4
/** With `dominantStick`, the other axis takes over once it is this much further, so a stick held on the diagonal doesn't flip between the two. */
export const STICK_TAKEOVER = 0.1
/** A stick's handler hears nothing nearer the middle than this. */
export const STICK_DEAD_ZONE = 0.2

/** What the rules read of a pad: the Gamepad API's `Gamepad`, or a stand-in in a test. */
export type PadReading = {
  mapping: string
  buttons: readonly { pressed: boolean; value: number }[]
  axes: readonly number[]
}

/** What the rules read of a key press: a `KeyboardEvent`, or a stand-in in a test. */
export type KeyPress = {
  key: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  repeat: boolean
  target: EventTarget | null
  preventDefault: () => void
}

export type ControlsOptions<A extends string> = {
  /** Milliseconds, from any fixed point (`performance.now`). */
  now: () => number
  /** Every pad slot (`navigator.getGamepads()`); an empty slot is null. */
  readPads: () => readonly (PadReading | null | undefined)[]
  controls: () => readonly Control<A>[]
  onAction: ControlHandler<A>
  sticks?: () => ControlSticks | undefined
  /** A pad button let go, whatever it fired. A pad that went lets go of nothing. */
  onButtonUp?: (button: PadButton) => void
  /** Of a stick's two axes only the further one counts as down, so a diagonal is one direction. Default false. */
  dominantStick?: boolean
}

export type ControlsEngine = {
  /** A key press: fires its controls, and prevents its default unless `onAction` said `false`. */
  key: (event: KeyPress) => void
  /** One frame: reads the pads, fires presses and repeats, feeds the sticks. */
  poll: () => void
  /** The next `poll` only records what is down: nothing held then fires until it's let go. */
  rest: () => void
  pad: () => PadState
  /** Called when `pad()` changes. Returns the unsubscribe. */
  subscribe: (listener: () => void) => () => void
}

// The places a key belongs to the element, never to a control.
const TYPING = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
// Space and Enter press these themselves: a button or a link, and the
// widgets whose roles take them (a menu's items, a listbox's options, a
// tab, a checkbox, a radio).
const PRESSABLE = [
  'button',
  'a[href]',
  'summary',
  '[role="button"]',
  '[role="switch"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
  '[role="option"]',
  '[role="tab"]',
  '[role="checkbox"]',
  '[role="radio"]',
].join(', ')

type Closest = { closest?: (selector: string) => unknown }

function within(target: EventTarget | null, selector: string): boolean {
  const element = target as Closest | null
  return typeof element?.closest === 'function' && element.closest(selector) != null
}

const CTRL = 'Ctrl+'

function matchesKey(binding: string, event: KeyPress): boolean {
  const ctrl = binding.startsWith(CTRL)
  if (ctrl !== event.ctrlKey) return false
  const name = ctrl ? binding.slice(CTRL.length) : binding
  if (name === 'Space') return event.key === ' '
  if (name.length === 1 && /\p{L}/u.test(name)) return event.key.toLowerCase() === name.toLowerCase()
  return event.key === name
}

type Held = { ignored: boolean; nextRepeat: number }

const STICKS = [
  { x: 0, y: 1, up: 'lsUp', down: 'lsDown', left: 'lsLeft', right: 'lsRight' },
  { x: 2, y: 3, up: 'rsUp', down: 'rsDown', left: 'rsLeft', right: 'rsRight' },
] as const

/** The pad state of a set of pad slots. */
export function padStateOf(pads: readonly (PadReading | null | undefined)[]): PadState {
  const present = pads.filter((pad): pad is PadReading => pad != null)
  if (present.some((pad) => pad.mapping === 'standard')) return 'connected'
  return present.length > 0 ? 'unsupported' : 'none'
}

/** A stick past the dead zone, rescaled so the zone's edge is 0 and full tilt 1; null inside it. */
export function stickPosition(x: number, y: number): [number, number] | null {
  const length = Math.hypot(x, y)
  if (length <= STICK_DEAD_ZONE) return null
  const scaled = Math.min(1, (length - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE)) / length
  return [x * scaled, y * scaled]
}

/** The rules of `useControls`, React-free: the hook owns the listeners and the frame loop around it. */
export function createControls<A extends string>(options: ControlsOptions<A>): ControlsEngine {
  const { now, readPads, controls, onAction, sticks, onButtonUp, dominantStick = false } = options
  const listeners = new Set<() => void>()
  const held = new Map<PadButton, Held>()
  // Stick directions down by the hysteresis, carried between frames.
  const stickDown = new Set<PadButton>()
  // Keys whose last first press was left to its default: their repeats are too.
  const keptKeys = new Set<string>()
  let resting = true
  let state: PadState = 'none'
  let lastFrame: number | null = null

  const setState = (next: PadState) => {
    if (next === state) return
    state = next
    for (const listener of listeners) listener()
  }

  const fire = (action: A, source: ControlSource) => onAction(action, source) !== false

  const firePad = (button: PadButton, repeating: boolean) => {
    for (const control of controls()) {
      if (!control.buttons?.includes(button)) continue
      if (repeating && !control.repeat) continue
      fire(control.action, 'pad')
    }
  }

  const key = (event: KeyPress) => {
    if (event.altKey || event.metaKey) return
    if (within(event.target, TYPING)) return
    if ((event.key === ' ' || event.key === 'Enter') && within(event.target, PRESSABLE)) return
    const matched = controls().filter((control) => control.keys?.some((binding) => matchesKey(binding, event)))
    if (matched.length === 0) return
    const id = `${event.ctrlKey ? CTRL : ''}${event.key.toLowerCase()}`
    if (event.repeat) {
      let prevent = !keptKeys.has(id)
      for (const control of matched) if (control.repeat) prevent = fire(control.action, 'key') || prevent
      if (prevent) event.preventDefault()
      return
    }
    let prevent = false
    for (const control of matched) prevent = fire(control.action, 'key') || prevent
    if (prevent) {
      keptKeys.delete(id)
      event.preventDefault()
    } else keptKeys.add(id)
  }

  // Takes a stick's weaker axis out of the reading; an axis already down stays the stronger one until clearly passed.
  const keepDominant = (reach: Map<PadButton, number>) => {
    for (const stick of STICKS) {
      const lead = (names: readonly PadButton[]) =>
        Math.max(...names.map((name) => reach.get(name) ?? 0)) + (names.some((name) => stickDown.has(name)) ? STICK_TAKEOVER : 0)
      const across = [stick.left, stick.right]
      const along = [stick.up, stick.down]
      for (const name of lead(across) > lead(along) ? along : across) reach.set(name, 0)
    }
  }

  // Every name down on any standard pad this frame.
  const readDown = (pads: readonly PadReading[]): Set<PadButton> => {
    const down = new Set<PadButton>()
    const stickReach = new Map<PadButton, number>()
    for (const pad of pads) {
      PAD_BUTTON_INDEX.forEach((name, index) => {
        const button = pad.buttons[index]
        if (button && (button.pressed || button.value > 0.5)) down.add(name)
      })
      for (const stick of STICKS) {
        const x = pad.axes[stick.x] ?? 0
        const y = pad.axes[stick.y] ?? 0
        const reach: [PadButton, number][] = [
          [stick.up, -y],
          [stick.down, y],
          [stick.left, -x],
          [stick.right, x],
        ]
        for (const [name, value] of reach) stickReach.set(name, Math.max(stickReach.get(name) ?? 0, value))
      }
    }
    if (dominantStick) keepDominant(stickReach)
    for (const [name, value] of stickReach) {
      if (value > STICK_PRESS || (stickDown.has(name) && value >= STICK_RELEASE)) stickDown.add(name)
      else stickDown.delete(name)
    }
    for (const name of stickDown) down.add(name)
    return down
  }

  const feedSticks = (pads: readonly PadReading[], elapsed: number) => {
    const handlers = sticks?.()
    if (!handlers) return
    STICKS.forEach((stick, index) => {
      const handler = index === 0 ? handlers.left : handlers.right
      if (!handler) return
      // With two pads, the one pushed furthest.
      let best: [number, number] | null = null
      for (const pad of pads) {
        const position = stickPosition(pad.axes[stick.x] ?? 0, pad.axes[stick.y] ?? 0)
        if (position && (!best || Math.hypot(...position) > Math.hypot(...best))) best = position
      }
      if (best) handler(best[0], best[1], elapsed)
    })
  }

  const poll = () => {
    const slots = readPads()
    const pads = slots.filter((pad): pad is PadReading => pad?.mapping === 'standard')
    const was = state
    setState(padStateOf(slots))
    const time = now()
    // A pad that has just come only records: the press that showed it to the page does nothing else.
    const recordOnly = resting || (was !== 'connected' && state === 'connected')
    resting = false
    const down = readDown(pads)

    for (const name of held.keys()) {
      if (down.has(name)) continue
      held.delete(name)
      if (pads.length > 0) onButtonUp?.(name)
    }
    for (const name of down) {
      const entry = held.get(name)
      if (!entry) {
        held.set(name, { ignored: recordOnly, nextRepeat: time + REPEAT_DELAY_MS })
        if (!recordOnly) firePad(name, false)
      } else if (!entry.ignored && time >= entry.nextRepeat) {
        // A late frame (a hidden tab coming back) repeats once, not a burst.
        entry.nextRepeat += REPEAT_EVERY_MS
        if (entry.nextRepeat <= time) entry.nextRepeat = time + REPEAT_EVERY_MS
        firePad(name, true)
      }
    }

    if (!recordOnly && lastFrame !== null) feedSticks(pads, time - lastFrame)
    lastFrame = pads.length > 0 ? time : null
  }

  return {
    key,
    poll,
    rest: () => {
      resting = true
      lastFrame = null
    },
    pad: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

function readNavigatorPads(): readonly (PadReading | null)[] {
  try {
    return typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? Array.from(navigator.getGamepads()) : []
  } catch {
    // A page the Gamepad API is blocked in (a permissions policy) has no pads.
    return []
  }
}

export type UseControlsOptions<A extends string> = {
  controls: readonly Control<A>[]
  /** What the action means now. Return `false` to leave a key's default alone. */
  onAction: ControlHandler<A>
  /** Default true. Off, nothing is listened to and `pad` is `none`. */
  enabled?: boolean
  sticks?: ControlSticks
  /** A pad button let go, for a button that is held: a key has its own `keyup`. */
  onButtonUp?: (button: PadButton) => void
  /** Of a stick's two axes only the further one counts as down: a diagonal moves one way, not two. Default false. */
  dominantStick?: boolean
}

/**
 * Keys and pad buttons as one set of actions. `controls` and the handlers
 * are read through refs, so new ones each render subscribe
 * nothing again. Returns the pad's state, for glyphs and messages.
 */
export function useControls<A extends string>({ controls, onAction, enabled: enabledProp = true, sticks, onButtonUp, dominantStick = false }: UseControlsOptions<A>): { pad: PadState } {
  // Under the box that asks for an ended sign-in, the screen takes no keys and no pad.
  const signInEnded = useSyncExternalStore(signInHold.subscribe, signInHold.hasEnded, () => false)
  const enabled = enabledProp && !signInEnded
  const latest = useRef({ controls, onAction, sticks, onButtonUp })
  useEffect(() => {
    latest.current = { controls, onAction, sticks, onButtonUp }
  })
  const [pad, setPad] = useState<PadState>('none')

  useEffect(() => {
    if (!enabled) return
    const engine = createControls<A>({
      now: () => performance.now(),
      readPads: readNavigatorPads,
      controls: () => latest.current.controls,
      onAction: (action, source) => latest.current.onAction(action, source),
      sticks: () => latest.current.sticks,
      onButtonUp: (button) => latest.current.onButtonUp?.(button),
      dominantStick,
    })
    const unsubscribe = engine.subscribe(() => setPad(engine.pad()))

    let frame = 0
    const loop = () => {
      engine.poll()
      frame = engine.pad() === 'connected' ? requestAnimationFrame(loop) : 0
    }
    const look = () => {
      engine.poll()
      if (engine.pad() === 'connected' && !frame) frame = requestAnimationFrame(loop)
    }
    const onConnect = () => {
      engine.rest()
      look()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') engine.rest()
    }
    const onKey = (event: KeyboardEvent) => engine.key(event)

    window.addEventListener('keydown', onKey, true)
    window.addEventListener('gamepadconnected', onConnect)
    window.addEventListener('gamepaddisconnected', look)
    document.addEventListener('visibilitychange', onVisible)
    // A pad may be showing already, from an earlier screen: no event fires for it again.
    look()

    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('gamepadconnected', onConnect)
      window.removeEventListener('gamepaddisconnected', look)
      document.removeEventListener('visibilitychange', onVisible)
      if (frame) cancelAnimationFrame(frame)
      unsubscribe()
      setPad('none')
    }
  }, [enabled, dominantStick])

  return { pad: enabled ? pad : 'none' }
}

const KEY_LABELS: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  Escape: 'Esc',
  ' ': 'Space',
}

/** A binding as a keycap says it: `ArrowLeft` → `←`, `PageUp` → `PgUp`, `Ctrl+ArrowLeft` → `Ctrl+←`, `a` → `A`. */
export function keyLabel(binding: string): string {
  if (binding.startsWith(CTRL)) return CTRL + keyLabel(binding.slice(CTRL.length))
  if (KEY_LABELS[binding]) return KEY_LABELS[binding]
  return binding.length === 1 ? binding.toUpperCase() : binding
}

/** One row of a legend: its keycaps (labels, as `keyLabel` gives), its pad buttons and what they do. */
export type LegendRow = {
  keys: readonly string[]
  buttons: readonly PadButton[]
  does: string
}

/**
 * The legend of a set of controls: those with the same `does` share a row,
 * in the order they first appear. A control with no `does` isn't listed.
 * Add or change rows before drawing them for what isn't a control (a drag).
 */
export function legendRows(controls: readonly Control[]): LegendRow[] {
  const rows = new Map<string, { keys: string[]; buttons: PadButton[] }>()
  for (const control of controls) {
    if (!control.does) continue
    const row = rows.get(control.does) ?? { keys: [], buttons: [] }
    rows.set(control.does, row)
    for (const key of control.keys ?? []) {
      const label = keyLabel(key)
      if (!row.keys.includes(label)) row.keys.push(label)
    }
    for (const button of control.buttons ?? []) if (!row.buttons.includes(button)) row.buttons.push(button)
  }
  return [...rows].map(([does, row]) => ({ does, ...row }))
}
