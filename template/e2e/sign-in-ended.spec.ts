import type { Page } from '@playwright/test'
import { endSignIn, expect, forceLoggedOut, test } from '@tristan2828/ui-foundation/testing'

// The sign-in ends while a page is open (an expiry, a password changed on
// another device): AppShell asks for the password over the page, and what
// was typed is there and saves once the same person is back. Run on a
// phone too. The box itself is the package's e2e/sign-in-ended.spec.ts.
const PASSWORD = 'dev-password-123'

const box = (page: Page) => page.getByRole('dialog', { name: 'Your Sign-In Ended' })
const password = (page: Page) => box(page).getByLabel('Password', { exact: true })
// By its place, not its name: the box hides the page from the role tree.
const notes = (page: Page) => page.locator('.ProseMirror').first()

/** Every widget save sent: the text it carried and how it was answered. */
function saves(page: Page) {
  const sent: { description: string; status: number }[] = []
  page.on('response', (response) => {
    const request = response.request()
    if (request.method() !== 'PATCH') return
    sent.push({ description: (request.postDataJSON() as { description: string }).description, status: response.status() })
  })
  return sent
}

async function typeAsItEnds(page: Page) {
  await page.goto('/widgets/1')
  await expect(page.getByRole('textbox', { name: 'Description' })).toBeVisible()
  await notes(page).locator('p').last().click()
  await expect(notes(page)).toBeFocused()
  // eslint-disable-next-line no-restricted-properties -- ProseMirror's focus check is a timer, with nothing on screen to wait on
  await page.waitForTimeout(100)
  await page.keyboard.press('ControlOrMeta+End')
  await endSignIn(page)
  await page.keyboard.type(' Two pages.')
  await expect(box(page)).toBeVisible()
}

async function signIn(page: Page) {
  await expect(password(page)).toBeFocused()
  await page.keyboard.type(PASSWORD)
  await page.keyboard.press('Enter')
}

test('what was typed stays on the page, saves once signed in, and the caret goes back', async ({ page }) => {
  const sent = saves(page)
  await typeAsItEnds(page)
  await expect(notes(page)).toContainText('Two pages.')
  await expect(notes(page)).toBeVisible()
  await expect(page).toHaveURL('/widgets/1')
  expect(sent.map((save) => save.status)).toEqual([401])

  await signIn(page)
  await expect(box(page)).toHaveCount(0)
  await expect.poll(() => sent.map((save) => save.status)).toEqual([401, 200])
  expect(sent[1]!.description).toMatch(/Two pages\.$/)
  await expect(page.getByRole('region', { name: 'Description' }).getByRole('status', { name: 'Save Status' })).toHaveText('Saved')

  await expect(notes(page)).toBeFocused()
  await page.keyboard.type(' Quick start.')
  await expect.poll(() => sent.at(-1)!.description).toMatch(/Two pages\. Quick start\.$/)
  expect(sent.map((save) => save.status)).toEqual([401, 200, 200])
})

test('someone else signed in meanwhile: what waited is never sent, and the page starts over as theirs', async ({ page, isMobile }) => {
  const sent = saves(page)
  await typeAsItEnds(page)
  await page.evaluate(async () => {
    // As another tab does: a new account, signed in.
    await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Robin Other', email: 'robin@example.com', password: 'robin-password-123' }),
    })
    // Back from that tab.
    window.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(box(page)).toHaveCount(0)
  await expect(page).toHaveURL('/widgets/1')
  await expect(notes(page)).toBeVisible()
  await expect(notes(page)).not.toContainText('Two pages.')
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  expect(sent.map((save) => save.status)).toEqual([401])
  // On a phone the name is in the sidebar's sheet.
  if (isMobile) await page.getByRole('button', { name: 'Toggle Sidebar' }).first().click()
  await expect(page.getByText('Robin Other')).toBeVisible()
})

test('Sign Out asks first, then leaves nothing of theirs for whoever signs in next', async ({ page }) => {
  const sent = saves(page)
  await typeAsItEnds(page)
  await box(page).getByRole('button', { name: 'Sign Out' }).click()
  const ask = page.getByRole('dialog', { name: 'Sign out without saving?' })
  await ask.getByRole('button', { name: 'Sign Out' }).click()
  await expect(page).toHaveURL('/login')
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)

  await page.getByLabel('Email').fill('dev@example.com')
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign In' }).click()
  // The app's first page, not the one signed out from.
  await expect(page).not.toHaveURL(/login|widgets\/1/)
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  expect(sent.map((save) => save.status)).toEqual([401])
})

test('closing the page with the box up asks first', async ({ page }) => {
  await typeAsItEnds(page)
  const asked = page.waitForEvent('dialog')
  void page.close({ runBeforeUnload: true })
  const dialog = await asked
  expect(dialog.type()).toBe('beforeunload')
  await dialog.dismiss()
  await expect(notes(page)).toContainText('Two pages.')
})

test('a page opened with no sign-in goes to /login, with no box', async ({ page }) => {
  await forceLoggedOut(page)
  await page.goto('/widgets')
  await expect(page).toHaveURL('/login')
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(box(page)).toHaveCount(0)
})
