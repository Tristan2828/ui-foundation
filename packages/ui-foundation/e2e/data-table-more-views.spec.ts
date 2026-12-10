import type { Page } from '@playwright/test'
import { expect, test } from './test'
import AxeBuilder from './axe'

// DataTable's `viewsShown` on the harness's MoreViews list: eight views,
// four of them pills (All, Thriving 3, Needs a Look 2, Resting 1), the rest
// in More Views (Bright Light 4, Low Light 1, Shade Flowers 0, and Herbs 2,
// which is `inMenu`). The ViewCounts list has no `viewsShown`: every view
// is a pill and no button shows.
const HARNESS = 'http://localhost:6180/story.html?id=app-datatable-tools--more-views'
const FEW = 'http://localhost:6180/story.html?id=app-datatable-tools--view-counts'

const pills = (page: Page) => page.getByRole('group', { name: 'Views' }).getByRole('button')
const more = (page: Page) => page.locator('[data-slot=data-table-more-views]')
const items = (page: Page) => page.getByRole('menuitemradio')

for (const width of [1280, 390]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } })

    test('the first pills show, the rest are in More Views with their counts', async ({ page }) => {
      await page.goto(`${HARNESS}&theme=light`)
      await expect(pills(page)).toHaveText(['All', 'Thriving · 3', 'Needs a Look · 2', 'Resting · 1'])
      await expect(more(page)).toHaveText('More Views')
      await expect(more(page)).toHaveAttribute('aria-pressed', 'false')
      await more(page).click()
      // In the views' order; a count of 0 shows none.
      await expect(items(page)).toHaveText([/^Bright Light\s*4$/, /^Low Light\s*1$/, 'Shade Flowers', /^Herbs\s*2$/])
      await expect(items(page).nth(0)).toHaveAccessibleName('Bright Light, 4')
      await expect(items(page).nth(2)).toHaveAccessibleName('Shade Flowers')
      // More Views is the row's last item, on the pills' line.
      const lastPill = await pills(page).last().boundingBox()
      const button = await more(page).boundingBox()
      expect(button!.x).toBeGreaterThan(lastPill!.x)
      expect(Math.abs(button!.y - lastPill!.y)).toBeLessThan(2)
      // A phone's row scrolls on its own line, never the page.
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false)
    })

    test('a view chosen from the menu is on, and the button reads it, pressed', async ({ page }) => {
      await page.goto(`${HARNESS}&theme=light`)
      await more(page).click()
      await page.getByRole('menuitemradio', { name: 'Herbs, 2' }).click()
      // A pick closes the menu, and nothing is left over the page: a pill
      // takes a click straight after.
      await expect(items(page)).toHaveCount(0)
      await pills(page).nth(1).click({ trial: true, timeout: 2000 })
      await expect(more(page)).toHaveText('Herbs · 2')
      await expect(more(page)).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByText('Basil')).toBeVisible()
      await expect(page.getByText('Fiddle leaf fig')).toHaveCount(0)
      // No pill is pressed while a view in the menu is on.
      for (const pill of await pills(page).all()) await expect(pill).toHaveAttribute('aria-pressed', 'false')
      await more(page).click()
      await expect(page.getByRole('menuitemradio', { name: 'Herbs, 2' })).toHaveAttribute('aria-checked', 'true')
      await page.keyboard.press('Escape')
      // A pill pressed takes the view back out of the menu.
      await pills(page).nth(1).click()
      await expect(more(page)).toHaveText('More Views')
      await expect(more(page)).toHaveAttribute('aria-pressed', 'false')
      await expect(pills(page).nth(1)).toHaveAttribute('aria-pressed', 'true')
    })

    test('no button shows when every view is a pill', async ({ page }) => {
      await page.goto(`${FEW}&theme=light`)
      await expect(pills(page)).toHaveCount(4)
      await expect(more(page)).toHaveCount(0)
    })
  })
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of [1280, 390]) {
    test(`More Views, pressed and open, has no axe violations (${theme}, ${width})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(`${HARNESS}&theme=${theme}`)
      const idle = await new AxeBuilder({ page }).include('[data-slot=data-table-views]').analyze()
      expect(idle.violations).toEqual([])
      await more(page).click()
      await page.getByRole('menuitemradio', { name: 'Low Light, 1' }).click()
      await expect(more(page)).toHaveAttribute('aria-pressed', 'true')
      // The pick closed the menu; open it again to measure it pressed. Base
      // UI's focus guards are its own hidden tab stops, as other specs say.
      await more(page).click()
      await expect(items(page)).toHaveCount(4)
      const open = await new AxeBuilder({ page })
        .include('[data-slot=data-table-views]')
        .include('[data-slot=dropdown-menu-content]')
        .exclude('[data-base-ui-focus-guard]')
        .analyze()
      expect(open.violations).toEqual([])
    })
  }
}
