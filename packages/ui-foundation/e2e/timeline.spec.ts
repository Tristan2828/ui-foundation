import type { Locator } from '@playwright/test'
import { expect, test } from './test'

// Timeline's loading and error states in a real layout: the skeleton's
// rows are the timeline's own grid, so when the entries arrive the first
// one's date and words sit where the skeleton's did, at a card's width
// and under 24rem; the error is ErrorState, whose Try Again calls
// onRetry. The states' markup is tests/timeline.test.tsx's.
const STATES = 'http://localhost:6180/story.html?id=app-timeline--states'

for (const card of ['timeline-loading', 'timeline-loading-narrow']) {
  test(`${card}: the entries land where the skeleton's rows were`, async ({ page }) => {
    await page.goto(STATES)
    const box = page.getByTestId(card)
    const skeleton = box.locator('[data-slot="timeline"][data-state="loading"]')
    await expect(skeleton).toHaveAttribute('aria-busy', 'true')
    const place = (row: Locator) =>
      row.evaluate((element) => {
        // Measured from the card, which the card above it may move down.
        const card = element.closest('[data-testid]')!.getBoundingClientRect()
        const [date, , entry] = [...element.children].map((child) => child.getBoundingClientRect())
        return {
          dateLeft: Math.round(date.left - card.left),
          dateRight: Math.round(date.right - card.left),
          entryLeft: Math.round(entry.left - card.left),
          top: Math.round(element.getBoundingClientRect().top - card.top),
        }
      })
    const before = await place(skeleton.locator('[data-slot="timeline-item"]').first())
    await page.getByRole('button', { name: 'Load' }).click()
    const list = box.getByRole('list')
    await expect(list).toBeVisible()
    const after = await place(list.locator('[data-slot="timeline-item"]').first())
    expect(after).toEqual(before)
  })
}

test('an error shows ErrorState; Try Again calls onRetry', async ({ page }) => {
  await page.goto(STATES)
  const box = page.getByTestId('timeline-error')
  await expect(box.locator('[data-slot="timeline"][data-state="error"]')).toBeVisible()
  await box.getByRole('button', { name: 'Try Again' }).click()
  await expect(page.getByTestId('timeline-retries')).toHaveText('Retries: 1')
})
