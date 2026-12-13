import type { Page } from '@playwright/test'
import { expect, test } from './test'
import AxeBuilder from './axe'

// Widths inside a record (app/RelatedTable): the wide detail panel in an
// area narrower than the screen takes at most half of it, so the table
// keeps its share; and a DateField in the add row on a phone shows its
// whole day, with no sideways scroll on the page.
const IN_CARD = 'http://localhost:6180/story.html?id=app-relatedtable--panel-in-narrow-card'
const IN_CARD_FULL = 'http://localhost:6180/story.html?id=app-relatedtable--panel-in-narrow-card-full'
const ADD_ROW_DATE = 'http://localhost:6180/story.html?id=app-relatedtable--add-row-date'

const axe = (page: Page) =>
  new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()

const pageScrollsSideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

// The gap between the table and the panel (gap-4).
const GAP = 16

for (const [name, url] of [
  ['fitted to its columns', IN_CARD],
  ['width="full"', IN_CARD_FULL],
] as const) {
  test.describe(`the wide panel in a 620px card, ${name}`, () => {
    for (const width of [1280, 1600]) {
      test(`at ${width}px, the panel takes at most half and the table the rest`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(url)
        const panel = page.getByRole('complementary', { name: 'Line' })
        await expect(panel).toBeVisible()
        const grid = page.locator('[data-slot=data-table-with-detail]').first()
        const frame = (await grid.boundingBox())!
        const table = (await grid.locator('> div').first().boundingBox())!
        const aside = (await panel.boundingBox())!
        const half = (frame.width - GAP) / 2
        expect(frame.width).toBeCloseTo(620, 0)
        // The panel: no more than half, and its 18rem, which half of 620 leaves room for.
        expect(aside.width).toBeLessThanOrEqual(half + 1)
        expect(aside.width).toBeGreaterThanOrEqual(288)
        // The table keeps at least its share, and the two stay inside the card.
        expect(table.width).toBeGreaterThanOrEqual(half - 1)
        expect(aside.x + aside.width).toBeLessThanOrEqual(frame.x + frame.width + 1)
        expect(await pageScrollsSideways(page)).toBeLessThanOrEqual(0)
      })
    }

    for (const theme of ['light', 'dark'] as const) {
      test(`is accessible open (${theme})`, async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 })
        await page.goto(`${url}&theme=${theme}`)
        if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
        await expect(page.getByRole('complementary', { name: 'Line' })).toBeVisible()
        expect((await axe(page)).violations).toEqual([])
      })
    }
  })
}

test.describe('a DateField in the add row on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  const day = (page: Page) => page.getByRole('textbox', { name: 'New balance: day' })
  const fits = (page: Page) => day(page).evaluate((input) => input.scrollWidth - input.clientWidth)

  test('shows its whole day, and the page does not scroll sideways', async ({ page }) => {
    await page.goto(ADD_ROW_DATE)
    await expect(day(page)).toHaveValue('Dec 12, 2026')
    expect(await fits(page)).toBeLessThanOrEqual(0)
    expect(await pageScrollsSideways(page)).toBeLessThanOrEqual(0)
    // The amount keeps its own width (w-24).
    expect((await page.getByRole('textbox', { name: 'New balance: amount' }).boundingBox())!.width).toBeCloseTo(96, 0)
  })

  test('a wider day typed in still shows whole', async ({ page }) => {
    await page.goto(ADD_ROW_DATE)
    for (const typed of ['Sep 28, 2026', 'May 30, 2026']) {
      await day(page).fill(typed)
      await day(page).press('Enter')
      await expect(day(page)).toHaveValue(typed)
      expect(await fits(page)).toBeLessThanOrEqual(0)
      expect(await pageScrollsSideways(page)).toBeLessThanOrEqual(0)
    }
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`is accessible (${theme})`, async ({ page }) => {
      await page.goto(`${ADD_ROW_DATE}&theme=${theme}`)
      if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      await expect(day(page)).toHaveValue('Dec 12, 2026')
      expect((await axe(page)).violations).toEqual([])
    })
  }
})
