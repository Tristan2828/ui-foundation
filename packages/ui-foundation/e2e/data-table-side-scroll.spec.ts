import { expect, test } from './test'
import AxeBuilder from './axe'

// Two DataTables on a page with the same columns, each wider than a
// phone so it scrolls sideways in its box (app/DataTableSideScroll).
// Without `aria-label`, each box is a tab stop and a group named from its
// columns: the same name twice, and no landmark, so axe's
// landmark-unique has nothing to flag and scrollable-region-focusable is
// met. With `aria-label`, each is a region named for it.
const TWO_ALIKE = 'http://localhost:6180/story.html?id=app-datatablesidescroll--two-alike'
const LABELLED = 'http://localhost:6180/story.html?id=app-datatablesidescroll--labelled-pair'
const NAME = 'Table, scrolls sideways: Ticker, Company, Sector, …'

const axe = (page: import('@playwright/test').Page) =>
  new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()

test.use({ viewport: { width: 375, height: 812 } })

test.describe('two unlabelled tables alike', () => {
  test('each box is a named group and a tab stop, and neither is a region', async ({ page }) => {
    await page.goto(TWO_ALIKE)
    const groups = page.getByRole('group', { name: NAME, exact: true })
    await expect(groups).toHaveCount(2)
    for (const box of await groups.all()) await expect(box).toHaveAttribute('tabindex', '0')
    await expect(page.getByRole('region')).toHaveCount(0)
  })

  test('Tab reaches the first box, the arrow keys scroll it', async ({ page }) => {
    await page.goto(TWO_ALIKE)
    const first = page.getByRole('group', { name: NAME, exact: true }).first()
    await expect(first).toHaveAttribute('tabindex', '0')
    await page.keyboard.press('Tab')
    await expect(first).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => first.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`have zero axe violations while they scroll (${theme})`, async ({ page }) => {
      await page.goto(`${TWO_ALIKE}&theme=${theme}`)
      if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      await expect(page.locator('[data-slot=table-container][tabindex="0"]')).toHaveCount(2)
      expect((await axe(page)).violations).toEqual([])
    })
  }
})

test.describe('two labelled tables', () => {
  test("each box is a region named for its table's label", async ({ page }) => {
    await page.goto(LABELLED)
    await expect(page.getByRole('region', { name: 'Watching, scrolls sideways', exact: true })).toHaveAttribute('tabindex', '0')
    await expect(page.getByRole('region', { name: 'Left out, scrolls sideways', exact: true })).toHaveAttribute('tabindex', '0')
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`have zero axe violations while they scroll (${theme})`, async ({ page }) => {
      await page.goto(`${LABELLED}&theme=${theme}`)
      if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      await expect(page.locator('[data-slot=table-container][tabindex="0"]')).toHaveCount(2)
      expect((await axe(page)).violations).toEqual([])
    })
  }
})
