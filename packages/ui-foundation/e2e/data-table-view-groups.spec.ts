import type { Page } from '@playwright/test'
import { expect, test } from './test'
import AxeBuilder from './axe'

// DataTable's view `group`, `viewsMenuFooter` and `viewsEnd` on the
// harness's ViewGroups list: MoreViews' eight views (four pills) plus a
// person's own two, Sunny Herbs 2 and Big Pots 2, both `inMenu` in the
// group "Your Views". It opens on Medium light, which no view matches.
// Manage Views… is the menu's footer item, and a
// Save View button follows the row while no view is on. The status line
// above the table says which of the two was picked.
const HARNESS = 'http://localhost:6180/story.html?id=app-datatable-tools--view-groups'

const pills = (page: Page) => page.getByRole('group', { name: 'Views' }).getByRole('button')
const more = (page: Page) => page.locator('[data-slot=data-table-more-views]')
const items = (page: Page) => page.getByRole('menuitemradio')
const save = (page: Page) => page.getByRole('button', { name: 'Save View' })

for (const width of [1280, 390]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } })

    test('a group sits first under its heading, then the other views, then the footer', async ({ page }) => {
      await page.goto(`${HARNESS}&theme=light`)
      await expect(pills(page)).toHaveText(['All', 'Thriving · 3', 'Needs a Look · 2', 'Resting · 1'])
      await more(page).click()
      await expect(items(page)).toHaveText([/^Sunny Herbs\s*2$/, /^Big Pots\s*2$/, /^Bright Light\s*4$/, /^Low Light\s*1$/, 'Shade Flowers', /^Herbs\s*2$/])
      // The heading names its section's radio group; the rest has no name.
      const yours = page.getByRole('group', { name: 'Your Views' })
      await expect(yours.getByRole('menuitemradio')).toHaveText([/^Sunny Herbs/, /^Big Pots/])
      await expect(page.locator('[data-slot=more-views-heading]')).toHaveText(['Your Views'])
      // The footer's item is last, after a line, and a pick closes the menu.
      const manage = page.getByRole('menuitem', { name: 'Manage Views…' })
      await expect(manage).toBeVisible()
      const lastView = await items(page).last().boundingBox()
      expect((await manage.boundingBox())!.y).toBeGreaterThan(lastView!.y)
      await manage.click()
      await expect(items(page)).toHaveCount(0)
      await expect(page.getByRole('status')).toHaveText('Managing views')
    })

    test('a view from the group is on: the button reads it, pressed, and only its item is checked', async ({ page }) => {
      await page.goto(`${HARNESS}&theme=light`)
      await more(page).click()
      await page.getByRole('menuitemradio', { name: 'Sunny Herbs, 2' }).click()
      await expect(items(page)).toHaveCount(0)
      await expect(more(page)).toHaveText('Sunny Herbs · 2')
      await expect(more(page)).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByText('Basil')).toBeVisible()
      await expect(page.getByText('Fiddle leaf fig')).toHaveCount(0)
      await more(page).click()
      await expect(page.getByRole('menuitemradio', { checked: true })).toHaveAccessibleName('Sunny Herbs, 2')
      await expect(items(page).and(page.locator('[aria-checked=true]'))).toHaveCount(1)
      // A view from the other section moves the check across sections.
      await page.getByRole('menuitemradio', { name: 'Herbs, 2', exact: true }).click()
      await expect(more(page)).toHaveText('Herbs · 2')
      await more(page).click()
      await expect(page.getByRole('menuitemradio', { checked: true })).toHaveAccessibleName('Herbs, 2')
      await expect(items(page).and(page.locator('[aria-checked=true]'))).toHaveCount(1)
    })

    test('the end node follows More Views on its line, and in the scrolling row on a phone', async ({ page }) => {
      await page.goto(`${HARNESS}&theme=light`)
      await expect(save(page)).toBeVisible()
      const button = await more(page).boundingBox()
      const end = await save(page).boundingBox()
      expect(end!.x).toBeGreaterThan(button!.x + button!.width - 1)
      expect(Math.abs(end!.y + end!.height / 2 - (button!.y + button!.height / 2))).toBeLessThan(2)
      // It is inside the views' row, so a phone scrolls it with the pills,
      // never the page.
      await expect(page.locator('[data-slot=data-table-views] [data-slot=data-table-views-end]')).toHaveCount(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false)
      await save(page).click()
      await expect(page.getByRole('status')).toHaveText('Saving a view')
      // The app's own rule: it's gone while a view is on.
      await pills(page).nth(1).click()
      await expect(save(page)).toHaveCount(0)
      await expect(page.locator('[data-slot=data-table-views-end]')).toHaveCount(0)
    })
  })
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of [1280, 390]) {
    test(`Your Views, the footer and Save View have no axe violations (${theme}, ${width})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(`${HARNESS}&theme=${theme}`)
      await expect(save(page)).toBeVisible()
      const idle = await new AxeBuilder({ page }).include('[data-slot=data-table-views]').analyze()
      expect(idle.violations).toEqual([])
      await more(page).click()
      await page.getByRole('menuitemradio', { name: 'Big Pots, 2' }).click()
      await expect(more(page)).toHaveAttribute('aria-pressed', 'true')
      // The pick closed the menu; open it again to measure it pressed. Base
      // UI's focus guards are its own hidden tab stops, as other specs say.
      await more(page).click()
      await expect(items(page)).toHaveCount(6)
      const open = await new AxeBuilder({ page })
        .include('[data-slot=data-table-views]')
        .include('[data-slot=dropdown-menu-content]')
        .exclude('[data-base-ui-focus-guard]')
        .analyze()
      expect(open.violations).toEqual([])
    })
  }
}
