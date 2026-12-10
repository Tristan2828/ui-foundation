import { expect, test } from './test'

// A lapsed sign-in at a proxy in front of the app (AppError kind
// `proxy_auth`), on the ErrorState story: every error state offers
// "Sign In Again" and no retry, and pressing it loads the page again, so
// the proxy's own sign-in runs. Axe in both themes, the token check and
// the glyph check are e2e/fixtures-visual.spec.ts's.
const STORY = 'http://localhost:6180/story.html?id=app-errorstate--sign-in-again'

test.beforeEach(async ({ page }) => {
  await page.goto(STORY)
  await expect(page.getByText('Sign-in expired').first()).toBeVisible()
})

test('full size, in a widget and on a module card: Sign In Again, never a retry', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Sign In Again' })).toHaveCount(3)
  await expect(page.getByRole('button', { name: /^(Try Again|Retry)$/ })).toHaveCount(0)
  await expect(page.locator('[data-slot=empty][data-state=error][data-size=default]')).toContainText(
    'Your sign-in has expired. Reload the page to sign in again.',
  )
  await expect(page.locator('[data-slot=empty][data-state=error][data-size=compact]')).toContainText('Sign-in expired')
})

for (const [where, index] of [
  ['full size', 0],
  ['in a widget', 1],
  ['on a module card', 2],
] as const) {
  test(`Sign In Again reloads the page (${where})`, async ({ page }) => {
    await page.evaluate(() => {
      ;(window as unknown as { beforeReload?: boolean }).beforeReload = true
    })
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('button', { name: 'Sign In Again' }).nth(index).click(),
    ])
    await expect(page.getByText('Sign-in expired').first()).toBeVisible()
    expect(await page.evaluate(() => (window as unknown as { beforeReload?: boolean }).beforeReload)).toBeUndefined()
  })
}

const story = (id: string) => `http://localhost:6180/story.html?id=app-errorstate--${id}`

test('Try Again only for the kinds a retry can fix, in both sizes', async ({ page }) => {
  await page.goto(story('every-kind-with-retry'))
  for (const kind of ['network', 'server', 'rate_limited', 'conflict']) {
    await expect(page.locator(`[data-kind-row=${kind}]`).getByRole('button', { name: 'Try Again' })).toHaveCount(2)
  }
  for (const kind of ['notfound', 'auth', 'validation', 'proxy_auth']) {
    await expect(page.locator(`[data-kind-row=${kind}]`).getByRole('button', { name: 'Try Again' })).toHaveCount(0)
  }
  await page.goto(story('every-kind-without-retry'))
  await expect(page.getByText('Changed elsewhere').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try Again' })).toHaveCount(0)
})

test('a missing record: Not found and its way back, a link or a button, never a retry', async ({ page }) => {
  await page.goto(story('not-found-with-back'))
  const [linked, dialog] = [page.locator('[data-state=notfound]').nth(0), page.locator('[data-state=notfound]').nth(1)]
  // A link drawn as a button (Base UI gives it the button role), as EntityView's was.
  await expect(linked.locator('a', { hasText: 'Back To Widgets' })).toHaveAttribute('href', '/widgets')
  await expect(dialog.getByRole('button', { name: 'Back To Projects' })).toBeVisible()
  await expect(page.locator('[data-state=notfound]').getByRole('button', { name: 'Try Again' })).toHaveCount(0)
  // A connection problem with `back` offers both.
  const both = page.locator('[data-state=error]')
  await expect(both.getByRole('button', { name: 'Try Again' })).toBeVisible()
  await expect(both.locator('a', { hasText: 'Back To Widgets' })).toBeVisible()
})

test('a retry that returns a promise: busy with a spinner until it settles, and a second press starts nothing', async ({ page }) => {
  await page.goto(story('slow-retry'))
  const button = page.getByRole('button', { name: 'Try Again' })
  await expect(button).not.toHaveAttribute('aria-busy', 'true')
  await button.click()
  await expect(button).toHaveAttribute('aria-busy', 'true')
  await expect(button).toHaveAttribute('aria-disabled', 'true')
  await expect(button.locator('[data-slot=spinner]')).toBeVisible()
  await expect(button).toBeFocused()
  await button.click({ force: true })
  await expect(page.locator('[data-slot=retries-started]')).toHaveText('Retries started: 1')
  await expect(button).not.toHaveAttribute('aria-busy', 'true', { timeout: 5000 })
  await expect(button.locator('[data-slot=spinner]')).toHaveCount(0)
  await button.click()
  await expect(page.locator('[data-slot=retries-started]')).toHaveText('Retries started: 2')
})

// A record's sections at `size="line"` (app/PartEmpty's Section Lines):
// each empty or failed section is one line, its words and its button side
// by side, with no box.
test.describe('section lines', () => {
  test('empty and failed sections are each one line, the button beside the words', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 })
    await page.goto('http://localhost:6180/story.html?id=app-partempty--section-lines')
    const lines = page.locator('[data-size=line]')
    await expect(lines).toHaveCount(4)
    for (const line of await lines.all()) {
      const box = await line.boundingBox()
      expect(box!.height).toBeLessThan(32)
      expect(await line.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px')
    }
    await expect(page.getByRole('button', { name: 'Add a Note' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign In Again' })).toBeVisible()
    // The failed line names the failure; its message is read, not shown.
    const failed = page.locator('[data-slot=error-line][data-kind=server]')
    await expect(failed).toContainText('The server hit an error.')
    await expect(failed.getByText('The server hit an error.')).toHaveClass(/sr-only/)
  })
})
