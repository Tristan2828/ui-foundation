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

// Added to and edited in place: Edit turns the entry into its form where
// it stands (its date kept), the caret into the form and back to Edit
// after; Add opens a new entry's form at the top with its date, back to
// Add after; one open at a time.
const IN_PLACE = 'http://localhost:6180/story.html?id=app-timeline--edited-in-place'

test('Edit opens the entry as its form in its place, date kept; Save returns to Edit', async ({ page }) => {
  await page.goto(IN_PLACE)
  const timeline = page.getByRole('list', { name: 'Visits' })
  await page.getByRole('button', { name: 'Edit the Oct 11 entry' }).click()
  const row = timeline.getByRole('listitem').nth(1)
  await expect(row).toHaveAttribute('data-editing', 'true')
  await expect(row.locator('time')).toHaveText('Oct 11')
  const note = row.getByRole('textbox', { name: 'Note' })
  await expect(note).toBeFocused()
  await expect(note).toHaveValue('Referral sent; no appointment yet.')
  await note.fill('Referral sent; appointment on the 20th.')
  await row.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('timeline-saved')).toHaveText('Saved: Oct 11: Referral sent; appointment on the 20th.')
  await expect(timeline.getByText('Referral sent; appointment on the 20th.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Edit the Oct 11 entry' })).toBeFocused()
})

test('Add opens a new entry at the top with its date; Cancel returns to Add; one open at a time', async ({ page }) => {
  await page.goto(IN_PLACE)
  const timeline = page.getByRole('list', { name: 'Visits' })
  await page.getByRole('button', { name: 'Edit the Nov 2 entry' }).click()
  await page.getByRole('button', { name: 'Add a Visit' }).click()
  await expect(timeline.locator('[data-editing]')).toHaveCount(1)
  const first = timeline.getByRole('listitem').first()
  await expect(first).toHaveAttribute('data-editing', 'true')
  await expect(first.locator('time')).toHaveText('Dec 10')
  await expect(first.locator('time')).toHaveAttribute('datetime', '2026-12-10')
  await expect(first.getByRole('textbox', { name: 'Note' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Add a Visit' })).toHaveCount(0)
  await first.getByRole('button', { name: 'Cancel' }).click()
  await expect(timeline.locator('[data-editing]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Add a Visit' })).toBeFocused()

  await page.getByRole('button', { name: 'Add a Visit' }).click()
  await page.keyboard.type('Booked the scan.')
  await timeline.getByRole('listitem').first().getByRole('button', { name: 'Save' }).click()
  await expect(timeline.getByRole('listitem').first()).toContainText('Booked the scan.')
  await expect(page.getByRole('button', { name: 'Add a Visit' })).toBeFocused()
})
