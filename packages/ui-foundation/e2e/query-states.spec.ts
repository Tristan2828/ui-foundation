import type { Page } from '@playwright/test'
import { expect, test } from './test'

// DataTable, EntityView, Board (the board's query and one per column) and
// the charts drawn from the query they show (app/QueryStates): each of the
// four states comes from the query, and Try Again calls its refetch, busy
// until it settles, after which the composite shows what loaded. Axe and
// the token check are e2e/fixtures-visual.spec.ts's.
const story = (name: string) => `http://localhost:6180/story.html?id=app-querystates--${name}`
const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true })

test('DataTable: loading, the error, empty and the rows with their total, from the query', async ({ page }) => {
  await page.goto(story('data-table-from-query'))
  await expect(section(page, 'Loading').locator('[data-state="loading"]')).toBeVisible()
  await expect(section(page, 'Error').getByText('Connection problem')).toBeVisible()
  await expect(section(page, 'Empty').getByText('No books yet')).toBeVisible()
  const loaded = section(page, 'Loaded')
  await expect(loaded.getByRole('cell', { name: 'Piranesi' })).toBeVisible()
  // The pager's count is the page's total, not the three rows it holds.
  await expect(loaded.getByText(/of 42/)).toBeVisible()
})

test("DataTable: Try Again refetches, busy until it settles, then the rows", async ({ page }) => {
  await page.goto(story('data-table-from-query'))
  const failed = section(page, 'Error')
  const retry = failed.getByRole('button', { name: 'Try Again' })
  await retry.click()
  await expect(retry).toHaveAttribute('aria-busy', 'true')
  await expect(failed.getByRole('cell', { name: 'Piranesi' })).toBeVisible()
  await expect(failed.getByText(/of 42/)).toBeVisible()
})

test('EntityView: loading, the error with Try Again, not found with no retry, and the record', async ({ page }) => {
  await page.goto(story('entity-view-from-query'))
  await expect(section(page, 'Loading').locator('[data-state="loading"]')).toBeVisible()
  const notFound = section(page, 'Not found')
  await expect(notFound.getByRole('button', { name: 'Back To Books' })).toBeVisible()
  await expect(notFound.getByRole('button', { name: 'Try Again' })).toHaveCount(0)
  await expect(section(page, 'Loaded').getByRole('heading', { name: 'Piranesi' })).toBeVisible()

  const failed = section(page, 'Error')
  await failed.getByRole('button', { name: 'Try Again' }).click()
  await expect(failed.getByRole('heading', { name: 'Piranesi' })).toBeVisible()
  await expect(failed.getByText('Susanna Clarke')).toBeVisible()
})

test("Board: loading, the error, empty and the cards from the board's query; Try Again loads it", async ({ page }) => {
  await page.goto(story('board-from-query'))
  await expect(section(page, 'Loading').locator('[data-slot="board"][data-state="loading"]')).toBeVisible()
  await expect(section(page, 'Empty').getByText('No books on the shelf')).toBeVisible()
  await expect(section(page, 'Loaded').getByText('Klara and the Sun')).toBeVisible()

  const failed = section(page, 'Error')
  await failed.getByRole('button', { name: 'Try Again' }).click()
  await expect(failed.getByText('The Overstory')).toBeVisible()
})

test("Board: each column's query, its count from the total and each card once", async ({ page }) => {
  await page.goto(story('board-column-queries'))
  const board = page.getByRole('group', { name: 'Shelf by stage' })
  const column = (name: string) => board.locator('[data-slot="board-column"]').filter({ has: page.getByRole('heading', { name }) })
  await expect(column('Reading')).toHaveAttribute('data-state', 'loading')
  await expect(column('Done')).toContainText('9')
  await expect(column('Done').getByText('Klara and the Sun')).toBeVisible()
  await expect(board.getByText('Middlemarch')).toHaveCount(1)

  await column('Up Next').getByRole('button', { name: 'Try Again' }).click()
  await expect(column('Up Next').getByText('Piranesi')).toBeVisible()
  // Middlemarch is in both columns' rows; its copy says Done, so it stays there, once.
  await expect(board.getByText('Middlemarch')).toHaveCount(1)
  await expect(column('Done').getByText('Middlemarch')).toBeVisible()
})

test('charts: loading, the error, empty and drawn from the query; Try Again draws it', async ({ page }) => {
  await page.goto(story('charts-from-query'))
  await expect(section(page, 'Loading').locator('[data-slot="line-chart"][data-state="loading"]')).toBeVisible()
  await expect(section(page, 'Empty').getByText('No points yet')).toBeVisible()
  await expect(section(page, 'Loaded').locator('[data-slot="line-chart"][data-state="success"]')).toBeVisible()
  for (const name of ['Error', 'Multi-line error', 'Stacked error']) {
    await expect(section(page, name).locator('[data-slot$="chart"][data-state="error"]')).toBeVisible()
  }

  const failed = section(page, 'Error')
  await failed.getByRole('button', { name: 'Try Again' }).click()
  await expect(failed.locator('[data-slot="line-chart"][data-state="success"]')).toBeVisible()
  const stacked = section(page, 'Stacked error')
  await stacked.getByRole('button', { name: 'Try Again' }).click()
  await expect(stacked.locator('[data-slot="stacked-area-chart"][data-state="success"]')).toBeVisible()
})
