import type { Page } from '@playwright/test'
import { expect, test } from './test'

// A ListHeader in a DataTable's `pageHeader` shows the table's total beside
// its title when it isn't given a count: the pager's "of N", not the rows
// on the page. `count={null}` shows none, and none shows while loading.
const story = (id: string) => `http://localhost:6180/story.html?id=app-datatable-tools--${id}`
// The title and its count, as text: "Houseplants, 37" (the comma is the
// screen reader's, sr-only).
const title = (page: Page) => page.locator('[data-slot="list-header"] h1')

test('a header given no count shows the table total', async ({ page }) => {
  await page.goto(story('header-count-from-table'))
  await expect(title(page)).toHaveText('Houseplants, 37')
  await expect(page.locator('[data-slot="data-table-pagination"]')).toContainText('of 37')
})

test('a header with its own count keeps it', async ({ page }) => {
  await page.goto(story('header-at-table-edge'))
  await expect(title(page)).toHaveText(/^Houseplants, \d+$/)
  await expect(title(page)).not.toHaveText('Houseplants, 37')
})

test('count={null} shows none', async ({ page }) => {
  await page.goto(story('header-no-count'))
  await expect(page.getByRole('row').nth(1)).toBeVisible()
  await expect(title(page)).toHaveText('Houseplants')
})

test('no count while the table loads', async ({ page }) => {
  await page.goto(story('header-count-loading'))
  await expect(title(page)).toHaveText('Houseplants')
})
