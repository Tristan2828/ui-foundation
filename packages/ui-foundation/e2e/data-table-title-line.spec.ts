import AxeBuilder from './axe'
import { expect, test } from './test'

// DataTable's `titleLine` and MarkedWords measured in a browser: the line
// sits under the name, cut on its own, and widens nothing; a phone's row
// has it between the title and the facts. The tooltip, the row's name and
// what's drawn are tests/data-table-title-line.test.tsx; contrast at a
// laptop's width in every palette is e2e/fixtures-visual.spec.ts, and a
// phone's rows are measured here.
const story = (id: string, query = 'theme=light') => `http://localhost:6180/story.html?id=app-datatable-title-line--${id}&${query}`
const LINE = '[data-slot="data-table-title-line"]'
const LOOKS = [
  'theme=light',
  'theme=dark',
  'theme=dark&palette=graphite-periwinkle',
  'theme=dark&palette=graphite-amber',
  'theme=dark&palette=graphite-silver',
  'theme=dark&palette=graphite-green',
  'theme=light&palette=palm-lcd',
]

test.describe('on a laptop', () => {
  for (const id of ['search', 'search-fill']) {
    test(`the line is one line under the name, cut on its own (${id})`, async ({ page }) => {
      await page.goto(story(id))
      const row = page.getByRole('row').filter({ hasText: 'Island' })
      const name = (await row.getByRole('link', { name: 'Island' }).boundingBox())!
      const line = row.locator(LINE)
      const box = (await line.boundingBox())!
      expect(box.y).toBeGreaterThanOrEqual(name.y + name.height - 2)
      expect(Math.abs(box.x - name.x)).toBeLessThanOrEqual(1)
      // One caption line high, its end cut, inside its own cell.
      const lineHeight = await line.evaluate((element) => parseFloat(getComputedStyle(element).lineHeight))
      expect(box.height).toBeLessThanOrEqual(lineHeight + 1)
      const cell = (await row.getByRole('cell').first().boundingBox())!
      expect(box.x + box.width).toBeLessThanOrEqual(cell.x + cell.width)
      if (id === 'search') expect(await line.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    })
  }

  test("a cut name's tooltip holds the name alone, and a click on the line opens the record", async ({ page }) => {
    await page.goto(story('search'))
    const row = page.getByRole('row').filter({ hasText: 'What to carry' })
    await row.getByRole('link').hover()
    await expect(page.locator('[data-slot="tooltip-content"]')).toHaveText(
      'What to carry on the long ridge walk when the weather may turn before the afternoon',
    )
    await page.getByRole('row').filter({ hasText: 'Harbor walk' }).locator(LINE).click()
    await expect(page.getByText('Opened note 1')).toBeVisible()
  })

  test('with no search the rows are one line, as tall as a row whose name matched', async ({ page }) => {
    await page.goto(story('search'))
    const matched = (await page.getByRole('row').filter({ hasText: 'Ferry times' }).boundingBox())!
    await page.goto(story('no-search'))
    await expect(page.locator(LINE)).toHaveCount(0)
    await expect(page.locator('mark')).toHaveCount(0)
    const plain = (await page.getByRole('row').filter({ hasText: 'Harbor walk' }).boundingBox())!
    expect(Math.abs(plain.height - matched.height)).toBeLessThanOrEqual(1)
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true })

  test('the line is between the title and the facts, one line, and a row without one has two', async ({ page }) => {
    await page.goto(story('search'))
    const row = page.locator('[data-slot="data-table-phone-row"]').filter({ hasText: 'Island' })
    const title = (await row.getByText('Island', { exact: true }).boundingBox())!
    const line = (await row.locator(LINE).boundingBox())!
    const facts = (await row.getByText('Updated Nov 2').boundingBox())!
    expect(line.y).toBeGreaterThanOrEqual(title.y + title.height - 1)
    expect(facts.y).toBeGreaterThanOrEqual(line.y + line.height - 1)
    expect(line.height).toBeLessThanOrEqual(facts.height + 1)
    expect(await row.locator(LINE).evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
    await expect(page.locator('[data-slot="data-table-phone-row"]').filter({ hasText: 'Ferry times' }).locator(LINE)).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })

  for (const look of LOOKS) {
    test(`the marked rows pass axe (${look})`, async ({ page }) => {
      await page.goto(story('search', look))
      await expect(page.locator('mark').first()).toBeVisible()
      const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect(results.violations).toEqual([])
    })
  }
})
