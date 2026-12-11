import type { Page } from '@playwright/test'
import { expect, test } from './test'

// A list's own states (app/DataTable tools, ListStates): the empty states
// DataTable words from `empty` and `deleted`, Show Deleted with a Restore
// on each row, and a record's back link returning to the list as it was
// left (useListReturnPath). Axe in both themes is fixtures-visual's.
const story = (id: string) => `http://localhost:6180/story.html?id=app-datatable-tools--${id}`
const empty = (page: Page) => page.locator('[data-state="empty"]')
const toast = (page: Page, text: string) => page.locator('[data-sonner-toast]').filter({ hasText: text })

test('a list with nothing yet says so, with its New button', async ({ page }) => {
  await page.goto(story('list-states-none'))
  await expect(empty(page)).toContainText('No plants yet')
  // `empty.description`: the line under "No plants yet", in that state only.
  await expect(empty(page)).toContainText('Add the plants in the house.')
  await expect(empty(page).getByRole('button', { name: 'Add Plant' })).toBeVisible()
})

test('nothing matching says so, and Clear Filters takes the filters off', async ({ page }) => {
  await page.goto(story('list-states'))
  await page.getByRole('searchbox', { name: 'Search' }).fill('zzz')
  await expect(empty(page)).toContainText('No plants match your filters')
  await expect(empty(page)).toContainText('Try different filters.')
  await expect(empty(page)).not.toContainText('Add the plants in the house.')
  await empty(page).getByRole('button', { name: 'Clear Filters' }).click()
  await expect(page.getByRole('searchbox', { name: 'Search' })).toHaveValue('')
  await expect(page.getByRole('cell', { name: 'Basil', exact: true })).toBeVisible()
})

test('Show Deleted: the deleted rows with Restore, nothing opens, no views; restoring the last says none are left', async ({ page }) => {
  await page.goto(story('list-states'))
  await expect(page.getByRole('cell', { name: 'Rosemary', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Growing' })).toBeVisible()
  await page.getByRole('button', { name: 'More for Houseplants' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Show Deleted' }).click()
  await expect(page.getByRole('cell', { name: 'Rosemary', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Basil', exact: true })).toHaveCount(0)
  // The views step aside, and a row no longer opens its record.
  await expect(page.getByRole('button', { name: 'Growing' })).toHaveCount(0)
  await page.getByRole('cell', { name: 'Jade', exact: true }).click()
  await expect(page.getByTestId('back')).toHaveCount(0)
  // Restore, the row's only action, named for it.
  await page.getByRole('button', { name: 'Restore Rosemary' }).click()
  await expect(toast(page, 'Restored Rosemary')).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Rosemary', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Restore Jade' }).click()
  await expect(empty(page)).toContainText('No deleted plants')
  await expect(empty(page)).not.toContainText('Add the plants in the house.')
})

test("a record's back link returns to the list as it was left", async ({ page }) => {
  await page.goto(story('list-states'))
  await page.getByRole('searchbox', { name: 'Search' }).fill('ba')
  await page.getByRole('cell', { name: 'Basil', exact: true }).click()
  await expect(page.getByText('Plant 2')).toBeVisible()
  await expect(page.getByTestId('back')).toHaveAttribute('href', '/?search=ba')
  await page.getByTestId('back').click()
  await expect(page.getByRole('searchbox', { name: 'Search' })).toHaveValue('ba')
  await expect(page.getByRole('cell', { name: 'Jade', exact: true })).toHaveCount(0)
})
