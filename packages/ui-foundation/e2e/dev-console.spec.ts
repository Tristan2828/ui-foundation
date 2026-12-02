import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { expect, test } from '@playwright/test'
import { createServer, type ViteDevServer } from 'vite'

// What an app's console shows in development (#474). The harness is a
// production build, where React prints no warnings, so this spec starts its
// own Vite dev server on e2e/dev-console/ (FoundationProviders around a
// page, as an app's root has it) and fails on React 19's "Encountered a
// script tag", which next-themes' inline script set off on every page.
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
