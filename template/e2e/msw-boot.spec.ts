import type { Page } from '@playwright/test'
import { MOCK_PROBE_PATH } from '@tristan2828/ui-foundation/mocks'
import { expect, expectDataViewsLoaded, test } from '@tristan2828/ui-foundation/testing'

// Mock mode's boot (startMockWorker in the foundation's mocks): a mock
// service worker that the browser stops and starts again after the page
// joined it can forget the page and pass every request to the network, so
// an app's first queries came back from the network instead of the mocks.
// Forced here (makeWorkerForget): the page's first fetch waits until then,
// so it meets a restarted worker that doesn't know the page. The app
// still boots on the mocks, and no /api/ answer comes from anywhere else.

test.skip(process.env.VITE_API === 'real', 'Mock mode only: the real build has no MSW.')

// MSW's worker keeps the pages it mocks for in Cache Storage, to know them
// after a restart: clear that and stop the worker, and it has forgotten.
async function makeWorkerForget(page: Page) {
  const cleared = await page.evaluate(async () => {
    const names = (await caches.keys()).filter((name) => name.startsWith('msw:active-clients:'))
    await Promise.all(names.map((name) => caches.delete(name)))
    return names.length
  })
  expect(cleared, "MSW's stored client list was there to clear").toBeGreaterThan(0)
  await stopWorkers(page)
}

async function stopWorkers(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('ServiceWorker.enable')
  await cdp.send('ServiceWorker.stopAllWorkers')
}

type Held = { __firstFetchHeld?: boolean; __releaseFirstFetch?: () => void }

test('a mock worker that forgot the page before the first request still serves the app', async ({ page }) => {
  await page.addInitScript(() => {
    const real = window.fetch.bind(window)
    let release = () => {}
    const released = new Promise<void>((resolve) => (release = resolve))
    const held = window as unknown as Held
    held.__releaseFirstFetch = () => release()
    window.fetch = async (input, init) => {
      held.__firstFetchHeld = true
      await released
      return real(input, init)
    }
  })
  const pastMsw: string[] = []
  page.on('response', (response) => {
    if (response.url().includes('/api/') && !response.fromServiceWorker()) pastMsw.push(response.url())
  })

  const loaded = page.goto('/')
  await page.waitForFunction(() => (window as unknown as Held).__firstFetchHeld === true)
  await makeWorkerForget(page)
  await page.evaluate(() => (window as unknown as Held).__releaseFirstFetch?.())
  await loaded

  await expect(page.getByRole('main').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Get Started' })).toBeVisible()
  expect(pastMsw).toEqual([])
})

// The same after boot: the worker forgets the page mid-session
// and passes its next requests to the network (the preview's proxy, which
// points at a dead port during e2e). The page notices a request the worker
// never handed to MSW, joins again, and makes it once more, so the screen
// still shows the mocks' data. The test's own fixture (watchMswBypass) then
// passes, since every bypassed request was answered by the worker after.

// What reached the network, and the rejoin's probes, from the moment it's
// called. A worker that has just restarted without knowing the page fetches
// the first request itself, so that answer counts as the worker's: the 502
// of the preview's dead proxy tells it from a mocked one.
function watchWorker(page: Page) {
  const pastMsw: string[] = []
  let probes = 0
  page.on('response', (response) => {
    if (!response.url().includes('/api/')) return
    if (!response.fromServiceWorker() || response.status() === 502) pastMsw.push(`${response.status()} ${response.url()}`)
  })
  page.on('request', (request) => {
    if (request.url().includes(MOCK_PROBE_PATH)) probes += 1
  })
  return { pastMsw, probes: () => probes }
}

async function openWidgets(page: Page) {
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Widgets' }).click()
  await expectDataViewsLoaded(page)
  await expect(page.getByRole('row').nth(1)).toBeVisible()
}

test('a mock worker that forgot the page after boot is rejoined, and the next page still runs on the mocks', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('main').first()).toBeVisible()
  const worker = watchWorker(page)

  await makeWorkerForget(page)
  await openWidgets(page)

  // It really forgot: something reached the network, and the page probed
  // its way back.
  expect(worker.pastMsw.length).toBeGreaterThan(0)
  expect(worker.probes()).toBeGreaterThan(0)
})

test('a mock worker that is only restarted still knows the page', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('main').first()).toBeVisible()
  const worker = watchWorker(page)

  await stopWorkers(page)
  await openWidgets(page)

  expect(worker.pastMsw).toEqual([])
  expect(worker.probes()).toBe(0)
})

test('a page whose worker never restarts never probes after boot', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('main').first()).toBeVisible()
  const worker = watchWorker(page)

  await openWidgets(page)
  await page.reload()
  await openWidgets(page)

  expect(worker.pastMsw).toEqual([])
  // Each reload boots once more, with one probe; none after.
  expect(worker.probes()).toBe(1)
})

// A request to the app's /api that no mock handler matches is a missing
// handler: the mocks answer it 501 with a detail naming it, and log that
// as an error (which fails the foundation's `test`, allowed here), instead
// of passing it to the server, whose index.html read as a lost session.
test.describe('an unhandled /api request', () => {
  test.use({ pageErrors: { allow: [/No mock handler for /] } })

  test('is answered 501 by the mocks, naming its method and path, and logged as an error', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('main').first()).toBeVisible()
    const logged: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') logged.push(message.text())
    })
    const pastMsw: string[] = []
    page.on('response', (response) => {
      if (response.url().includes('/api/') && !response.fromServiceWorker()) pastMsw.push(response.url())
    })

    const answer = await page.evaluate(async () => {
      const response = await fetch('/api/no-such-thing/7', { method: 'DELETE' })
      return { status: response.status, body: await response.json() }
    })

    expect(answer.status).toBe(501)
    expect(answer.body.detail).toContain('No mock handler for DELETE /api/no-such-thing/7')
    expect(logged.some((line) => line.includes('No mock handler for DELETE /api/no-such-thing/7'))).toBe(true)
    expect(pastMsw).toEqual([])
  })
})
