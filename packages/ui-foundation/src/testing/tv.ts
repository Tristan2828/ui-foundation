// Helpers for driving a couch app (`@tristan2828/ui-foundation/tv`) in
// Playwright: which item has focus, and a pad press on a paused fake clock.
import { expect, type Locator, type Page } from '@playwright/test'
import type { PadButton } from '../hooks/use-controls'
import type { FakeGamepad } from './gamepad'

export type TvFocus = {
  /** The focused item. */
  focused: () => Locator
  /** Its key (its `id`), or null with nothing focused. */
  key: () => Promise<string | null>
  /** Waits for the item with this key to have focus. */
  expectKey: (key: string) => Promise<void>
  /** Waits for exactly one focused item to be drawn. */
  expectOne: () => Promise<void>
  /** What is in use: the pad, the keys, a TV's own remote or the mouse. */
  mode: () => Promise<'pad' | 'keys' | 'remote' | 'mouse' | null>
}

/** Reads the focus engine's state from the page. */
export function tvFocus(page: Page): TvFocus {
  const focused = () => page.locator('[data-focused]')
  return {
    focused,
    key: async () => ((await focused().count()) === 0 ? null : focused().getAttribute('data-focus-item')),
    expectKey: (key) => expect(focused()).toHaveAttribute('data-focus-item', key),
    expectOne: () => expect(focused().filter({ visible: true })).toHaveCount(1),
    mode: async () => (await page.locator('html').getAttribute('data-input')) as 'pad' | 'keys' | 'remote' | 'mouse' | null,
  }
}

/** One press of a pad button on a fake clock the spec installed (`page.clock.install()`), where `pad.press` would wait forever. */
export async function pressOnClock(page: Page, pad: FakeGamepad, button: PadButton): Promise<void> {
  await pad.hold(button)
  await page.clock.fastForward(50)
  await pad.release(button)
  await page.clock.fastForward(50)
}
