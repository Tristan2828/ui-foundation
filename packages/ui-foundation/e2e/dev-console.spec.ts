import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import react from '@vitejs/plugin-react'
import { expect, test } from './test'
import { createServer, type ViteDevServer } from 'vite'

// What an app's console shows in development. The harness is a
// production build, where React prints no warnings, so this spec starts its
// own Vite dev server on e2e/dev-console/ (FoundationProviders around a
// page, as an app's root has it) and fails on React 19's "Encountered a
// script tag", which next-themes' inline script set off on every page.
// Its tv.html draws TV/App Evening in StrictMode, where effects run twice,
// and its tv-toasts.html couch screens and a desk one, for their toasts.
const dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(dirname, 'dev-console')

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address()
      probe.close(() => (address && typeof address === 'object' ? resolve(address.port) : reject(new Error('no port'))))
    })
  })
}

let server: ViteDevServer
let url: string

test.beforeAll(async () => {
  const port = await freePort()
  server = await createServer({
    configFile: false,
    root,
    logLevel: 'error',
    cacheDir: path.resolve(dirname, '../node_modules/.vite-dev-console'),
    plugins: [react()],
    resolve: { alias: { '@': path.resolve(dirname, '../src') } },
    server: { port, strictPort: true, host: '127.0.0.1' },
  })
  await server.listen()
  url = `http://127.0.0.1:${port}/`
})

test.afterAll(async () => {
  await server?.close()
})

test("FoundationProviders sets off no script-tag warning in React's development build", async ({ page }) => {
  test.setTimeout(90_000)
  const messages: string[] = []
  page.on('console', (message) => messages.push(message.text()))
  await page.goto(url)
  await expect(page.getByRole('heading', { name: 'Rendered' })).toBeVisible({ timeout: 60_000 })
  // React's development build is the one running: it logs its DevTools hint.
  await expect.poll(() => messages.some((text) => text.includes('React DevTools'))).toBe(true)
  // The theme provider ran (the class it sets on <html>).
  await expect(page.locator('html')).toHaveClass(/\b(light|dark)\b/)
  expect(messages.filter((text) => text.includes('Encountered a script tag'))).toEqual([])
})

test('in StrictMode, Back from a search result lands on it, not on the text box', async ({ page }) => {
  test.setTimeout(90_000)
  // TV/App Evening, unstyled: clicked and gone back, not steered with arrows.
  await page.goto(`${url}tv.html#/search`)
  await expect(page.getByRole('heading', { name: 'Search' })).toBeVisible({ timeout: 60_000 })
  await page.mouse.click(1, 1)
  const box = page.getByRole('textbox', { name: 'Search' })
  await box.click()
  await page.keyboard.type('bridge')
  const result = page.locator('[data-focus-item="found-town"]')
  await result.click()
  await expect(page.getByRole('slider', { name: 'Position' })).toHaveCount(1)
  await page.goBack()
  await expect(box).toBeVisible()
  await expect(page.locator('[data-focused]')).toHaveAttribute('data-focus-item', 'found-town')
})

test.describe("TvToaster's toasts, in StrictMode", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(90_000)
    await page.goto(`${url}tv-toasts.html`)
    await expect(page.getByRole('heading', { name: 'Evening' })).toBeVisible({ timeout: 60_000 })
  })
  // Not with the mouse: on this unstyled page a toast can lie over a button.
  const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).dispatchEvent('click')
  const toasts = (page: Page) => page.locator('[data-sonner-toast]')

  test('a toast up before it mounts stays, through the second mount', async ({ page }) => {
    await expect(toasts(page)).toHaveText(['Up before the screen'])
    // Its dismissal, had one been sent, would have been drawn by now.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    await expect(page.locator('[data-sonner-toast][data-removed=false]')).toHaveCount(1)
  })

  test("they go when it does: the desk's Toaster draws the desk's toast alone", async ({ page }) => {
    await press(page, 'Say as the Desk')
    await press(page, 'Say')
    await expect(toasts(page).filter({ hasText: 'Said on the couch' })).toBeVisible()
    await press(page, 'Open Desk')
    await expect(page.getByRole('heading', { name: 'Desk' })).toBeVisible()
    await expect(toasts(page)).toHaveText(['Said by the desk'])
    await expect(page.locator('[data-sonner-toast][data-removed=false]')).toHaveCount(1)
  })

  test('one said by the press that opens the desk goes too', async ({ page }) => {
    await press(page, 'Say as the Desk')
    await press(page, 'Say and Leave')
    await expect(page.getByRole('heading', { name: 'Desk' })).toBeVisible()
    await expect(toasts(page)).toHaveText(['Said by the desk'])
  })

  test('the next couch screen keeps them up', async ({ page }) => {
    await press(page, 'Say')
    await press(page, 'Open Library')
    await expect(page.getByRole('heading', { name: 'Library' })).toBeVisible()
    await expect(toasts(page).filter({ hasText: 'Said on the couch' })).toBeVisible()
  })
})
