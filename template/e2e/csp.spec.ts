import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from '@tristan2828/ui-foundation/testing'

// The backend's Content-Security-Policy (foundation_backend.security_headers)
// on the built app: each screen is loaded with the policy the backend
// sends, and any violation fails the test. Vite's preview doesn't send it, so
// the page's document response gets it here. backend/tests/test_security_headers.py
// pins the file to what the backend really sends; an app that widens its
// policy updates the file.
//
// One document per test: once MSW's service worker controls the page,
// further navigations go through it, and Playwright's routing no longer
// sees them. Screens past the first are reached by clicking, inside the
// same document and so under the same policy.
const POLICY = readFileSync(new URL('./content-security-policy.txt', import.meta.url), 'utf8').trim()

test.beforeEach(async ({ page }) => {
  if (process.env.VITE_API === 'real') {
    await page.request.post('/api/auth/login', {
      data: { email: 'dev@example.com', password: 'dev-password-123' },
    })
  }
})

async function underPolicy(page: Page): Promise<string[]> {
  const violations: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations.push(message.text())
  })
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error(`Content Security Policy: ${event.violatedDirective} blocked ${event.blockedURI || 'inline'} at ${event.sourceFile}:${event.lineNumber}:${event.columnNumber}`)
    })
  })
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback()
    const response = await route.fetch()
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': POLICY } })
  })
  return violations
}

test('the widgets table, a widget and the new-widget form', async ({ page }) => {
  const violations = await underPolicy(page)
  const response = await page.goto('/widgets')
  expect(response?.headers()['content-security-policy']).toBe(POLICY)
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('table').getByRole('link').first().click()
  await expect(page).toHaveURL(/\/widgets\/\d+$/)
  // The description is the rich-text editor at rest, on the view and the form.
  await expect(page.getByRole('textbox', { name: 'Description' })).toBeVisible()
  await page.goto('/widgets/new')
  await expect(page.getByRole('textbox', { name: 'Description' })).toBeVisible()
  expect(violations).toEqual([])
})

test('a new widget, with the rich-text editor', async ({ page }) => {
  const violations = await underPolicy(page)
  await page.goto('/widgets/new')
  const description = page.getByRole('textbox', { name: 'Description' })
  await expect(description).toBeVisible()
  await description.click()
  await page.keyboard.type('Some **bold** text')
  expect(violations).toEqual([])
})

test('the home screen', async ({ page }) => {
  const violations = await underPolicy(page)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Get Started' })).toBeVisible()
  expect(violations).toEqual([])
})

test('the sign-in screen', async ({ page }) => {
  const violations = await underPolicy(page)
  await page.goto('/login')
  await expect(page.getByRole('button', { name: /sign in|log in/i })).toBeVisible()
  expect(violations).toEqual([])
})
