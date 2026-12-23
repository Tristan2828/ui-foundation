import type { Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'
import { fakeGamepad, type FakeGamepad, type FakeGamepadOptions } from '../src/testing/gamepad'
import { pressOnClock, tvFocus } from '../src/testing/tv'

// What a couch app meets between its parts: back through two levels, a page
// that fails, a paged row after Back, unsaved changes, which toast can be
// undone and for how long, a controller coming and going, Enter and Escape
// while typing, and a player's keys with its toasts clear of its chrome.
const story = (id: string, { theme = 'dark', path = '' }: { theme?: 'light' | 'dark'; path?: string } = {}) =>
  `http://localhost:6180/story.html?id=tv-${id}&theme=${theme}&density=extra-large${path && `#${path}`}`

type OpenOptions = { path?: string; theme?: 'light' | 'dark'; pad?: FakeGamepadOptions }
async function open(page: Page, id: string, { path, theme, pad: options }: OpenOptions = {}) {
  await page.setViewportSize({ width: 1920, height: 1080 })
  const pad = await fakeGamepad(page, options)
  await page.goto(story(id, { path, theme }))
  return { pad, tv: tvFocus(page) }
}

const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', south: 'Enter', east: 'Escape', west: 'x' } as const
type Press = (...buttons: (keyof typeof KEYS)[]) => Promise<void>
const withPad = (_page: Page, pad: FakeGamepad): Press => async (...buttons) => {
  for (const button of buttons) await pad.press(button)
}
const withKeys = (page: Page): Press => async (...buttons) => {
  for (const button of buttons) await page.keyboard.press(KEYS[button])
}

const title = (page: Page) => page.getByRole('heading', { level: 1 })
const toast = (page: Page, text: string) => page.locator('[data-sonner-toast]').filter({ hasText: text })
/** On a clock that stands still, a toast is drawn a moment after it is asked for. */
const drawToast = (page: Page) => page.clock.runFor(50)
const path = (page: Page) => new URL(page.url()).hash

for (const [name, pressing] of [
  ['the pad', withPad],
  ['the keys', withKeys],
] as const) {
  test.describe(`with ${name}`, () => {
    test("back in a panel goes to its list's open section, and there to the rail", async ({ page }) => {
      const { pad, tv } = await open(page, 'screens--states', { path: '/options' })
      await tv.expectKey('Playback')
      await pad.connect()
      const press = pressing(page, pad)
      await press('down', 'south')
      await expect(page.getByText('Beside Captions')).toBeVisible()
      await press('right')
      await expect(page.getByText('In Captions')).toBeVisible()
      await press('down')
      await tv.expectKey('second-choice')
      await press('east')
      await tv.expectKey('Captions')
      await tv.expectOne()
      await expect(page.getByText('Beside Captions')).toBeVisible()
      expect(path(page)).toBe('#/options')
      await press('east')
      await tv.expectKey('rail:options')
      await tv.expectOne()
    })

    test("a page that fails puts focus on Try Again, and what it brings takes focus where the page asks", async ({ page }) => {
      const { pad, tv } = await open(page, 'screens--states')
      await tv.expectKey('queue-1')
      await pad.connect()
      const press = pressing(page, pad)
      await press('left', 'down', 'south')
      await expect(title(page)).toHaveText('Flaky')
      await expect(page.getByRole('status', { name: 'Loading' })).toBeVisible()
      await expect(tv.focused()).toHaveText('Try Again')
      await tv.expectOne()
      await expect(page.getByText('Connection problem')).toBeVisible()
      await press('south')
      await expect(page.locator('[data-kind="network"]')).toHaveAttribute('aria-busy', 'true')
      await expect(tv.focused()).toHaveText('Try Again')
      await tv.expectKey('flaky-2')
      await tv.expectOne()
    })

    test('a page a retry can not fix has Go Back, which does what back does', async ({ page }) => {
      const { pad, tv } = await open(page, 'screens--states', { path: '/missing' })
      await expect(tv.focused()).toHaveText('Go Back')
      await expect(page.getByRole('button', { name: 'Try Again' })).toHaveCount(0)
      await pad.connect()
      const press = pressing(page, pad)
      await press('south')
      await tv.expectKey('rail:missing')
      await tv.expectOne()
    })

    test('back to a paged row finds as many cards as it had, and the one it left', async ({ page }) => {
      const { pad, tv } = await open(page, 'screens--states')
      await tv.expectKey('queue-1')
      await pad.connect()
      const press = pressing(page, pad)
      const cards = page.locator('[data-focus-item^="queue-"]')
      await expect(cards).toHaveCount(12)
      for (let i = 1; i < 15; i++) await press('right')
      await tv.expectKey('queue-15')
      await expect(cards).toHaveCount(24)
      await press('south')
      await tv.expectKey('play')
      expect(path(page)).toBe('#/videos/15')
      await press('east')
      await expect(page.getByRole('status', { name: 'Loading' })).toBeVisible()
      await tv.expectKey('queue-15')
      await expect(cards).toHaveCount(24)
      await expect(page.getByText('15 of 40')).toBeVisible()

      // A reload is the same entry; the section opened afresh is a new one.
      await page.reload()
      await tv.expectKey('queue-15')
      await expect(cards).toHaveCount(24)
    })

    test('back with changes asks first, on Keep Editing; with none it goes', async ({ page }) => {
      const { pad, tv } = await open(page, 'overlays--discard-guard')
      await tv.expectKey('edit')
      await pad.connect()
      const press = pressing(page, pad)
      await press('south')
      await tv.expectKey('Blue')
      await press('east')
      await tv.expectKey('edit')

      await press('south')
      await tv.expectKey('Blue')
      await press('right', 'south')
      await expect(page.getByTestId('colour')).toHaveText('Green')
      const asks = page.getByRole('dialog', { name: 'Discard changes?' })
      for (const keep of ['south', 'east'] as const) {
        await press('east')
        await expect(asks).toBeVisible()
        await expect(tv.focused()).toHaveText('Keep Editing')
        await press(keep)
        await expect(asks).toHaveCount(0)
        await tv.expectKey('Green')
        await expect(page.getByTestId('colour')).toHaveText('Green')
      }
      await press('east', 'right')
      await expect(tv.focused()).toHaveText('Discard')
      await press('south')
      await expect(asks).toHaveCount(0)
      await expect(title(page)).toHaveText('Shelf')
      await tv.expectKey('edit')
      await tv.expectOne()
    })
  })
}

test('Go Back works with the mouse', async ({ page }) => {
  const { tv } = await open(page, 'screens--states', { path: '/missing' })
  await page.getByRole('button', { name: 'Go Back' }).click()
  await tv.expectKey('rail:missing')
})

test.describe('toasts', () => {
  // The clock stands still, so a toast goes only when the test says.
  async function openPaused(page: Page) {
    await page.clock.install()
    const { pad, tv } = await open(page, 'overlays--toast-with-undo')
    await tv.expectKey('Harbor Light')
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000))
    return { pad, tv }
  }

  test('a toast stays 4 seconds, and 6.5 with Undo', async ({ page }) => {
    await openPaused(page)
    await page.locator('[data-focus-item="plain"]').click()
    await drawToast(page)
    const plain = toast(page, 'Added to Queue')
    await expect(plain).toBeVisible()
    await page.clock.runFor(3_900)
    await expect(plain).toHaveAttribute('data-removed', 'false')
    await page.clock.runFor(400)
    await expect(plain).toHaveCount(0)

    await page.locator('[data-focus-item="Harbor Light"]').click()
    await drawToast(page)
    const undoable = toast(page, 'Removed Harbor Light')
    await expect(undoable).toContainText('Undo')
    await page.clock.runFor(6_400)
    await expect(undoable).toHaveAttribute('data-removed', 'false')
    await page.clock.runFor(400)
    await expect(undoable).toHaveCount(0)
  })

  test('a newer toast of any kind retires an older Undo, for good', async ({ page }) => {
    await openPaused(page)
    const removed = page.getByTestId('removed')
    await page.locator('[data-focus-item="Harbor Light"]').click()
    await drawToast(page)
    const undoable = toast(page, 'Removed Harbor Light')
    await expect(undoable).toContainText('Undo')
    await page.locator('[data-focus-item="plain"]').click()
    await drawToast(page)
    await expect(toast(page, 'Added to Queue')).toBeVisible()
    await expect(undoable).toBeVisible()
    await expect(undoable).not.toContainText('Undo')
    // The plain one goes first, and the older one still can't be undone: the page hears the action.
    await page.clock.runFor(4_300)
    await expect(toast(page, 'Added to Queue')).toHaveCount(0)
    await expect(undoable).toBeVisible()
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('x')
    await expect(removed).toHaveText('Harbor Light, the page')
  })

  test('a controller coming and going is said, and takes the Undo of the toast before it', async ({ page }) => {
    const { pad, tv } = await openPaused(page)
    await page.keyboard.press('Enter')
    await drawToast(page)
    await expect(toast(page, 'Removed Harbor Light')).toContainText('Undo')
    await pad.connect()
    await drawToast(page)
    await expect(toast(page, 'Controller connected')).toBeVisible()
    await expect(toast(page, 'Removed Harbor Light')).not.toContainText('Undo')
    await pressOnClock(page, pad, 'right')
    await tv.expectKey('The Long Walk')
    await pad.disconnect()
    await drawToast(page)
    await expect(toast(page, 'Controller disconnected')).toBeVisible()
  })

  test('a controller the browser can not map is said so', async ({ page }) => {
    const { pad } = await open(page, 'overlays--toast-with-undo', { pad: { mapping: '' } })
    await pad.connect()
    await expect(toast(page, "This controller can't be read. Try its X-input mode.")).toBeVisible()
  })
})

test.describe('typing', () => {
  async function openEntry(page: Page) {
    const { pad, tv } = await open(page, 'typing--full-layout')
    await tv.expectKey('rename')
    await pad.connect()
    await pad.press('south')
    await tv.expectKey('text-entry:keys:1:0')
    return { pad, tv }
  }
  const box = (page: Page) => page.getByRole('textbox', { name: 'Shelf Name' })
  const ended = (page: Page) => page.getByTestId('ended')

  test('Enter in the text box submits, and Escape cancels', async ({ page }) => {
    const { tv } = await openEntry(page)
    await page.keyboard.type('Rain')
    await expect(box(page)).toHaveValue('Rain')
    await page.keyboard.press('Enter')
    await expect(ended(page)).toHaveText('Saved "Rain"')
    await tv.expectKey('rename')
    await page.keyboard.press('Enter')
    await expect(box(page)).toBeFocused()
    await page.keyboard.type('y')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(ended(page)).toHaveText('Cancelled "Rain"')
  })

  test('on the key grid Escape cancels at once, where B and Backspace delete first', async ({ page }) => {
    const { pad, tv } = await openEntry(page)
    await pad.press('south')
    await pad.press('south')
    await expect(page.locator('[data-slot="tv-text-display"]')).toHaveText('Qq')
    await pad.press('east')
    await expect(page.locator('[data-slot="tv-text-display"]')).toHaveText('Q')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(ended(page)).toHaveText('Cancelled ""')
    await tv.expectKey('rename')

    await pad.press('south')
    await tv.expectKey('text-entry:keys:1:0')
    await pad.press('south')
    await pad.press('south')
    await page.keyboard.press('Backspace')
    await expect(box(page)).toHaveValue('Q')
  })

  test("in a page's keyboard Backspace deletes and Escape passes on; Enter in its box searches", async ({ page }) => {
    const { tv } = await open(page, 'typing--search-layout')
    await tv.expectKey('keys:0:0')
    await page.keyboard.press('ArrowRight')
    const search = page.getByRole('textbox', { name: 'Search' })
    await expect(search).toBeFocused()
    await page.keyboard.type('night')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('searched')).toHaveText('night')
    await page.keyboard.press('ArrowDown')
    await expect(tv.focused()).toHaveAttribute('data-focus-item', /^keys:/)
    await page.keyboard.press('Escape')
    await expect(search).toHaveValue('night')
    await page.keyboard.press('Backspace')
    await expect(search).toHaveValue('nigh')
  })
})

test.describe('the player', () => {
  const now = (page: Page) => page.getByRole('slider', { name: 'Position' })
  const inset = (page: Page) => page.evaluate(() => document.documentElement.style.getPropertyValue('--tv-chrome-inset'))

  test("the kit's keys and buttons each do their one thing", async ({ page }) => {
    const { pad } = await open(page, 'player--controls')
    await pad.connect()
    await pad.press('south')
    await expect(page.getByText('Paused')).toBeVisible()
    const at = (seconds: number) => expect(now(page)).toHaveAttribute('aria-valuenow', String(seconds))
    await at(450)
    for (const [button, seconds] of [['r1', 460], ['l1', 450], ['r2', 510], ['l2', 450]] as const) {
      await pad.press(button)
      await at(seconds)
    }
    for (const [key, seconds] of [
      ['l', 460],
      ['j', 450],
      ['Control+ArrowRight', 510],
      ['Control+ArrowLeft', 450],
      [']', 600],
      ['PageDown', 900],
      // At a chapter's start: the one before.
      ['[', 600],
      ['l', 610],
      ['PageUp', 600],
    ] as const) {
      await page.keyboard.press(key)
      await at(seconds)
    }
    await expect(page.getByText('The Steps')).toBeVisible()
    await page.keyboard.press('Space')
    await expect(page.getByText('Playing')).toBeVisible()
    await page.keyboard.press('k')
    await expect(page.getByText('Paused')).toBeVisible()
  })

  test('a held shoulder button keeps seeking; a held trigger seeks once', async ({ page }) => {
    await page.clock.install()
    const { pad } = await open(page, 'player--controls')
    await expect(title(page)).toBeVisible()
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000))
    await pad.connect()
    await page.clock.runFor(50)
    await pad.hold('r2')
    await page.clock.runFor(1_000)
    await pad.release('r2')
    await page.clock.runFor(50)
    await expect(now(page)).toHaveAttribute('aria-valuenow', '510')
    await pad.hold('r1')
    await page.clock.runFor(1_000)
    await pad.release('r1')
    await expect.poll(async () => Number(await now(page).getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(540)
  })

  for (const width of [1920, 3840]) {
    test(`a toast is clear of the chrome at ${width} wide, and comes down as it hides`, async ({ page }) => {
      await page.clock.install()
      await open(page, 'player--controls')
      await page.setViewportSize({ width, height: (width * 9) / 16 })
      await expect(title(page)).toBeVisible()
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000))
      await page.keyboard.press('c')
      await drawToast(page)
      const said = toast(page, 'Captions on')
      await expect(said).toBeVisible()
      await page.clock.runFor(1_000)
      const bottomOf = async () => {
        const box = (await said.boundingBox())!
        return box.y + box.height
      }
      const chrome = (await page.locator('[data-slot="player-bottom"]').boundingBox())!
      expect(await inset(page)).toBe(`${Math.round(chrome.height)}px`)
      await expect.poll(bottomOf).toBeLessThanOrEqual(chrome.y)
      expect(await bottomOf()).toBeGreaterThan(chrome.y - width / 40)

      await page.clock.runFor(2_600)
      await expect(title(page)).toBeHidden()
      expect(await inset(page)).toBe('')
      await expect.poll(bottomOf).toBeGreaterThan(chrome.y + chrome.height / 2)
    })
  }
})

for (const theme of ['light', 'dark'] as const) {
  test(`axe passes on the pages that load and fail and on the guard, ${theme}`, async ({ page }) => {
    const check = async () => {
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
            .map((animation) => animation.finished.catch(() => {})),
        ),
      )
      const results = await new AxeBuilder({ page }).analyze()
      expect(results.violations).toEqual([])
    }
    const { tv } = await open(page, 'screens--states', { path: '/missing', theme })
    await expect(tv.focused()).toHaveText('Go Back')
    await check()
    await open(page, 'screens--states', { path: '/options', theme })
    await tv.expectKey('Playback')
    await check()
    await open(page, 'overlays--discard-guard', { theme })
    await tv.expectKey('edit')
    await page.keyboard.press('Enter')
    await tv.expectKey('Blue')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('colour')).toHaveText('Green')
    await page.keyboard.press('Escape')
    await expect(tv.focused()).toHaveText('Keep Editing')
    await check()
  })
}
