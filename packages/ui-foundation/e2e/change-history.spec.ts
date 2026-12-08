import { expect, test } from '@playwright/test'

// ChangeHistory (app/ChangeHistory): what markup tests can't say. A long
// value opens and closes behind Show, Show All adds the older changes, the
// time is on the date's hover, and under 24rem the date moves above its
// change with nothing wider than the card. Axe in both themes is
// e2e/fixtures-visual.spec.ts's.
const story = (id: string) => `http://localhost:6180/story.html?id=${id}`

test('a long value opens behind Show and closes again', async ({ page }) => {
  await page.goto(story('app-changehistory--default'))
  const before = page.getByText('Try it with four.', { exact: true })
  await expect(before).toBeHidden()
  const show = page.getByRole('button', { name: 'Show the Notes change' })
  await show.click()
  await expect(before).toBeVisible()
  await expect(page.getByText('Bring snacks; the first boss takes an evening.')).toBeVisible()
  const hide = page.getByRole('button', { name: 'Hide the Notes change' })
  await expect(hide).toHaveAttribute('aria-expanded', 'true')
  await hide.click()
  await expect(before).toBeHidden()
})

test('the newest five show, Show All adds the rest, and a change has its time on hover', async ({ page }) => {
  await page.goto(story('app-changehistory--default'))
  const changes = page.locator('[data-slot="change-history-change"]')
  await expect(changes).toHaveCount(5)
  await expect(changes.first()).toContainText('Example Person')
  await expect(page.locator('time').first()).toHaveText('Today')
  await expect(page.locator('time').first()).toHaveAttribute('title', /Dec 7, 2026, 2:03\sPM/)
  await page.getByRole('button', { name: 'Show All 7' }).click()
  await expect(changes).toHaveCount(7)
  await expect(changes.last()).toContainText('Another Person added the game')
  await expect(page.locator('time').last()).toHaveText('Nov 28, 2025')
  // The old value is struck through, the new one isn't underlined.
  const line = page.locator('[data-slot="change-history-line"]').filter({ hasText: 'Status' })
  await expect(line.locator('del')).toHaveCSS('text-decoration-line', 'line-through')
  await expect(line.locator('ins')).toHaveCSS('text-decoration-line', 'none')
})

test('under 24rem the date sits above its change and nothing is wider than the card', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(story('app-changehistory--phone'))
  const first = page.locator('[data-slot="timeline-item"]').first()
  const date = await first.locator('time').boundingBox()
  const body = await first.getByText('Example Person').boundingBox()
  expect(date!.y + date!.height).toBeLessThanOrEqual(body!.y + 1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false)
})

test('an empty history says so, and a footnote sits under a short one', async ({ page }) => {
  await page.goto(story('app-changehistory--few-and-empty'))
  await expect(page.getByText('No changes logged yet')).toBeVisible()
  await expect(page.getByText('Showing the newest 2.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Changes' }).locator(':scope > li')).toHaveCount(2)
})
