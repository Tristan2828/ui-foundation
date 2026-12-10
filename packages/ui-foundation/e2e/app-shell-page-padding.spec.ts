import type { Page } from '@playwright/test'
import { expect, test } from './test'

// A page's padding at a phone's sides (#617): a page that calls
// usePagePadding('compact') (app/AppShell Compact padding) sits 12px from
// a phone's edges instead of the shell's 24px, without pulling itself
// out; from md up it is 24px like every page. A page that asks nothing
// (Flat) keeps 24px on a phone.
const story = (id: string) => `http://localhost:6180/story.html?id=app-appshell--${id}`

async function sides(page: Page, id: string, width: number, locator: string) {
  await page.setViewportSize({ width, height: 800 })
  await page.goto(story(id))
  const box = (await page.locator(locator).boundingBox())!
  const column = (await page.locator('[data-slot="app-shell-page"]').boundingBox())!
  return { left: box.x - column.x, right: column.x + column.width - (box.x + box.width) }
}

test('390px: a compact page is 12px from each side', async ({ page }) => {
  expect(await sides(page, 'compact-padding', 390, '[data-testid="compact-page"]')).toEqual({ left: 12, right: 12 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false)
  // The bottom bar's room below the page is unchanged.
  const pad = await page.locator('[data-slot="app-shell-page"]').evaluate((el) => getComputedStyle(el).paddingBottom)
  expect(parseFloat(pad)).toBeGreaterThan(80)
})

test('1280px: a compact page is 24px from each side, as every page', async ({ page }) => {
  expect(await sides(page, 'compact-padding', 1280, '[data-testid="compact-page"]')).toEqual({ left: 24, right: 24 })
})

test('390px: a page that asks nothing keeps the shell\'s 24px', async ({ page }) => {
  expect((await sides(page, 'flat', 390, '[data-slot="app-shell-page"] > p')).left).toBe(24)
})
