import type { Page } from '@playwright/test'
import { expect, test } from './test'

// The facts rail and the Details tab near the line where the rail fits,
// with real scrollbars (headless Chromium hides them by default). When
// one layout is taller than the window and the other isn't, a scrollbar
// comes with one and goes with the other, moving the view's room by its
// own width across the line. The choice between them must hold: once
// made, the scrollbar it brings or takes away can't undo it.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

const HARNESS = 'http://localhost:6180/story.html?id=app-entityview--facts-rail'
const rail = (page: Page) => page.locator('[data-slot="entity-view-facts-rail"]')
const scrollbar = (page: Page) => page.evaluate(() => window.innerWidth - document.documentElement.clientWidth)

// Both ways round, on the Facts rail story. With Details open, Details
// (every fact down the full width) runs past an 800px window and the rail
// page (eight facts beside the closing condition) doesn't. On Purpose, a
// short tab, Details is a line long and the rail page runs past 600px.
const CASES = [
  { name: 'Details the taller', search: '&tab=details', height: 800, tallerWhenWide: false },
  { name: 'the rail page the taller', search: '', height: 600, tallerWhenWide: true },
]

// How many times the rail comes or goes in a second, looked at on every
// frame.
async function swapsInASecond(page: Page) {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const has = () => document.querySelector('[data-slot="entity-view-facts-rail"]') !== null
        let last = has()
        let swaps = 0
        const start = performance.now()
        const tick = () => {
          const now = has()
          if (now !== last) swaps += 1
          last = now
          if (performance.now() - start < 1000) requestAnimationFrame(tick)
          else resolve(swaps)
        }
        requestAnimationFrame(tick)
      }),
  )
}

// The window width that puts the view's room right on the line (960px at
// Regular) with no scrollbar: what's beside the room, measured on a
// narrow page.
async function onTheLine(page: Page, search: string, height: number) {
  await page.setViewportSize({ width: 700, height })
  await page.goto(HARNESS + search)
  await expect(page.getByRole('tablist')).toBeVisible()
  await expect(rail(page)).toHaveCount(0)
  const bar = await scrollbar(page)
  const room = await page.locator('[data-state="success"][data-layout]').first().evaluate((el) => el.parentElement!.offsetWidth)
  return 700 - bar - room + 960
}

for (const { name, search, height, tallerWhenWide } of CASES) {
  test(`${name}: only that layout runs past the window, under a real scrollbar`, async ({ page }) => {
    const line = await onTheLine(page, search, height)
    await page.setViewportSize({ width: line - 40, height })
    await expect(rail(page)).toHaveCount(0)
    expect(await scrollbar(page) > 0).toBe(!tallerWhenWide)
    await page.setViewportSize({ width: line + 60, height })
    await expect(rail(page)).toBeVisible()
    expect(await scrollbar(page) > 0).toBe(tallerWhenWide)
  })

  // Widths across the line, a step at a time: from under it, through the
  // scrollbar's width over it (where a scrollbar can take the room back
  // under), to past that.
  for (let offset = -6; offset <= 27; offset += 3) {
    test(`${name}: the layout holds for a second near the line (${offset >= 0 ? '+' : ''}${offset}px)`, async ({ page }) => {
      const line = await onTheLine(page, search, height)
      await page.setViewportSize({ width: line + offset, height })
      // eslint-disable-next-line no-restricted-properties -- the one layout a resize brings settles first; the count after is of swaps back and forth
      await page.waitForTimeout(200)
      expect(await swapsInASecond(page)).toBe(0)
    })
  }
}
