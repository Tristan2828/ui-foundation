import type { Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'

// A `meta.fill` column with columns folded under it on a phone
// (src/components/app/data-table-phone-fill.fixtures.tsx): it gives way to
// the button beside it, which stays whole on screen at every density, its
// name cut and its folded lines wrapping; with nothing folded it keeps its
// 12rem, as on a laptop. Axe at a laptop's width is fixtures-visual's.
const story = (id: string, density = 'default', theme = 'light') =>
  `http://localhost:6180/story.html?id=app-datatablephonefill--${id}&theme=${theme}&density=${density}`

const DENSITIES = ['default', 'large', 'extra-large']
const scroller = (page: Page) => page.locator('[data-slot=table-container]').first()
const spill = (page: Page) => scroller(page).evaluate((element) => element.scrollWidth - element.clientWidth)
const rem = (page: Page) => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))

test.describe('on a phone', () => {
  test.use({ viewport: { width: 393, height: 852 } })

  for (const density of DENSITIES) {
    test(`the button is whole on screen, the name cut beside it (${density})`, async ({ page }) => {
      await page.goto(story('folded', density))
      const rows = page.locator('tbody tr')
      await expect(rows).toHaveCount(2)
      expect(await spill(page)).toBeLessThanOrEqual(0)
      const area = (await scroller(page).boundingBox())!
      for (const row of await rows.all()) {
        const button = (await row.getByRole('button').boundingBox())!
        expect(button.x + button.width).toBeLessThanOrEqual(area.x + area.width)
        const name = (await row.locator('[data-slot="data-table-title"]').boundingBox())!
        expect(name.width).toBeGreaterThan(4 * 16)
        expect(name.x + name.width).toBeLessThanOrEqual(button.x)
        // The folded lines wrap inside the column rather than run under the button.
        for (const line of await row.locator('[data-slot="data-table-folded"]').all()) {
          expect(await line.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0)
        }
      }
      const long = rows.nth(1).locator('[data-slot="data-table-title"]')
      expect(await long.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
    })
  }

  test('with nothing folded under it, the column keeps its 12rem and the table scrolls sideways', async ({ page }) => {
    await page.goto(story('not-folded'))
    const cell = (await page.locator('tbody tr').first().locator('td').first().boundingBox())!
    expect(cell.width).toBeGreaterThanOrEqual(12 * (await rem(page)) - 1)
    expect(await spill(page)).toBeGreaterThan(0)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`is accessible (${theme})`, async ({ page }) => {
      await page.goto(story('folded', 'extra-large', theme))
      await expect(page.locator('tbody tr')).toHaveCount(2)
      const results = await new AxeBuilder({ page }).analyze()
      expect(results.violations).toEqual([])
    })
  }
})

test('on a laptop, folded or not, the column takes the spare width and nothing scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  for (const id of ['folded', 'not-folded']) {
    await page.goto(story(id))
    await expect(page.getByRole('columnheader')).toHaveCount(4)
    expect(await spill(page)).toBeLessThanOrEqual(0)
  }
})
