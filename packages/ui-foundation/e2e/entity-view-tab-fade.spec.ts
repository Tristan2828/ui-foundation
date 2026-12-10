import type { Page } from '@playwright/test'
import { expect, test } from './test'

// EntityView's tab row when it holds more than its width (#628): on a
// phone a print's five tabs (app/EntityView Many tabs) scroll on their
// own with no scrollbar under them, and the row fades out at each edge
// with more past it, so no tab reads as a cut word. From md up they fit,
// with no fade.
const story = 'http://localhost:6180/story.html?id=app-entityview--many-tabs'

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(story)
  await expect(page.getByRole('heading', { level: 1, name: 'Shelf bracket' })).toBeVisible()
}

const tabList = (page: Page) => page.getByRole('tablist', { name: 'Shelf bracket sections' })
const scrollbarHeight = (page: Page) => tabList(page).evaluate((el) => (el as HTMLElement).offsetHeight - el.clientHeight)
const pageScrollsSideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)

test('390px: the row fades at the end, with no scrollbar, and the page stays put', async ({ page }) => {
  await open(page, 390)
  const list = tabList(page)
  expect(await list.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  await expect(list).toHaveAttribute('data-fade-end', '')
  await expect(list).not.toHaveAttribute('data-fade-start', '')
  expect(await list.evaluate((el) => getComputedStyle(el).maskImage)).toContain('linear-gradient')
  expect(await scrollbarHeight(page)).toBe(0)
  expect(await pageScrollsSideways(page)).toBe(false)
  // The line under the tabs is the row's, full width, not faded with the list.
  const row = (await page.locator('[data-slot="entity-view-tab-row"]').boundingBox())!
  expect(await page.locator('[data-slot="entity-view-tab-row"]').evaluate((el) => getComputedStyle(el).borderBottomWidth)).toBe('1px')
  expect(Math.abs(row.width - (await list.boundingBox())!.width)).toBeLessThan(1)
})

test('390px: scrolled to the end, the start fades instead; the last tab opens', async ({ page }) => {
  await open(page, 390)
  const list = tabList(page)
  await list.evaluate((el) => el.scrollTo({ left: el.scrollWidth }))
  await expect(list).toHaveAttribute('data-fade-start', '')
  await expect(list).not.toHaveAttribute('data-fade-end', '')
  await page.getByRole('tab', { name: 'Details', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'Details', exact: true })).toHaveAttribute('aria-selected', 'true')
  // Scrolled partway, both edges fade.
  await list.evaluate((el) => el.scrollTo({ left: 20 }))
  await expect(list).toHaveAttribute('data-fade-start', '')
  await expect(list).toHaveAttribute('data-fade-end', '')
})

test('1280px: the tabs fit, with no fade', async ({ page }) => {
  await open(page, 1280)
  const list = tabList(page)
  expect(await list.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await expect(list).not.toHaveAttribute('data-fade-start', '')
  await expect(list).not.toHaveAttribute('data-fade-end', '')
  expect(await list.evaluate((el) => getComputedStyle(el).maskImage)).toBe('none')
})
