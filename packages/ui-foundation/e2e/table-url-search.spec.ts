import { expect, test } from './test'

// useTableUrlState's `search` and `choices` (app/DataTable tools,
// BoundSearch): the search box bound to its filter in one line, the query's
// term only once typing pauses, and values a filter doesn't know dropped
// from the URL the list opens on.
const STORY = 'http://localhost:6180/story.html?id=app-datatable-tools--bound-search'

test('a status and a room the list does not know are dropped; the known room stays', async ({ page }) => {
  await page.goto(STORY)
  await expect(page.getByTestId('status')).toHaveText('any')
  await expect(page.getByTestId('rooms')).toHaveText('Hall')
})

test('the search box is bound to its filter, and the query sees the term once typing pauses', async ({ page }) => {
  await page.goto(STORY)
  const box = page.getByRole('searchbox', { name: 'Search plants' })
  await expect(box).toHaveAttribute('placeholder', 'Search by name')
  // Every term the query is handed, from here on.
  await page.getByTestId('query').evaluate((element) => {
    const seen: string[] = []
    ;(window as unknown as { seenTerms: string[] }).seenTerms = seen
    new MutationObserver(() => seen.push(element.textContent ?? '')).observe(element, { childList: true, characterData: true, subtree: true })
  })
  await box.pressSequentially('bas', { delay: 40 })
  await expect(box).toHaveValue('bas')
  await expect(page.getByTestId('query')).toHaveText('bas')
  // Keys a moment apart reach the query once, as the whole term.
  expect(await page.evaluate(() => [...new Set((window as unknown as { seenTerms: string[] }).seenTerms)])).toEqual(['bas'])
  await expect(page.getByRole('cell', { name: 'Basil', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Jade', exact: true })).toHaveCount(0)
})
