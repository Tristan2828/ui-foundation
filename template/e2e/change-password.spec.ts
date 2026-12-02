import { expect, forceMswOverride, test } from '@tristan2828/ui-foundation/testing'

// Change Password on the mocks (the package's authHandlers, which answer
// POST /auth/password as the backend does): success, the two new
// passwords compared before any request, the server's field errors on
// their fields, the pending state, and a refusal that isn't a field's.
// The mock password is MOCK_PASSWORD until changed.
const CURRENT = 'dev-password-123'
const NEW = 'a-brand-new-password'

async function fill(page: import('@playwright/test').Page, current: string, next: string, confirm = next) {
  await page.getByLabel('Current Password', { exact: true }).fill(current)
  await page.getByLabel('New Password', { exact: true }).fill(next)
  await page.getByLabel('Confirm New Password', { exact: true }).fill(confirm)
  await page.getByRole('button', { name: 'Change Password' }).click()
}

test.describe('change password', () => {
  test('the sidebar entry opens the form', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Change Password' }).click()
    await expect(page).toHaveURL('/account/password')
    await expect(page.getByLabel('Current Password', { exact: true })).toBeVisible()
  })

  test('success: a toast, the fields cleared, still signed in, and the new password signs in', async ({ page }) => {
    await page.goto('/account/password')
    await fill(page, CURRENT, NEW)
    await expect(page.getByText('Changed your password')).toBeVisible()
    await expect(page.getByLabel('Current Password', { exact: true })).toHaveValue('')
    await expect(page).toHaveURL('/account/password')

    // From the page, so the mocks answer (page.request would go past MSW).
    const signIn = (password: string) =>
      page.evaluate(
        (password) =>
          fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ email: 'dev@example.com', password }),
          }).then((response) => response.status),
        password,
      )
    expect(await signIn(CURRENT)).toBe(401)
    expect(await signIn(NEW)).toBe(200)
  })

  test('validation: a mismatched confirmation is stopped before any request', async ({ page }) => {
    let sent = false
    page.on('request', (request) => {
      if (request.url().endsWith('/api/auth/password')) sent = true
    })
    await page.goto('/account/password')
    await fill(page, CURRENT, NEW, 'a-different-password')
    await expect(page.getByText('Passwords do not match')).toBeVisible()
    expect(sent).toBe(false)
  })

  test('validation: a wrong current password shows on its field, and stays signed in', async ({ page }) => {
    await page.goto('/account/password')
    await fill(page, 'not-the-password', NEW)
    await expect(page.getByText("That isn't your current password.")).toBeVisible()
    await expect(page.getByLabel('Current Password', { exact: true })).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByLabel('Current Password', { exact: true })).toBeFocused()
    await expect(page).toHaveURL('/account/password')
  })

  test('pending: the button is held while the request is out', async ({ page }) => {
    const held = await forceMswOverride(page, { method: 'post', path: '*/api/auth/password', status: 204 }, { hold: true })
    await page.goto('/account/password')
    await fill(page, CURRENT, NEW)
    await expect(page.getByRole('button', { name: 'Change Password' })).toBeDisabled()
    await held.release()
    await expect(page.getByText('Changed your password')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Change Password' })).toBeEnabled()
  })

  test('error: too many attempts shows under the form, not on a field', async ({ page }) => {
    await forceMswOverride(page, {
      method: 'post',
      path: '*/api/auth/password',
      status: 429,
      body: { detail: 'Too many sign-in attempts. Try again in 5 minutes.' },
      headers: { 'Retry-After': '300' },
    })
    await page.goto('/account/password')
    await fill(page, CURRENT, NEW)
    await expect(page.getByText('Too many attempts')).toBeVisible()
    await expect(page).toHaveURL('/account/password')
  })
})
