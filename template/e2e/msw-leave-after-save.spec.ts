import type { CDPSession, Page } from '@playwright/test'
import { expect, test } from '@tristan2828/ui-foundation/testing'

// A test that leaves a page right after a save: goto() and reload()
// (withBootWait, whose JSDoc explains why) wait for in-flight /api/ requests
// first, so the save's follow-up refresh lands on the page that sent it.
//
// Forced here (the table's In Stock switch, whose save refetches the
// list): the save's PATCH is held 300 ms, and the next page's
// document is held 1 s over CDP, so the old page is still alive (and has
// said goodbye to the worker) when the refresh goes out. The first test is
// the control: the same leave, made without goto(), leaks the refresh.

test.skip(process.env.VITE_API === 'real', 'Mock mode only: the real build has no MSW.')

// Holds every document request of the page for `ms` before letting it go.
// Over CDP, not page.route(), which would exempt the test from the check.
async function holdDocuments(page: Page, ms: number): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page)
  cdp.on('Fetch.requestPaused', ({ requestId }) => {
    setTimeout(() => void cdp.send('Fetch.continueRequest', { requestId }).catch(() => {}), ms)
  })
  await cdp.send('Fetch.enable', { patterns: [{ resourceType: 'Document', requestStage: 'Request' }] })
  return cdp
}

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
    )
  })
  await holdDocuments(page, 1000)
  await inStock(page).click()
}

// Every /api/ answer that didn't come from the worker, healed or not: in
// the case this covers the page is gone before the worker rejoin could make
// the request again, so any answer from the network is the leak.
function pastMsw(page: Page): string[] {
  const seen: string[] = []
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.pathname.startsWith('/api/') && !response.fromServiceWorker()) seen.push(`${response.status()} ${url.pathname}${url.search}`)
  })
  return seen
}

test.describe('leaving a page right after a save', () => {
  test.describe('control: a leave made without goto()', () => {
    test.use({ mswBypass: 'allow' })

    test("sends the save's refresh past the mocks", async ({ page }) => {
      const leaked = pastMsw(page)
      await startSlowSave(page)
      await page.evaluate(() => window.location.assign('/'))
      await expect(page.getByRole('main').first()).toBeVisible()
      await expect(inStock(page)).toHaveCount(0)
      expect(leaked.some((answer) => answer.startsWith('502 /api/widgets?'))).toBe(true)
    })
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
