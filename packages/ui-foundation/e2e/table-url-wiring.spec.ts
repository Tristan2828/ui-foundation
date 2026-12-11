import { expect, test } from './test'

// useTableUrlState's `table` and `defaultSort` (app/DataTable tools,
// OneHook): every paging, sort, view and grouping prop from one spread,
// the list sorted by name until a header says otherwise, two plants a page.
const STORY = 'http://localhost:6180/story.html?id=app-datatable-tools--one-hook'

const firstCells = (page: import('@playwright/test').Page) => page.locator('tbody tr td:first-child')

test('the list opens sorted by its defaultSort, with nothing in the address', async ({ page }) => {
  await page.goto(STORY)
  await expect(firstCells(page)).toHaveText(['A pothos with a very long name from the market', 'Basil'])
  await expect(page.getByTestId('address')).toHaveText('plain')
})

test('a header sorts and writes the sort; sorting back to the default clears it, and never to no order', async ({ page }) => {
  await page.goto(STORY)
  const name = page.getByRole('button', { name: 'Name', exact: true })
  await name.click()
  await expect(page.getByTestId('address')).toHaveText('?sort=name%3Adesc')
  await expect(firstCells(page)).toHaveText(['Snake plant', 'Rosemary'])
  // Sort removal is off: the next click is ascending again, the default,
  // so the address is plain.
  await name.click()
  await expect(page.getByTestId('address')).toHaveText('plain')
  await expect(firstCells(page)).toHaveText(['A pothos with a very long name from the market', 'Basil'])
  // Another column: ascending, descending, then ascending again, not unsorted.
  const status = page.getByRole('button', { name: 'Status', exact: true })
  await status.click()
  await expect(page.getByTestId('address')).toHaveText('?sort=status%3Aasc')
  await status.click()
  await expect(page.getByTestId('address')).toHaveText('?sort=status%3Adesc')
  await status.click()
  await expect(page.getByTestId('address')).toHaveText('?sort=status%3Aasc')
})

test('the next page and a page size go to the address, and a size returns to page 1', async ({ page }) => {
  await page.goto(STORY)
  await page.getByRole('button', { name: 'Next Page' }).click()
  await expect(page.getByTestId('address')).toHaveText('?page=2')
  await expect(firstCells(page)).toHaveText(['Fiddle leaf fig', 'Jade'])
  await page.getByRole('button', { name: '2 rows per page' }).click()
  await page.getByRole('menuitemradio', { name: '5' }).click()
  await expect(page.getByTestId('address')).toHaveText('?size=5')
  await expect(firstCells(page)).toHaveCount(5)
})

test('a view pill presses, and its filter goes to the address', async ({ page }) => {
  await page.goto(STORY)
  const growing = page.getByRole('button', { name: 'Growing' })
  await growing.click()
  await expect(growing).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('address')).toHaveText('?status=thriving')
  await expect(firstCells(page)).toHaveText(['A pothos with a very long name from the market', 'Fiddle leaf fig'])
})

test('a grouping goes to the address', async ({ page }) => {
  await page.goto(STORY)
  await page.locator('[data-slot="data-table-group-menu"]').click()
  await page.getByRole('menuitemradio', { name: 'Kind' }).click()
  await expect(page.getByTestId('address')).toHaveText('?group=kind')
  await expect(page.locator('[data-slot="table-group-heading"]').first()).toBeVisible()
})
