// The input layer's rules (src/hooks/use-controls.ts) with a clock and pads
// the test moves by hand: a press fires once, a held button repeats on its
// pace only with `repeat`, what is down when polling starts waits to be
// let go, a stick presses past 0.6 and lets go under 0.4, a pad the
// browser can't map fires nothing; and the key rules.
import { describe, expect, it } from 'vitest'
import {
  createControls,
  keyLabel,
  legendRows,
  PAD_BUTTON_INDEX,
  padStateOf,
  stickPosition,
  type Control,
  type ControlSource,
  type KeyPress,
  type PadButton,
  type PadReading,
} from '../src/hooks/use-controls'

type Action = 'go' | 'next' | 'back' | 'zoom' | 'fit' | 'help' | 'comic' | 'type'

const CONTROLS: Control<Action>[] = [
  { action: 'go', keys: ['Space'], buttons: ['south'] },
  { action: 'next', keys: ['ArrowRight'], buttons: ['right', 'lsRight'], repeat: true },
  { action: 'back', keys: ['ArrowLeft'], buttons: ['left'] },
  { action: 'zoom', buttons: ['r2'], repeat: true },
  { action: 'fit', keys: ['a', 'Enter'] },
  { action: 'help', keys: ['?'] },
  { action: 'comic', keys: ['Ctrl+ArrowRight'] },
]

function fakePad(mapping = 'standard'): PadReading & { hold: (b: PadButton, value?: number) => void; release: (b: PadButton) => void; tilt: (axis: number, v: number) => void } {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }))
  const axes = [0, 0, 0, 0]
  return {
    mapping,
    buttons,
    axes,
    hold(button, value = 1) {
      const i = PAD_BUTTON_INDEX.indexOf(button)
      buttons[i] = { pressed: value > 0.5, value }
    },
    release(button) {
      buttons[PAD_BUTTON_INDEX.indexOf(button)] = { pressed: false, value: 0 }
    },
    tilt(axis, v) {
      axes[axis] = v
    },
  }
}

function setup({
  controls = CONTROLS,
  answer,
  dominantStick,
  onButtonUp,
}: { onButtonUp?: (button: PadButton) => void; controls?: Control<Action>[]; answer?: (action: Action) => boolean | void; dominantStick?: boolean } = {}) {
  let time = 1_000
  let pads: (PadReading | null)[] = []
  const fired: string[] = []
  const sticks: [number, number, number][] = []
  const engine = createControls<Action>({
    now: () => time,
    readPads: () => pads,
    controls: () => controls,
    onAction: (action: Action, source: ControlSource) => {
      fired.push(`${action}:${source}`)
      return answer?.(action)
    },
    sticks: () => ({ right: (x, y, ms) => sticks.push([x, y, ms]) }),
    dominantStick,
    onButtonUp,
  })
  return {
    engine,
    fired,
    sticks,
    setPads(next: (PadReading | null)[]) {
      pads = next
    },
    frame(ms = 16) {
      time += ms
      engine.poll()
    },
  }
}

// A connected pad whose first frame has been recorded.
function connected(options?: Parameters<typeof setup>[0]) {
  const t = setup(options)
  const pad = fakePad()
  t.setPads([pad])
  t.frame()
  return { ...t, pad }
}

describe('createControls: the pad', () => {
  it('says once when a button is let go, and nothing for a pad that went', () => {
    const up: PadButton[] = []
    const t = connected({ onButtonUp: (button) => up.push(button) })
    t.pad.hold('south')
    t.pad.hold('l1')
    t.frame()
    t.frame()
    expect(up).toEqual([])
    t.pad.release('south')
    t.frame()
    t.frame()
    expect(up).toEqual(['south'])
    t.setPads([])
    t.frame()
    expect(up).toEqual(['south'])
  })

  it('fires a press once, however long it is held, when the control has no repeat', () => {
    const t = connected()
    t.pad.hold('south')
    t.frame()
    expect(t.fired).toEqual(['go:pad'])
    for (let i = 0; i < 200; i++) t.frame()
    expect(t.fired).toEqual(['go:pad'])
    t.pad.release('south')
    t.frame()
    t.pad.hold('south')
    t.frame()
    expect(t.fired).toEqual(['go:pad', 'go:pad'])
  })

  it('repeats a held button with repeat after 400 ms, then every 130 ms', () => {
    const t = connected()
    t.pad.hold('right')
    t.frame()
    expect(t.fired).toEqual(['next:pad'])
    t.frame(399)
    expect(t.fired).toHaveLength(1)
    t.frame(1)
    expect(t.fired).toHaveLength(2)
    t.frame(129)
    expect(t.fired).toHaveLength(2)
    t.frame(1)
    expect(t.fired).toHaveLength(3)
    t.frame(130)
    expect(t.fired).toHaveLength(4)
    expect(new Set(t.fired)).toEqual(new Set(['next:pad']))
  })

  it('repeats once, not in a burst, after a long frame (a hidden tab back)', () => {
    const t = connected()
    t.pad.hold('right')
    t.frame()
    t.frame(5_000)
    expect(t.fired).toHaveLength(2)
    t.frame(129)
    expect(t.fired).toHaveLength(2)
    t.frame(1)
    expect(t.fired).toHaveLength(3)
  })

  it('counts an analog trigger as down past half way', () => {
    const t = connected()
    t.pad.hold('r2', 0.4)
    t.frame()
    expect(t.fired).toEqual([])
    t.pad.hold('r2', 0.7)
    t.frame()
    expect(t.fired).toEqual(['zoom:pad'])
  })

  it('fires nothing for a button already down when polling starts, until it is let go and pressed again', () => {
    const t = setup()
    const pad = fakePad()
    pad.hold('south')
    t.setPads([pad])
    t.frame()
    t.frame(1_000)
    expect(t.fired).toEqual([])
    pad.release('south')
    t.frame()
    pad.hold('south')
    t.frame()
    expect(t.fired).toEqual(['go:pad'])
  })

  it('takes the press that shows a pad to the page as connecting only', () => {
    const t = setup()
    t.frame()
    expect(t.engine.pad()).toBe('none')
    const pad = fakePad()
    pad.hold('south')
    t.setPads([pad])
    t.frame()
    expect(t.engine.pad()).toBe('connected')
    expect(t.fired).toEqual([])
  })

  it('records only after rest(): a button held across it waits to be let go', () => {
    const t = connected()
    t.pad.hold('right')
    t.engine.rest()
    t.frame()
    t.frame(1_000)
    expect(t.fired).toEqual([])
  })

  it('presses a stick direction past 0.6 and lets it go under 0.4', () => {
    const t = connected()
    t.pad.tilt(0, 0.55)
    t.frame()
    expect(t.fired).toEqual([])
    t.pad.tilt(0, 0.65)
    t.frame()
    expect(t.fired).toEqual(['next:pad'])
    // Back to 0.45 and out again: still down, no second press.
    t.pad.tilt(0, 0.45)
    t.frame()
    t.pad.tilt(0, 0.7)
    t.frame()
    expect(t.fired).toEqual(['next:pad'])
    t.pad.tilt(0, 0.35)
    t.frame()
    t.pad.tilt(0, 0.7)
    t.frame()
    expect(t.fired).toEqual(['next:pad', 'next:pad'])
  })

  it('feeds a stick handler past the dead zone, rescaled, with the time since the last frame', () => {
    const t = connected()
    t.pad.tilt(2, 0.1)
    t.frame()
    expect(t.sticks).toEqual([])
    t.pad.tilt(2, 1)
    t.frame(20)
    expect(t.sticks).toEqual([[1, 0, 20]])
    t.pad.tilt(2, 0)
    t.pad.tilt(3, -0.6)
    t.frame(16)
    expect(t.sticks[1][0]).toBe(0)
    expect(t.sticks[1][1]).toBeCloseTo(-0.5)
    expect(t.sticks[1][2]).toBe(16)
  })

  it('gives unsupported for a pad that is not standard, and fires nothing from it', () => {
    const t = setup()
    const pad = fakePad('')
    t.setPads([pad])
    t.frame()
    expect(t.engine.pad()).toBe('unsupported')
    pad.hold('south')
    t.frame()
    pad.release('south')
    t.frame()
    pad.hold('south')
    t.frame()
    expect(t.fired).toEqual([])
  })

  it('reads a name as down on any pad, and tells its subscribers when the state changes', () => {
    const t = setup()
    const seen: string[] = []
    t.engine.subscribe(() => seen.push(t.engine.pad()))
    const one = fakePad()
    const two = fakePad()
    t.setPads([one, null, two])
    t.frame()
    t.frame()
    two.hold('left')
    t.frame()
    expect(t.fired).toEqual(['back:pad'])
    t.setPads([null, fakePad('')])
    t.frame()
    t.setPads([])
    t.frame()
    expect(seen).toEqual(['connected', 'unsupported', 'none'])
  })
})

describe('padStateOf and stickPosition', () => {
  it('prefers connected, then unsupported, then none', () => {
    expect(padStateOf([])).toBe('none')
    expect(padStateOf([null, null])).toBe('none')
    expect(padStateOf([fakePad('')])).toBe('unsupported')
    expect(padStateOf([fakePad(''), fakePad()])).toBe('connected')
  })

  it('is null inside the dead zone and 1 at full tilt', () => {
    expect(stickPosition(0.15, 0.1)).toBeNull()
    expect(stickPosition(-1, 0)).toEqual([-1, 0])
  })
})

type Target = { closest: (selector: string) => unknown }
// An element the key rules ask `closest` of: it matches exactly one of the
// selector's comma-separated parts.
const inside = (part: string): Target => ({
  closest: (selector) => (selector.split(',').map((s) => s.trim()).includes(part) ? {} : null),
})

function press(t: ReturnType<typeof setup>, key: string, over: Partial<KeyPress> = {}) {
  let prevented = false
  t.engine.key({
    key,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    repeat: false,
    target: null,
    preventDefault: () => {
      prevented = true
    },
    ...over,
  })
  return prevented
}

describe('createControls: keys', () => {
  it('fires a key binding and prevents its default', () => {
    const t = setup()
    expect(press(t, 'ArrowLeft')).toBe(true)
    expect(t.fired).toEqual(['back:key'])
    expect(press(t, 'q')).toBe(false)
    expect(t.fired).toEqual(['back:key'])
  })

  it('reads Space as the space bar, a letter in either case, and ? as it arrives', () => {
    const t = setup()
    press(t, ' ')
    press(t, 'a')
    press(t, 'A')
    press(t, '?')
    expect(t.fired).toEqual(['go:key', 'fit:key', 'fit:key', 'help:key'])
  })

  it('ignores a press with Alt or Meta down', () => {
    const t = setup()
    expect(press(t, 'ArrowLeft', { altKey: true })).toBe(false)
    expect(press(t, 'ArrowLeft', { metaKey: true })).toBe(false)
    expect(t.fired).toEqual([])
  })

  it('needs Ctrl for a Ctrl+ binding, and Ctrl up for one without', () => {
    const t = setup()
    press(t, 'ArrowRight', { ctrlKey: true })
    expect(t.fired).toEqual(['comic:key'])
    press(t, 'ArrowLeft', { ctrlKey: true })
    press(t, 'a', { ctrlKey: true })
    expect(t.fired).toEqual(['comic:key'])
    press(t, 'ArrowRight')
    expect(t.fired).toEqual(['comic:key', 'next:key'])
  })

  it('leaves every key to an input, a textarea, a select and contenteditable', () => {
    const t = setup()
    for (const part of ['input', 'textarea', 'select', '[contenteditable]:not([contenteditable="false"])']) {
      expect(press(t, 'ArrowLeft', { target: inside(part) as unknown as EventTarget })).toBe(false)
      expect(press(t, 'a', { target: inside(part) as unknown as EventTarget })).toBe(false)
    }
    expect(t.fired).toEqual([])
  })

  it('leaves Space and Enter to a button, a link, a role button and a switch, but not other keys', () => {
    const t = setup()
    for (const part of ['button', 'a[href]', '[role="button"]', '[role="switch"]']) {
      const target = inside(part) as unknown as EventTarget
      expect(press(t, ' ', { target })).toBe(false)
      expect(press(t, 'Enter', { target })).toBe(false)
      expect(press(t, 'ArrowLeft', { target })).toBe(true)
    }
    expect(t.fired).toEqual(['back:key', 'back:key', 'back:key', 'back:key'])
    press(t, 'Enter')
    expect(t.fired.at(-1)).toBe('fit:key')
  })

  it("leaves Space and Enter to a menu's item, an option, a tab, a checkbox, a radio and a summary", () => {
    const t = setup()
    const parts = [
      '[role="menuitem"]',
      '[role="menuitemcheckbox"]',
      '[role="menuitemradio"]',
      '[role="option"]',
      '[role="tab"]',
      '[role="checkbox"]',
      '[role="radio"]',
      'summary',
    ]
    for (const part of parts) {
      const target = inside(part) as unknown as EventTarget
      expect(press(t, ' ', { target })).toBe(false)
      expect(press(t, 'Enter', { target })).toBe(false)
    }
    expect(t.fired).toEqual([])
  })

  it('fires a repeated keydown only for a control with repeat', () => {
    const t = setup()
    press(t, 'ArrowRight')
    press(t, 'ArrowRight', { repeat: true })
    press(t, 'ArrowLeft')
    const prevented = press(t, 'ArrowLeft', { repeat: true })
    expect(t.fired).toEqual(['next:key', 'next:key', 'back:key'])
    // Its default stays prevented, as the first press's was.
    expect(prevented).toBe(true)
  })

  it('leaves the default when onAction returns false, the repeats too', () => {
    const t = setup({ answer: (action) => (action === 'go' ? false : undefined) })
    expect(press(t, ' ')).toBe(false)
    expect(press(t, ' ', { repeat: true })).toBe(false)
    expect(press(t, 'ArrowLeft')).toBe(true)
    expect(t.fired).toEqual(['go:key', 'back:key'])
  })
})

describe('keyLabel and legendRows', () => {
  it('says a binding as a keycap does', () => {
    expect(keyLabel('ArrowLeft')).toBe('←')
    expect(keyLabel('ArrowDown')).toBe('↓')
    expect(keyLabel('Space')).toBe('Space')
    expect(keyLabel('PageUp')).toBe('PgUp')
    expect(keyLabel('PageDown')).toBe('PgDn')
    expect(keyLabel('Escape')).toBe('Esc')
    expect(keyLabel('Ctrl+ArrowLeft')).toBe('Ctrl+←')
    expect(keyLabel('z')).toBe('Z')
    expect(keyLabel('?')).toBe('?')
    expect(keyLabel('Home')).toBe('Home')
  })

  it('puts controls with the same words in one row, in first-seen order, and leaves out those with none', () => {
    const rows = legendRows([
      { action: 'prev', keys: ['ArrowLeft'], buttons: ['left', 'lsLeft'], does: 'Previous / next page' },
      { action: 'mute', buttons: ['north'] },
      { action: 'fit', keys: ['a'], buttons: ['west'], does: 'Switch the fit' },
      { action: 'next', keys: ['ArrowRight'], buttons: ['right', 'lsRight'], does: 'Previous / next page' },
      { action: 'menu', buttons: ['start'], does: 'Open the menu' },
    ])
    expect(rows).toEqual([
      { does: 'Previous / next page', keys: ['←', '→'], buttons: ['left', 'lsLeft', 'right', 'lsRight'] },
      { does: 'Switch the fit', keys: ['A'], buttons: ['west'] },
      { does: 'Open the menu', keys: [], buttons: ['start'] },
    ])
  })
})

describe('dominantStick', () => {
  const MOVES: Control<Action>[] = [
    { action: 'next', buttons: ['lsRight'], repeat: true },
    { action: 'back', buttons: ['lsDown'], repeat: true },
  ]

  it('off, a diagonal is both directions', () => {
    const { pad, fired, frame } = connected({ controls: MOVES })
    pad.tilt(0, 0.8)
    pad.tilt(1, 0.7)
    frame()
    expect(fired.sort()).toEqual(['back:pad', 'next:pad'])
  })

  it('on, a diagonal is one direction, its stronger axis', () => {
    const { pad, fired, frame } = connected({ controls: MOVES, dominantStick: true })
    pad.tilt(0, 0.8)
    pad.tilt(1, 0.7)
    frame()
    pad.tilt(0, 0)
    pad.tilt(1, 0)
    frame()
    pad.tilt(0, 0.7)
    pad.tilt(1, 0.8)
    frame()
    expect(fired).toEqual(['next:pad', 'back:pad'])
  })

  it('on, a stick held near the diagonal does not flip; pushed clearly the other way, it turns', () => {
    const { pad, fired, frame } = connected({ controls: MOVES, dominantStick: true })
    pad.tilt(0, 0.72)
    pad.tilt(1, 0.7)
    frame()
    pad.tilt(1, 0.75)
    frame()
    pad.tilt(0, 0.7)
    frame()
    expect(fired).toEqual(['next:pad'])
    pad.tilt(0, 0.65)
    pad.tilt(1, 0.8)
    frame()
    expect(fired).toEqual(['next:pad', 'back:pad'])
  })
})
