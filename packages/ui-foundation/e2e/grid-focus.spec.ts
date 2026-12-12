import AxeBuilder from './axe'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './test'
import { fakeGamepad, type FakeGamepad } from '../src/testing/gamepad'

// useGridFocus in a real browser (app/GridFocus's Wall story): a wall of
// covers in two runs, its D-pad, A and B declared by the story. The D-pad
// moves the ring to the nearest cover by where the covers are drawn, at a
// wide and a narrow width, stops at the edges and scrolls the cover into
// view; the ring is there only while the pad's focus is; A presses the
// cover's main control, and the remembered cover comes back after the
// screen is opened again or the page reloaded. The nearest-item rule is
// tests/use-grid-focus.test.ts's.
const STORY = 'http://localhost:6180/story.html?id=app-gridfocus--wall'

type Box = { key: string; top: number; bottom: number; left: number; right: number }

const ringed = (page: Page) => page.locator('[data-grid-focused]')

async function focusedBox(page: Page): Promise<Box> {
  await expect(ringed(page)).toHaveCount(1)
  return boxOf(ringed(page))
}

// Where it's drawn on the page (not the window), so a scroll between two reads doesn't move it.
const boxOf = (cover: Locator): Promise<Box> =>
  cover.evaluate((el) => {
    const rect = el.getBoundingClientRect()
    return {
      key: (el as HTMLElement).dataset.gridItem!,
      top: rect.top + window.scrollY,
      bottom: rect.bottom + window.scrollY,
      left: rect.left + window.scrollX,
      right: rect.right + window.scrollX,
    }
  })

// In the window: from 1px above its top to 1px past its bottom (sub-pixel rounding).
async function inWindow(page: Page, box: Box) {
  const scrollY = await page.evaluate(() => window.scrollY)
  expect(box.top - scrollY).toBeGreaterThanOrEqual(-1)
  expect(box.bottom - scrollY).toBeLessThanOrEqual(701)
}

const middle = (box: Box) => (box.left + box.right) / 2

async function open(page: Page, width: number, theme: 'light' | 'dark' = 'light') {
  await page.setViewportSize({ width, height: 700 })
  const pad = await fakeGamepad(page)
  await page.goto(`${STORY}&theme=${theme}`)
  await expect(page.locator('[data-grid-item]')).toHaveCount(24)
  await pad.connect()
  await expect(page.getByTestId('pad-state')).toHaveText('connected')
  return pad
}

// A press (it waits out the frames the pad is read on), then the ringed cover.
async function moveBy(page: Page, pad: FakeGamepad, button: 'up' | 'down' | 'left' | 'right') {
  await pad.press(button)
  return focusedBox(page)
}

for (const width of [1280, 600]) {
  test(`at ${width} px the D-pad moves to the nearest cover each way and stops at the edges`, async ({ page }) => {
    const pad = await open(page, width)
    await expect(ringed(page)).toHaveCount(0)
    // The first press rings the first cover in view.
    await pad.press('right')
    await expect(ringed(page)).toHaveAttribute('data-grid-item', '1')
    const first = await focusedBox(page)

    // The top-left corner: up and left stay.
    await pad.press('up')
    await pad.press('left')
    await expect(ringed(page)).toHaveAttribute('data-grid-item', '1')

    // Right along the row to its end, then no further: no wrap to the next row.
    let at = first
    for (;;) {
      await pad.press('right')
      const next = await focusedBox(page)
      if (next.key === at.key) break
      expect(Math.abs(next.top - at.top)).toBeLessThan(2)
      expect(next.left).toBeGreaterThan(at.right)
      at = next
    }
    const columns = Number(at.key)
    expect(columns).toBeGreaterThan(1)
    expect(columns).toBeLessThan(width === 1280 ? 14 : 8)
    const wrapped = await boxOf(page.locator(`[data-grid-item="${columns + 1}"]`))
    expect(wrapped.top).toBeGreaterThan(at.bottom)

    // Down: the next row, the same column.
    const below = await moveBy(page, pad, 'down')
    expect(below.top).toBeGreaterThan(at.bottom)
    expect(Math.abs(middle(below) - middle(at))).toBeLessThan(2)
    expect(below.key).toBe(String(columns * 2))

    // Left, then up: back along the row and up to the first row.
    const left = await moveBy(page, pad, 'left')
    expect(left.key).toBe(String(columns * 2 - 1))
    const up = await moveBy(page, pad, 'up')
    expect(up.key).toBe(String(columns - 1))
  })
}

test('down runs through both shelves to the bottom edge, each cover scrolled into view', async ({ page }) => {
  const pad = await open(page, 600)
  await pad.press('down')
  let at = await focusedBox(page)
  const keys = [at.key]
  for (;;) {
    await pad.press('down')
    const next = await focusedBox(page)
    if (next.key === at.key) break
    expect(next.top).toBeGreaterThan(at.bottom)
    await inWindow(page, next)
    keys.push(next.key)
    at = next
  }
  // Across the second shelf's heading, and the page scrolled to get there.
  expect(Number(at.key)).toBeGreaterThan(14)
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  expect(keys.length).toBeGreaterThan(3)
})

test('the ring is drawn only while the pad focus is on the cover; a click elsewhere takes it off', async ({ page }) => {
  const pad = await open(page, 1280)
  // The Tab order is unchanged: the covers themselves aren't in it.
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => document.activeElement?.hasAttribute('data-grid-item'))).toBe(false)

  await pad.press('right')
  const cover = page.locator('[data-grid-item="1"]')
  await expect(cover).toHaveAttribute('data-grid-focused', '')
  await expect(cover).toBeFocused()
  await expect(cover).toHaveCSS('outline-style', 'solid')
  await expect(cover).toHaveCSS('outline-width', '3px')
  // Another cover, focused or not, has none.
  await expect(page.locator('[data-grid-item="2"]')).toHaveCSS('outline-style', 'none')

  await page.getByRole('heading', { name: 'Wall' }).click()
  await expect(ringed(page)).toHaveCount(0)
  await expect(cover).toHaveCSS('outline-style', 'none')

  // The next press starts again from the remembered cover.
  await pad.press('right')
  await expect(ringed(page)).toHaveAttribute('data-grid-item', '1')
})

test('A presses the focused cover\'s main control; back lands on the same cover', async ({ page }) => {
  const pad = await open(page, 1280)
  await pad.press('right')
  await pad.press('right')
  await pad.press('right')
  await expect(ringed(page)).toHaveAttribute('data-grid-item', '3')
  await pad.press('south')
  await expect(page.getByTestId('opened')).toHaveText('Opened Item 3')
  await expect(page.locator('[data-grid-item]')).toHaveCount(0)
  await pad.press('east')
  await expect(page.locator('[data-grid-item]')).toHaveCount(24)
  await expect(ringed(page)).toHaveAttribute('data-grid-item', '3')
  await expect(ringed(page)).toBeFocused()
})

test('after a reload the remembered cover is ringed again once the pad is there', async ({ page }) => {
  const pad = await open(page, 600)
  await pad.press('down')
  await pad.press('down')
  await pad.press('right')
  const before = await focusedBox(page)
  await page.reload()
  await expect(page.locator('[data-grid-item]')).toHaveCount(24)
  await expect(ringed(page)).toHaveCount(0)
  await pad.connect()
  await expect(ringed(page)).toHaveAttribute('data-grid-item', before.key)
  await inWindow(page, await focusedBox(page))
})

for (const theme of ['light', 'dark'] as const) {
  test(`axe passes with the ring on, ${theme}`, async ({ page }) => {
    const pad = await open(page, 1280, theme)
    await pad.press('right')
    await pad.press('down')
    await expect(ringed(page)).toHaveCount(1)
    const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
    expect(results.violations).toEqual([])
  })
}
