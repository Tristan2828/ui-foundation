// A stand-in game controller for Playwright, behind
// `navigator.getGamepads()`, for a screen built on useControls
// (docs/foundation/controls.md "Testing with a pad"). Called before
// `goto`: an init script puts the pad in place, not yet connected.
//
//   const pad = await fakeGamepad(page)
//   await page.goto(url)
//   await pad.connect()
//   await pad.press('south')
//
// `press` waits for animation frames, which a paused fake clock never
// draws: there, `hold`, `clock.fastForward(50)`, `release`,
// `clock.fastForward(50)`.
import type { Page } from '@playwright/test'
import type { PadButton } from '../hooks/use-controls'

export type FakeGamepadOptions = {
  /** `standard` unless told otherwise; anything else is a pad the browser can't map. */
  mapping?: string
  id?: string
}

export type FakeStick = 'left' | 'right'

export type FakeGamepad = {
  /** Shows the pad to the page and dispatches `gamepadconnected`. */
  connect: () => Promise<void>
  /** Takes it away and dispatches `gamepaddisconnected`. */
  disconnect: () => Promise<void>
  /** Holds a button down (a stick direction tilts that stick fully). Draws no frame. */
  hold: (button: PadButton) => Promise<void>
  /** Lets it go (a stick direction centres that axis). Draws no frame. */
  release: (button: PadButton) => Promise<void>
  /** Sets a stick's position, each axis -1 to 1, up negative. Draws no frame. */
  tilt: (stick: FakeStick, x: number, y: number) => Promise<void>
  /** Holds, waits two animation frames, releases and waits two more. Never with a paused clock. */
  press: (button: PadButton) => Promise<void>
}

// Where each name lives on a standard pad: a button's index, or an axis
// and the way it's pushed. Typed by PadButton, so a name added there
// can't be missed here.
type Place = { button: number } | { axis: number; sign: 1 | -1 }
const PLACES: Record<PadButton, Place> = {
  south: { button: 0 },
  east: { button: 1 },
  west: { button: 2 },
  north: { button: 3 },
  l1: { button: 4 },
  r1: { button: 5 },
  l2: { button: 6 },
  r2: { button: 7 },
  select: { button: 8 },
  start: { button: 9 },
  l3: { button: 10 },
  r3: { button: 11 },
  up: { button: 12 },
  down: { button: 13 },
  left: { button: 14 },
  right: { button: 15 },
  lsLeft: { axis: 0, sign: -1 },
  lsRight: { axis: 0, sign: 1 },
  lsUp: { axis: 1, sign: -1 },
  lsDown: { axis: 1, sign: 1 },
  rsLeft: { axis: 2, sign: -1 },
  rsRight: { axis: 2, sign: 1 },
  rsUp: { axis: 3, sign: -1 },
  rsDown: { axis: 3, sign: 1 },
}

type Stand = {
  show: (on: boolean) => void
  button: (index: number, down: boolean) => void
  axis: (index: number, value: number) => void
}
type WithStand = { __fakeGamepad: Stand }

/** Puts a stand-in pad behind `navigator.getGamepads()`. Call before `goto`. */
export async function fakeGamepad(page: Page, { mapping = 'standard', id = 'Fake pad (STANDARD GAMEPAD)' }: FakeGamepadOptions = {}): Promise<FakeGamepad> {
  await page.addInitScript(
    ({ mapping, id }) => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }))
      const axes = [0, 0, 0, 0]
      let shown = false
      const pad = () => ({
        id,
        index: 0,
        connected: shown,
        mapping,
        timestamp: performance.now(),
        buttons: buttons.map((b) => ({ ...b })),
        axes: [...axes],
        vibrationActuator: null,
      })
      Object.defineProperty(navigator, 'getGamepads', {
        configurable: true,
        value: () => [shown ? pad() : null, null, null, null],
      })
      const stand: Stand = {
        show(on) {
          shown = on
          const event = new Event(on ? 'gamepadconnected' : 'gamepaddisconnected')
          Object.defineProperty(event, 'gamepad', { value: pad() })
          window.dispatchEvent(event)
        },
        button(index, down) {
          buttons[index] = { pressed: down, touched: down, value: down ? 1 : 0 }
        },
        axis(index, value) {
          axes[index] = value
        },
      }
      ;(window as unknown as WithStand).__fakeGamepad = stand
    },
    { mapping, id },
  )

  const set = (button: PadButton, down: boolean) => {
    const place = PLACES[button]
    return page.evaluate(
      ({ place, down }) => {
        const stand = (window as unknown as WithStand).__fakeGamepad
        if ('button' in place) stand.button(place.button, down)
        else stand.axis(place.axis, down ? place.sign : 0)
      },
      { place, down },
    )
  }
  const frames = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        }),
    )

  return {
    connect: () => page.evaluate(() => (window as unknown as WithStand).__fakeGamepad.show(true)),
    disconnect: () => page.evaluate(() => (window as unknown as WithStand).__fakeGamepad.show(false)),
    hold: (button) => set(button, true),
    release: (button) => set(button, false),
    tilt: (stick, x, y) =>
      page.evaluate(
        ({ base, x, y }) => {
          const stand = (window as unknown as WithStand).__fakeGamepad
          stand.axis(base, x)
          stand.axis(base + 1, y)
        },
        { base: stick === 'left' ? 0 : 2, x, y },
      ),
    press: async (button) => {
      await set(button, true)
      await frames()
      await set(button, false)
      await frames()
    },
  }
}
