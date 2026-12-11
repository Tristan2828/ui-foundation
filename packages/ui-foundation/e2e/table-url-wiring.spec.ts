import { expect, test } from './test'

// useTableUrlState's returns and `defaultSort` (app/DataTable tools,
// OneHook and its stories): every paging, sort, view and grouping prop
// from `table`, FilterBar's from `filterBar`, the empty state's from
// `empty`, and the gateway's query from `query`; the list sorted by name
// until a header says otherwise, two plants a page.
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

// `query`: the spec the list hands its gateway, and how often it changed.
test('the query holds the page, its size, the sort and the filters, with undefined ones left out', async ({ page }) => {
  await page.goto(STORY)
  await expect(page.getByTestId('query')).toHaveText('{"page":1,"pageSize":2,"sort":{"field":"name","dir":"asc"},"filters":{"rooms":[]}}')
})

test('the query changes once for a search typed, and not at all for a render that changes nothing', async ({ page }) => {
  await page.goto(STORY)
  const changes = page.getByTestId('query-changes')
  const before = Number(await changes.textContent())
  await page.getByRole('searchbox', { name: 'Search plants' }).pressSequentially('bas', { delay: 40 })
  await expect(page.getByTestId('query')).toContainText('"search":"bas"')
  await expect(changes).toHaveText(String(before + 1))
  await page.getByRole('button', { name: 'Render Again' }).click()
  await page.getByRole('button', { name: 'Render Again' }).click()
  await expect(changes).toHaveText(String(before + 1))
})

// `chips` and `filterBar`: the chip line and its clears.
const FILTERED = 'http://localhost:6180/story.html?id=app-datatable-tools--one-hook-filtered'
const DEFAULT_VIEW = 'http://localhost:6180/story.html?id=app-datatable-tools--one-hook-default-view'
const chipLine = (page: import('@playwright/test').Page) => page.locator('[data-slot="filter-bar"]')

test('each filter that is on has its chip, primary ones first; one ✕ takes that filter off alone', async ({ page }) => {
  await page.goto(FILTERED)
  await expect(firstCells(page)).toHaveText(['Basil', 'Jade'])
  // Status and Rooms are primary, Light behind Filters: its chip comes last.
  const removes = chipLine(page).getByRole('button', { name: /Remove filter/ })
  await expect(removes).toHaveCount(3)
  expect(await removes.evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label')))).toEqual([
    'Remove filter: Status: Watch',
    'Remove filter: Rooms: Office, Kitchen',
    'Remove filter: Light: Bright',
  ])
  await chipLine(page).getByRole('button', { name: 'Remove filter: Rooms: Office, Kitchen' }).click()
  await expect(page.getByTestId('address')).toHaveText('?status=watch&light=Bright')
  await expect(chipLine(page).getByRole('button', { name: /Remove filter: Rooms/ })).toHaveCount(0)
})

test('Clear All takes every chip filter off in one update, and the search stays', async ({ page }) => {
  await page.goto(FILTERED)
  await page.getByRole('searchbox', { name: 'Search plants' }).fill('a')
  await expect(page.getByTestId('address')).toContainText('search=a')
  await chipLine(page).getByRole('button', { name: 'Clear All' }).click()
  await expect(page.getByTestId('address')).toHaveText('?search=a')
  await expect(chipLine(page).getByRole('button', { name: /Remove filter/ })).toHaveCount(0)
})

// `empty`: the list's own empty states, with Q1's plain address.
test('nothing matching offers Clear Filters through `empty`, and the nothing-yet line stays away', async ({ page }) => {
  await page.goto(STORY)
  await page.getByRole('searchbox', { name: 'Search plants' }).fill('zzz')
  const empty = page.locator('[data-state="empty"]')
  await expect(empty).toContainText('No plants match your filters')
  await expect(empty).not.toContainText('Add the plants in the house.')
  await empty.getByRole('button', { name: 'Clear Filters' }).click()
  await expect(page.getByTestId('address')).toHaveText('plain')
})

test("at a list's plain address its default view's filters are not the reader's: No plants yet", async ({ page }) => {
  await page.goto(DEFAULT_VIEW)
  const empty = page.locator('[data-state="empty"]')
  await expect(page.getByRole('button', { name: 'Growing' })).toHaveAttribute('aria-pressed', 'true')
  await expect(empty).toContainText('No plants yet')
  await expect(empty).toContainText('Add the plants in the house.')
  await expect(empty.getByRole('button', { name: 'Clear Filters' })).toHaveCount(0)
  // A filter the reader picks is: the list then says nothing matches.
  await page.getByRole('searchbox', { name: 'Search plants' }).fill('ba')
  await expect(empty).toContainText('No plants match your filters')
})
