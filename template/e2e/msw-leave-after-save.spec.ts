import type { Page } from '@playwright/test'
import { expect, test } from '@tristan2828/ui-foundation/testing'

// A test that leaves a page right after a save: goto() and reload()
// (withBootWait, whose JSDoc explains why) wait for in-flight /api/ requests
// first, so the save's follow-up refresh lands on the page that sent it.
//
// Forced here (the table's In Stock switch, whose save refetches the
// list): the save's PATCH is held 300 ms, and the next page's document 1 s,
// so the old page is leaving but still alive when the refresh goes out.
// MSW's worker mocks for a page until the page is really gone, so the same
// leave made without goto() stays on the mocks too.

test.skip(process.env.VITE_API === 'real', 'Mock mode only: the real build has no MSW.')

// The table's In Stock switch: its save, then the lists' refetch.
const inStock = (page: Page) => page.getByRole('switch', { name: 'In Stock: Wireless Mouse' })

async function startSlowSave(page: Page) {
  await page.goto('/widgets')
  await expect(inStock(page)).toBeVisible()
  await page.waitForFunction(() => window.__msw !== undefined)
  await page.evaluate(() => {
    const { worker, http, delay } = window.__msw
    worker.use(
      http.patch('*/api/widgets/1', async () => {
        await delay(300)
      }),
      // The next page's document: the worker asks the page being left.
      http.get(`${window.location.origin}/`, async () => {
        await delay(1000)
      }),
    )
  })
  await inStock(page).click()
}

// Every /api/ answer that didn't come from the worker, healed or not: the
// page may be gone before the worker rejoin could make the request again,
// so any answer from the network is a leak.
function pastMsw(page: Page): string[] {
  const seen: string[] = []
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.pathname.startsWith('/api/') && !response.fromServiceWorker()) seen.push(`${response.status()} ${url.pathname}${url.search}`)
  })
  return seen
}

test.describe('leaving a page right after a save', () => {
  test("a leave made without goto() keeps the save's refresh on the mocks", async ({ page }) => {
    const leaked = pastMsw(page)
    const refreshed: string[] = []
    await startSlowSave(page)
    page.on('response', (response) => {
      const url = new URL(response.url())
      if (url.pathname === '/api/widgets' && page.url().endsWith('/widgets')) refreshed.push(`${response.status()}`)
    })
    await page.evaluate(() => window.location.assign('/'))
    await expect(page.getByRole('main').first()).toBeVisible()
    await expect(inStock(page)).toHaveCount(0)
    // The refresh did go out while the page was leaving.
    expect(refreshed).toContain('200')
    expect(leaked).toEqual([])
  })

  test("goto() waits for the save's refresh, which stays on the mocks", async ({ page }) => {
    const leaked = pastMsw(page)
    await startSlowSave(page)
    await page.goto('/')
    await expect(page.getByRole('main').first()).toBeVisible()
    await expect(inStock(page)).toHaveCount(0)
    expect(leaked).toEqual([])
  })
})
