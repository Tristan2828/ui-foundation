import { expect, test } from '@tristan2828/ui-foundation/testing'

// `title`: the browser tab's, "<nav entry> · <app>", the app alone at home.
const NAV_ENTRIES = [
  { path: '/', label: 'Home', title: 'UI Foundation', content: { role: 'button', name: 'Get Started' } },
  { path: '/widgets', label: 'Widgets', title: 'Widgets · UI Foundation', content: { role: 'heading', name: 'Widgets' } },
  {
    path: '/account/password',
    label: 'Change Password',
    title: 'Change Password · UI Foundation',
    content: { role: 'heading', name: 'Change Password' },
  },
] as const

// This spec is MSW-independent by design —
// scripts/check-backend-postgres.sh also runs it against the real backend
// (VITE_API=real), which has no MSW to default-authenticate it. `page.request`
// shares the page's own cookie jar, so logging in here is enough to
// authenticate the rest of the test's navigation. No-op under the default
// MSW-backed `npm run verify` run, which is already authenticated.
test.beforeEach(async ({ page }) => {
  if (process.env.VITE_API === 'real') {
    await page.request.post('/api/auth/login', {
      data: { email: 'dev@example.com', password: 'dev-password-123' },
    })
  }
})

test.describe('app shell navigation', () => {
  for (const { path, label, title, content } of NAV_ENTRIES) {
    test(`visits ${label} without the error boundary rendering`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole(content.role, { name: content.name })).toBeVisible()
      await expect(page.getByText('This page hit an error')).toHaveCount(0)
      await expect(page).toHaveTitle(title)
    })
  }

  // An address no route matches: the app's own page, inside the shell,
  // never React Router's stock error.
  test('an unknown address shows Page not found inside the shell, with a way home', async ({ page }) => {
    await page.goto('/no-such-page')
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
    await expect(page.getByText('Unexpected Application Error')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Widgets' })).toBeVisible()
    await page.getByRole('button', { name: 'Go to Home' }).click()
    await expect(page.getByRole('button', { name: 'Get Started' })).toBeVisible()
  })

  test('every sidebar nav entry is clickable and navigates', async ({ page }) => {
    await page.goto('/')
    for (const { label, title, content } of NAV_ENTRIES) {
      await page.getByRole('link', { name: label }).click()
      await expect(page.getByRole(content.role, { name: content.name })).toBeVisible()
      await expect(page.getByText('This page hit an error')).toHaveCount(0)
      await expect(page).toHaveTitle(title)
    }
  })
})
