import type { Locator, Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'
import { fakeGamepad, type FakeGamepad } from '../src/testing/gamepad'
import { pressOnClock, tvFocus } from '../src/testing/tv'

// The couch focus engine in a real browser (TV/Focus's Engine story): each
// focus rule driven with the pad and with the arrow keys, the ring on the
// focused box, scrolling, the three input modes, a page restored on back
// and after a reload. The rules themselves are tests/tv-focus-rules.test.ts's
// and the engine's bookkeeping tests/tv-focus-engine.test.tsx's. A held
// button runs on Playwright's fake clock.
const STORY = 'http://localhost:6180/story.html?id=tv-focus--engine'

const box = (page: Page, key: string) => page.locator(`[data-focus-item="${key}"]`)
const ring = (page: Page) => page.locator('[data-tv-ring]')
const removeKey = (page: Page) => page.keyboard.press('x')

async function open(page: Page, { theme = 'light', clock = false }: { theme?: 'light' | 'dark'; clock?: boolean } = {}) {
  await page.setViewportSize({ width: 1280, height: 720 })
  if (clock) await page.clock.install()
  const pad = await fakeGamepad(page)
  await page.goto(`${STORY}&theme=${theme}`)
  // The page restores itself: nothing saved, so its fallback.
  const tv = tvFocus(page)
  await tv.expectKey('open')
  // The font moves the boxes when it comes, and on a paused clock the ring wouldn't follow.
  await page.evaluate(() => document.fonts.ready.then(() => {}))
  // Paused, so a held button is held only as long as the test says.
  if (clock) await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000))
  await pad.connect()
  if (clock) await page.clock.runFor(50)
  return { pad, tv }
}

const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', south: 'Enter', east: 'Escape' } as const
type Press = (button: keyof typeof KEYS) => Promise<void>
const withPad = (_page: Page, pad: FakeGamepad): Press => (button) => pad.press(button)
const withKeys = (page: Page): Press => (button) => page.keyboard.press(KEYS[button])

for (const [name, pressing] of [
  ['the pad', withPad],
  ['the arrow keys', withKeys],
] as const) {
  test.describe(`with ${name}`, () => {
    test('moves in a row, across rows and into the rail, and each gives back its last box', async ({ page }) => {
      const { pad, tv } = await open(page)
      const press = pressing(page, pad)
      await press('down')
      await tv.expectKey('first-1')
      await expect(box(page, 'first-1')).toBeFocused()
      await press('right')
      await tv.expectKey('first-2')
      // Straight below, never visited; then back up to the remembered one.
      await press('down')
      await tv.expectKey('second-2')
      await press('left')
      await press('up')
      await tv.expectKey('first-2')
      await press('down')
      await tv.expectKey('second-1')
      // The rail's current section, and back to where the content was.
      await press('left')
      await tv.expectKey('home')
      await press('right')
      await tv.expectKey('second-1')
    })

    test("a grid's top row goes up to the current tab, and a tab changes on A only", async ({ page }) => {
      const { pad, tv } = await open(page)
      const press = pressing(page, pad)
      for (const key of ['first-1', 'second-1', 'third-1', 'tab-Saved', 'grid-1']) {
        await press('down')
        if (key === 'grid-1') break
        await tv.expectKey(key)
      }
      await expect(tv.focused()).toHaveAttribute('data-focus-item', /^grid-/)
      await press('up')
      await tv.expectKey('tab-Saved')
      await press('right')
      await tv.expectKey('tab-Done')
      await expect(page.getByText('Showing Saved')).toBeVisible()
      await press('south')
      await expect(page.getByText('Showing Done')).toBeVisible()
    })

    test('a trap starts on its start box, holds focus, closes on back and gives focus back', async ({ page }) => {
      const { pad, tv } = await open(page)
      const press = pressing(page, pad)
      await press('south')
      await tv.expectKey('trap-cancel')
      for (const way of ['up', 'right', 'down'] as const) {
        await press(way)
        await tv.expectKey('trap-cancel')
      }
      await press('left')
      await press('left')
      await tv.expectKey('trap-delete')
      await press('east')
      await tv.expectKey('open')
      await expect(box(page, 'trap-cancel')).toHaveCount(0)
      await expect(page.getByTestId('picked')).toHaveText('nothing')
      await press('south')
      await press('south')
      await expect(page.getByTestId('picked')).toHaveText('Cancel')
      await tv.expectKey('open')
    })
  })
}

test('a diagonal on the stick moves once, along its stronger axis', async ({ page }) => {
  const { pad, tv } = await open(page, { clock: true })
  await pressOnClock(page, pad, 'down')
  await pressOnClock(page, pad, 'right')
  await tv.expectKey('first-2')
  await pad.tilt('left', 0.8, 0.7)
  await page.clock.fastForward(50)
  await tv.expectKey('first-3')
  await pad.tilt('left', 0, 0)
  await page.clock.fastForward(50)
  await pad.tilt('left', 0.7, 0.8)
  await page.clock.fastForward(50)
  await expect(tv.focused()).toHaveAttribute('data-focus-item', /^second-/)
})

test('a held direction runs to the end of its row and stops; a fresh press crosses', async ({ page }) => {
  const { pad, tv } = await open(page, { clock: true })
  await pressOnClock(page, pad, 'down')
  await tv.expectKey('first-1')
  await pad.hold('right')
  await page.clock.fastForward(50)
  await tv.expectKey('first-2')
  await page.clock.runFor(3_000)
  await tv.expectKey('first-12')
  await pad.release('right')
  await page.clock.fastForward(50)
  await pad.hold('left')
  await page.clock.runFor(3_000)
  await tv.expectKey('first-1')
  await pad.release('left')
  await page.clock.fastForward(50)
  await pressOnClock(page, pad, 'left')
  await tv.expectKey('home')
})

test('a removed box hands focus to its neighbour; a row that empties, to the next row, then the previous', async ({ page }) => {
  const { tv } = await open(page)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await tv.expectKey('second-1')
  await removeKey(page)
  await tv.expectKey('second-2')
  await removeKey(page)
  await expect(page.getByText('Second Row')).toHaveCount(0)
  await tv.expectKey('third-1')
  // The last box of a row goes to the one before it, up to the row's own end.
  for (let i = 2; i <= 5; i++) await page.keyboard.press('ArrowRight')
  await tv.expectKey('third-5')
  await removeKey(page)
  await tv.expectKey('third-4')
  for (const next of ['third-3', 'third-2', 'third-1']) {
    await removeKey(page)
    await tv.expectKey(next)
  }
  await removeKey(page)
  await tv.expectKey('tab-Saved')
})

test('a removed box works the same from the pad, and focus is never dropped', async ({ page }) => {
  const { pad, tv } = await open(page)
  await pad.press('down')
  await pad.press('right')
  await pad.press('west')
  await tv.expectKey('first-3')
  await expect(box(page, 'first-3')).toBeFocused()
})

test('back and a reload land where focus was; a new page takes focus once it is ready', async ({ page }) => {
  const { pad, tv } = await open(page)
  await pad.press('down')
  await pad.press('down')
  await tv.expectKey('second-1')
  await page.reload()
  await tv.expectKey('second-1')
  await pad.connect()
  // The ring comes with it: a pad was in use.
  await expect(ring(page)).toBeVisible()

  await pad.press('left')
  await pad.press('down')
  await tv.expectKey('later')
  await pad.press('south')
  await expect(page.getByText('Loading')).toBeVisible()
  await tv.expectKey('later')
  await page.evaluate(() => window.dispatchEvent(new Event('fixture:ready')))
  await tv.expectKey('later-2')
  await pad.press('east')
  await expect(page.getByText('First Row')).toBeVisible()
  await tv.expectKey('later')
  await pad.press('right')
  await tv.expectKey('second-1')
})

test('a press held while a page loads does nothing on it', async ({ page }) => {
  const { tv } = await open(page)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowDown')
  await tv.expectKey('later')
  // Down again without an up is a held key: the browser marks it `repeat`.
  await page.keyboard.down('Enter')
  await expect(page.getByText('Loading')).toBeVisible()
  await page.keyboard.down('Enter')
  await page.evaluate(() => window.dispatchEvent(new Event('fixture:ready')))
  await tv.expectKey('later-2')
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await expect(page.getByTestId('presses')).toHaveText('0')
  await page.keyboard.up('Enter')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('presses')).toHaveText('1')
})

test('a direction held through a reload leaves the page to land where focus was', async ({ page }) => {
  const { tv } = await open(page)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await tv.expectKey('second-1')
  await page.keyboard.down('ArrowDown')
  await tv.expectKey('third-1')
  await page.reload()
  await page.keyboard.down('ArrowDown')
  await page.keyboard.down('ArrowDown')
  await tv.expectKey('third-1')
  await page.keyboard.up('ArrowDown')
})

test('a trap stops clicks and hovers behind it', async ({ page }) => {
  const { tv } = await open(page)
  await page.keyboard.press('Enter')
  await tv.expectKey('trap-cancel')
  await box(page, 'later').click()
  await tv.expectKey('trap-cancel')
  await expect(page.getByText('First Row')).toBeVisible()
  await box(page, 'trap-delete').click()
  await expect(page.getByTestId('picked')).toHaveText('Delete')
  await tv.expectKey('open')
})

test('the three input modes: the mouse takes over, focuses what it is over, and the first press after it only switches', async ({ page }) => {
  const { pad, tv } = await open(page)
  expect(await tv.mode()).toBe('pad')
  await page.keyboard.press('ArrowDown')
  await expect(page.getByTestId('mode')).toHaveText('keys')
  await pad.press('right')
  await expect(page.getByTestId('mode')).toHaveText('pad')
  await tv.expectKey('first-2')
  await expect(ring(page)).toBeVisible()

  const { x, y, width, height } = (await box(page, 'first-3').boundingBox())!
  const [midX, midY] = [x + width / 2, y + height / 2]
  await page.mouse.move(midX, midY)
  await page.mouse.move(midX + 10, midY)
  expect(await tv.mode()).toBe('pad')
  await page.mouse.move(midX + 40, midY, { steps: 4 })
  await expect(page.getByTestId('mode')).toHaveText('mouse')
  await tv.expectKey('first-3')
  await expect(ring(page)).toBeHidden()

  await pad.press('right')
  await expect(page.getByTestId('mode')).toHaveText('pad')
  await tv.expectKey('first-3')
  await expect(ring(page)).toBeVisible()
  await pad.press('right')
  await tv.expectKey('first-4')

  await box(page, 'open').click()
  await tv.expectKey('trap-cancel')
  expect(await tv.mode()).toBe('mouse')
  // Enter on a real button would press it by itself: here it only switches.
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('mode')).toHaveText('keys')
  await expect(box(page, 'trap-cancel')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('picked')).toHaveText('Cancel')
})

// How far the ring's edges are from its target's, out by the gap (5px at a 16px root).
const offBy = async (page: Page, target: Locator) => {
  const [a, b] = await Promise.all([ring(page).boundingBox(), target.boundingBox()])
  if (!a || !b) return Infinity
  return Math.max(
    Math.abs(b.x - a.x - 5),
    Math.abs(b.y - a.y - 5),
    Math.abs(a.width - b.width - 10),
    Math.abs(a.height - b.height - 10),
  )
}

test('the ring is on the focused box and glides to the next', async ({ page }) => {
  const { pad, tv } = await open(page, { clock: true })
  await page.clock.runFor(500)
  const [from, to] = [box(page, 'open'), box(page, 'home')]
  expect(await offBy(page, from)).toBeLessThan(1)
  await expect(ring(page)).toHaveCSS('outline-width', '4px')
  await expect(ring(page)).toHaveCSS('pointer-events', 'none')

  await pad.hold('left')
  await page.clock.runFor(80)
  await tv.expectKey('home')
  // On its way: off the old box, not yet on the new one.
  expect(await offBy(page, from)).toBeGreaterThan(5)
  expect(await offBy(page, to)).toBeGreaterThan(5)
  await page.clock.runFor(300)
  expect(await offBy(page, to)).toBeLessThan(1)
})

test("the ring is around a box's picture when it has one, and follows it as it lifts", async ({ page }) => {
  const { tv } = await open(page)
  await page.keyboard.press('ArrowDown')
  await tv.expectKey('first-1')
  const picture = box(page, 'first-1').locator('[data-focus-ring]')
  await expect(picture).toHaveCSS('transform', 'matrix(1.045, 0, 0, 1.045, 0, 0)')
  await expect.poll(() => offBy(page, picture)).toBeLessThan(1)
})

test('with less motion asked for, the ring does not glide and the picture does not lift', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const { pad, tv } = await open(page, { clock: true })
  await page.clock.runFor(500)
  await pad.hold('left')
  await page.clock.runFor(80)
  await tv.expectKey('home')
  expect(await offBy(page, box(page, 'home'))).toBeLessThan(1)
  await pad.release('left')
  await page.clock.runFor(50)
  await pressOnClock(page, pad, 'right')
  await pressOnClock(page, pad, 'down')
  await tv.expectKey('first-1')
  await expect(box(page, 'first-1').locator('[data-focus-ring]')).toHaveCSS('transform', 'none')
})

test('a focused box is scrolled to: its row sideways with room to spare, its row centred in the page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const { tv } = await open(page)
  await page.keyboard.press('ArrowDown')
  for (let i = 2; i <= 9; i++) await page.keyboard.press('ArrowRight')
  await tv.expectKey('first-9')
  const spare = () =>
    box(page, 'first-9').evaluate((el) => {
      const row = el.parentElement!.getBoundingClientRect()
      return row.right - el.getBoundingClientRect().right
    })
  // --tv-scroll-pad, 3.75rem.
  await expect.poll(spare).toBeCloseTo(60, 0)

  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(tv.focused()).toHaveAttribute('data-focus-item', /^third-/)
  const offCentre = () =>
    page.locator('[data-focus-group="third"]').evaluate((el) => {
      const rect = el.getBoundingClientRect()
      return Math.abs((rect.top + rect.bottom) / 2 - window.innerHeight / 2)
    })
  await expect.poll(offCentre).toBeLessThan(2)
})

for (const theme of ['light', 'dark'] as const) {
  test(`axe passes with the ring on and with a trap open, ${theme}`, async ({ page }) => {
    const { pad, tv } = await open(page, { theme })
    const check = async () => {
      await expect(ring(page)).toBeVisible()
      const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect(results.violations).toEqual([])
    }
    await pad.press('down')
    await tv.expectKey('first-1')
    await check()
    await pad.press('up')
    await pad.press('south')
    await tv.expectKey('trap-cancel')
    await check()
  })
}
