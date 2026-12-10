import type { Page } from '@playwright/test'
import {
  expect,
  expectNoAxeViolations,
  forceMswOverride,
  test,
  type MswOverride,
  type MswOverrideOptions,
} from '@tristan2828/ui-foundation/testing'

// Forces the widgets list's *first* request: forceMswOverride registers it
// before any of the page's own scripts run, so it applies before the app's
// first fetch, not a race against it.
function forceWidgetsListOverride(
  page: Page,
  override: Pick<MswOverride, 'status' | 'body'>,
  options?: MswOverrideOptions,
) {
  return forceMswOverride(page, { method: 'get', path: '*/api/widgets', ...override }, options)
}

// For an override registered *after* the page has already loaded (e.g. on a
// mutation triggered by a later click): window.__msw is only set once
// src/main.tsx's enableMocking() finishes, which page.goto's load event
// does not wait for.
async function waitForMswReady(page: Page) {
  await page.waitForFunction(() => window.__msw !== undefined)
}

// Extra Categories, Progress and In Stock sit behind the toolbar's Filters
// button (SecondaryFilters): open it to reach them. A popover on a wide
// screen, a sheet on a phone.
async function openFilters(page: Page) {
  await page.getByRole('button', { name: /^Filters/ }).click()
  await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible()
}

// Opens the Filters panel, picks `option` in the select labelled `label`,
// and closes the panel with Done, so what's checked next is the table
// (a phone's sheet is modal: the table is hidden from it while it's open).
async function pickFilter(page: Page, label: string, option: string) {
  await openFilters(page)
  await page.getByLabel(label).click()
  await page.getByRole('option', { name: option, exact: true }).click()
  await page.getByRole('dialog', { name: 'Filters' }).getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('dialog', { name: 'Filters' })).toHaveCount(0)
}

test.describe('widgets table', () => {
  test('loading: the skeleton shows until the list answers', async ({ page }) => {
    // Held until released, not delayed: under load a delay can run out
    // before the page first renders, and the skeleton is never seen.
    const list = await forceWidgetsListOverride(page, { body: { items: [], total: 0 } }, { hold: true })
    await page.goto('/widgets')
    await expect(page.locator('[data-state="loading"]')).toBeVisible()
    await list.release()
    await expect(page.getByText('No widgets yet')).toBeVisible()
    await expect(page.locator('[data-state="loading"]')).toHaveCount(0)
  })

  test('empty: a page with no rows shows the empty state', async ({ page }) => {
    await forceWidgetsListOverride(page, { body: { items: [], total: 0 } })
    await page.goto('/widgets')
    await expect(page.getByText('No widgets yet')).toBeVisible()
    // Base UI's Button forces role="button" via ARIA even when it renders
    // as a react-router <Link> (nativeButton={false}) — it's not role=link.
    await expect(page.getByRole('button', { name: 'Create Widget' })).toBeVisible()
  })

  // DataTable's `empty`: with a filter on, nothing matching says so and
  // offers Clear Filters, which takes every filter off.
  test('empty: nothing matching the filters offers Clear Filters', async ({ page }) => {
    await page.goto('/widgets?search=no-such-widget&status=active')
    await expect(page.getByText('No widgets match your filters')).toBeVisible()
    await expect(page.getByText('Try different filters.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create Widget' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Clear Filters' }).click()
    await expect(page).not.toHaveURL(/search=|status=/)
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
  })

  test('error: a 500 response shows the error state', async ({ page }) => {
    await forceWidgetsListOverride(page, { status: 500, body: { detail: 'Internal error' } })
    await page.goto('/widgets')
    await expect(page.getByText('Something went wrong')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible()
  })

  test('sort and filters live in the URL and survive the round trip to a view', async ({ page }) => {
    await page.goto('/widgets')
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Name' }).click()
    await expect(page.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending')
    await page.getByLabel('Search widgets').fill('mouse')
    await expect(page).toHaveURL(/[?&]search=mouse/)
    await expect(page).toHaveURL(/[?&]sort=name%3Aasc|[?&]sort=name:asc/)
    await expect(page.getByRole('cell', { name: 'Standing Desk', exact: true })).toHaveCount(0)

    await page.getByRole('link', { name: 'Wireless Mouse' }).click()
    await expect(page).toHaveURL('/widgets/1')
    await page.goBack()

    await expect(page.getByLabel('Search widgets')).toHaveValue('mouse')
    await expect(page.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending')
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Standing Desk', exact: true })).toHaveCount(0)
  })

  test('a saved view sets its filters and shows its own columns until a filter changes', async ({ page }) => {
    await page.goto('/widgets')
    const views = page.getByRole('group', { name: 'Saved views' })
    const restock = views.getByRole('button', { name: 'Restock' })
    const restockColumns = ['Name', 'Category', 'Assignee', 'Price', 'In Stock']
    // No filters is the All widgets view, and it shows every column.
    await expect(views.getByRole('button', { name: 'All widgets' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('columnheader', { name: 'Tags' })).toBeVisible()

    await restock.click()
    await expect(restock).toHaveAttribute('aria-pressed', 'true')
    await expect(page).toHaveURL(/[?&]inStock=false/)
    await expect(page.getByRole('cell', { name: 'Fountain Pen', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toHaveCount(0)
    await expect(page.getByRole('columnheader')).toHaveText(restockColumns)

    // The view is its filters, so a refresh (or a shared link) keeps it, and
    // a sort doesn't leave it.
    await page.reload()
    await page.getByRole('button', { name: 'Price' }).click()
    await expect(page).toHaveURL(/[?&]sort=price/)
    await expect(restock).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('columnheader')).toHaveText(restockColumns)

    // Any other filter leaves the view: no view is pressed and every column
    // is back, because the view's columns were chosen for its records only.
    await page.getByLabel('Search widgets').fill('pen')
    await expect(restock).toHaveAttribute('aria-pressed', 'false')
    await expect(views.getByRole('button', { name: 'All widgets' })).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('columnheader', { name: 'Tags' })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Fountain Pen', exact: true })).toBeVisible()

    // All widgets clears every filter and the sort.
    await views.getByRole('button', { name: 'All widgets' }).click()
    await expect(page).toHaveURL('/widgets')
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
  })

  test('an unset filter shows its label, not the sentinel value', async ({ page }) => {
    // Regression: the Status trigger read the literal "all". Base UI's
    // <SelectValue> renders the raw value, and STATUS_FILTER_ALL is a real
    // value, so `placeholder` never applied. Every entity's toolbar is
    // copied from widgets-table.tsx (docs/foundation/add-an-entity.md), so this
    // shipped to every consuming app.
    //
    // Note what this asserts that the filter tests above do not: the
    // *unset* state. Asserting only after a value is picked passes either
    // way, because WIDGET_STATUSES' values are their own labels.
    await page.goto('/widgets')
    await expect(page.getByLabel('Filter by status')).toContainText('All Statuses')
    await expect(page.getByLabel('Filter by status')).not.toHaveText(/^all/)

    // A picked value still shows itself, and clearing returns to the
    // label rather than falling back to the sentinel.
    await page.getByLabel('Filter by status').click()
    // Options and the trigger show the label; the URL carries the wire value.
    await page.getByRole('option', { name: 'Active', exact: true }).click()
    await expect(page.getByLabel('Filter by status')).toContainText('Active')
    await expect(page).toHaveURL(/[?&]status=active(&|$)/)

    await page.getByLabel('Filter by status').click()
    await page.getByRole('option', { name: 'All Statuses' }).click()
    await expect(page.getByLabel('Filter by status')).toContainText('All Statuses')
  })

  test('search sends one request once typing pauses, not one per keystroke', async ({ page }) => {
    await page.goto('/widgets')
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
    await waitForMswReady(page)
    await page.evaluate(() => {
      const counter = window as unknown as { __searchRequests: number }
      counter.__searchRequests = 0
      window.__msw.worker.events.on('request:start', ({ request }) => {
        const url = new URL(request.url)
        if (url.pathname === '/api/widgets' && url.searchParams.has('search')) counter.__searchRequests++
      })
    })

    await page.getByLabel('Search widgets').pressSequentially('mouse', { delay: 50 })
    await expect(page.getByRole('cell', { name: 'Standing Desk', exact: true })).toHaveCount(0)

    const requests = await page.evaluate(() => (window as unknown as { __searchRequests: number }).__searchRequests)
    expect(requests).toBe(1)
  })

  test('a page past the end (stale link, or last row deleted) falls back to the last page', async ({ page }) => {
    await page.goto('/widgets?page=2')
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
    await expect(page).toHaveURL('/widgets')
    await expect(page.getByText('No widgets yet')).toHaveCount(0)
  })

  test('multi choice filter: picking tags filters to widgets with any of them, via the URL', async ({
    page,
  }) => {
    await page.goto('/widgets')
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()

    await page.getByLabel('Filter by tags').click()
    // The option shows the tag's label; the URL and the wire carry its value.
    await page.getByRole('option', { name: 'Bulky', exact: true }).click()
    await page.keyboard.press('Escape')

    await expect(page).toHaveURL(/[?&]tags=bulky/)
    await expect(page.getByRole('cell', { name: 'Standing Desk', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toHaveCount(0)

    // A shared or reloaded link restores the same filter.
    await page.reload()
    await expect(page.getByRole('button', { name: 'Remove Bulky' })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toHaveCount(0)
  })

  // chips that fit on one line keep the control one line high,
  // level with the Selects beside it; its text box no longer wraps onto an
  // empty line of its own.
  test('multi choice filter: chips that fit keep it as tall as the selects beside it', async ({ page }, testInfo) => {
    await page.goto('/widgets')
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
    await page.getByLabel('Filter by tags').click()
    // Two chips that fit the 14rem control with under 4rem to spare: the
    // input's old minimum pushed it onto a second line.
    for (const name of ['Fragile', 'Featured']) await page.getByRole('option', { name, exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Remove Featured' })).toBeVisible()
    // At rest: focus elsewhere, as a toolbar is mostly seen.
    await page.getByLabel('Search widgets').focus()
    const chips = page.locator('[data-slot=combobox-chips]').filter({ has: page.getByLabel('Filter by tags') })
    const status = page.getByLabel('Filter by status')
    const [chipsBox, statusBox] = [(await chips.boundingBox())!, (await status.boundingBox())!]
    expect(chipsBox.height).toBe(statusBox.height)
    // Side by side (a phone stacks the filters), the two line up.
    if (testInfo.project.name !== 'mobile-chrome') expect(chipsBox.y).toBe(statusBox.y)
    // Focused, it still takes typing (wrapping if it must) and filters.
    await page.getByLabel('Filter by tags').fill('x')
    await expect(page.getByLabel('Filter by tags')).toHaveValue('x')
  })

  test('yes/no filter: either by default, then in or out of stock, via the URL', async ({ page }) => {
    await page.goto('/widgets')
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
    await openFilters(page)
    // The unset state shows its label, not the 'all' sentinel.
    await expect(page.getByLabel('Filter by stock')).toContainText('Any Stock')
    await expect(page.getByLabel('Filter by stock')).not.toHaveText(/^all/)
    await page.keyboard.press('Escape')

    // false is a real filter value, not "no filter".
    await pickFilter(page, 'Filter by stock', 'Out of Stock')
    await expect(page).toHaveURL(/[?&]inStock=false/)
    await expect(page.getByRole('cell', { name: 'Fountain Pen', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toHaveCount(0)

    await pickFilter(page, 'Filter by stock', 'In Stock')
    await expect(page).toHaveURL(/[?&]inStock=true/)
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Fountain Pen', exact: true })).toHaveCount(0)

    // A reloaded link restores it.
    await page.reload()
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Fountain Pen', exact: true })).toHaveCount(0)
    await openFilters(page)
    await expect(page.getByLabel('Filter by stock')).toContainText('In Stock')
    await page.keyboard.press('Escape')

    await pickFilter(page, 'Filter by stock', 'Any Stock')
    await expect(page).not.toHaveURL(/inStock=/)
    await expect(page.getByRole('cell', { name: 'Fountain Pen', exact: true })).toBeVisible()
  })

  // the less-used filters sit behind a Filters button, so the
  // table starts near the top; what's on still shows, as chips beside it.
  test.describe('filters behind the Filters button', () => {
    // With every filter in the toolbar the table started 198px under the
    // title (378px on a phone); with three behind the button, 138 (258).
    test('the table starts near the top: one row of filters under the saved views', async ({ page, isMobile }) => {
      await page.goto('/widgets')
      await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
      const title = (await page.getByRole('heading', { name: 'Widgets', level: 1 }).boundingBox())!
      const table = (await page.getByRole('table').boundingBox())!
      expect(table.y - (title.y + title.height)).toBeLessThanOrEqual(isMobile ? 300 : 160)
    })

    test('the count and chips follow the URL, saved views and removing one', async ({ page }) => {
      const button = page.getByRole('button', { name: /^Filters/ })
      await page.goto('/widgets?inStock=false&checklistState=open')
      await expect(button).toHaveAccessibleName('Filters, 2 active')
      await expect(page.getByRole('button', { name: 'Remove filter: Out of Stock' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Remove filter: Progress: In progress' })).toBeVisible()

      // A chip's remove takes that filter off, and only it.
      await page.getByRole('button', { name: 'Remove filter: Progress: In progress' }).click()
      await expect(page).not.toHaveURL(/checklistState=/)
      await expect(page).toHaveURL(/[?&]inStock=false/)
      await expect(button).toHaveAccessibleName('Filters, 1 active')

      // A saved view's filters count too; All widgets clears them.
      const views = page.getByRole('group', { name: 'Saved views' })
      await views.getByRole('button', { name: 'All widgets' }).click()
      await expect(button).toHaveAccessibleName('Filters')
      await expect(page.locator('[data-slot=secondary-filter-chip]')).toHaveCount(0)
      await views.getByRole('button', { name: 'Restock' }).click()
      await expect(button).toHaveAccessibleName('Filters, 1 active')
      await expect(page.getByRole('button', { name: 'Remove filter: Out of Stock' })).toBeVisible()

      // Clear filters (in the panel) takes every one of them off; the
      // primary filters (search) stay as they are.
      await page.getByLabel('Search widgets').fill('pen')
      await openFilters(page)
      await page.getByRole('dialog', { name: 'Filters' }).getByRole('button', { name: 'Clear Filters' }).click()
      await page.getByRole('dialog', { name: 'Filters' }).getByRole('button', { name: 'Done' }).click()
      await expect(page).not.toHaveURL(/inStock=/)
      await expect(page).toHaveURL(/[?&]search=pen/)
      await expect(button).toHaveAccessibleName('Filters')
    })

    test('keyboard: the button says it is open; Esc closes an open list first, then the panel, and focus goes back', async ({
      page,
      isMobile,
    }) => {
      await page.goto('/widgets')
      const button = page.getByRole('button', { name: /^Filters/ })
      await expect(button).toHaveAttribute('aria-expanded', 'false')
      await button.focus()
      await page.keyboard.press('Enter')
      const panel = page.getByRole('dialog', { name: 'Filters' })
      await expect(panel).toBeVisible()
      // A phone's sheet is modal: the button is hidden from the tree while it's open.
      if (!isMobile) await expect(button).toHaveAttribute('aria-expanded', 'true')

      const categories = page.getByLabel('Filter by extra categories')
      await categories.fill('stat')
      await expect(categories).toHaveAttribute('aria-expanded', 'true')
      await page.keyboard.press('Escape')
      await expect(categories).toHaveAttribute('aria-expanded', 'false')
      await expect(panel).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
      await expect(button).toBeFocused()
      await expect(button).toHaveAttribute('aria-expanded', 'false')
    })

    // Dark only: the app's palette (src/main.tsx) forces it.
    for (const colorScheme of ['dark'] as const) {
      test(`open, with a filter on, zero axe violations (${colorScheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme })
        await page.goto('/widgets?inStock=false')
        await expect(page.locator('html')).toHaveClass(colorScheme)
        await openFilters(page)
        await expectNoAxeViolations(page)
      })
    }
  })

  test('multi reference: the column shows names, and the filter matches any pick, via the URL', async ({ page }) => {
    await page.goto('/widgets')
    const desk = page.getByRole('row').filter({ hasText: 'Standing Desk' })
    // Names, never ids, in the cell.
    await expect(desk.getByText('Stationery', { exact: true })).toBeVisible()

    await openFilters(page)
    await page.getByLabel('Filter by extra categories').fill('stat')
    await page.getByRole('option', { name: 'Stationery', exact: true }).click()
    await page.getByRole('dialog', { name: 'Filters' }).getByRole('button', { name: 'Done' }).click()

    await expect(page).toHaveURL(/[?&]extraCategoryIds=3/)
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Standing Desk', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Fountain Pen', exact: true })).toHaveCount(0)

    // A reloaded link names its pick without any search typed: on the
    // chip beside the Filters button, and in the filter itself.
    await page.reload()
    await expect(page.getByRole('button', { name: 'Remove filter: Extra categories: Stationery' })).toBeVisible()
    await openFilters(page)
    await expect(page.getByRole('button', { name: 'Remove Stationery' })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Fountain Pen', exact: true })).toHaveCount(0)
  })

  test('sub-records: the column shows a done-count, not the items', async ({ page }) => {
    await page.goto('/widgets')
    const mouse = page.getByRole('row').filter({ hasText: 'Wireless Mouse' })
    await expect(mouse.getByRole('cell', { name: '1/2 done', exact: true })).toBeVisible()
    await expect(mouse.getByText('Pair the receiver')).toHaveCount(0)
  })

  test('computed field: the server-worked-out value shows, filters and sorts in its own order', async ({ page }) => {
    await page.goto('/widgets')
    const mouse = page.getByRole('row').filter({ hasText: 'Wireless Mouse' })
    await expect(mouse.getByText('In progress', { exact: true })).toBeVisible()
    const desk = page.getByRole('row').filter({ hasText: 'Standing Desk' })
    await expect(desk.getByText('No checklist', { exact: true })).toBeVisible()
    await openFilters(page)
    await expect(page.getByLabel('Filter by progress')).toContainText('Any Progress')
    await page.keyboard.press('Escape')

    await pickFilter(page, 'Filter by progress', 'In progress')
    await expect(page).toHaveURL(/[?&]checklistState=open/)
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Standing Desk', exact: true })).toHaveCount(0)
    await pickFilter(page, 'Filter by progress', 'Any Progress')

    // Descending: In progress (open) before the No checklist rows, the
    // enum's order rather than the alphabet's.
    await page.getByRole('button', { name: 'Progress' }).click()
    await page.getByRole('button', { name: 'Progress' }).click()
    await expect(page.getByRole('columnheader', { name: 'Progress' })).toHaveAttribute('aria-sort', 'descending')
    await expect(page.getByRole('row').nth(1)).toContainText('Wireless Mouse')
  })

  test('yes/no row toggle: the word and the switch show the value, one switch per row', async ({ page }) => {
    await page.goto('/widgets')
    const mouse = page.getByRole('row').filter({ hasText: 'Wireless Mouse' })
    const pen = page.getByRole('row').filter({ hasText: 'Fountain Pen' })
    await expect(mouse.getByRole('switch', { name: 'In Stock: Wireless Mouse' })).toBeChecked()
    await expect(mouse.getByText('Yes', { exact: true })).toBeVisible()
    await expect(pen.getByRole('switch', { name: 'In Stock: Fountain Pen' })).not.toBeChecked()
    await expect(pen.getByText('No', { exact: true })).toBeVisible()
    // A switch acts at once; a checkbox would read as "select this row".
    await expect(page.getByRole('table').getByRole('checkbox')).toHaveCount(0)
    await expect(page.getByRole('table').getByRole('switch')).toHaveCount(4)
  })

  test('yes/no row toggle: flipping saves without opening the form', async ({ page }) => {
    await page.goto('/widgets')
    const pen = page.getByRole('switch', { name: 'In Stock: Fountain Pen' })
    await expect(pen).not.toBeChecked()
    await pen.click()
    await expect(pen).toBeChecked()
    await expect(page).toHaveURL(/\/widgets$/)

    // Saved on the server (the mocks), not just on screen: the view agrees.
    await page.getByRole('link', { name: 'Fountain Pen' }).click()
    await expect(page).toHaveURL('/widgets/3')
    // Exact: for a moment after the URL changes, the table's own switches
    // ("In stock: <row>") can still be on screen.
    await expect(page.getByRole('switch', { name: 'In Stock', exact: true })).toBeChecked()
  })

  test('yes/no row toggle: works from the keyboard', async ({ page }) => {
    await page.goto('/widgets')
    const pen = page.getByRole('switch', { name: 'In Stock: Fountain Pen' })
    await pen.focus()
    await page.keyboard.press('Space')
    await expect(pen).toBeChecked()
  })

  test('yes/no row toggle: a failed save puts the switch back and says so', async ({ page }) => {
    await page.goto('/widgets')
    const pen = page.getByRole('switch', { name: 'In Stock: Fountain Pen' })
    await expect(pen).not.toBeChecked()
    await waitForMswReady(page)
    await page.evaluate(() => {
      const { worker, http, HttpResponse } = window.__msw
      worker.use(http.patch('*/api/widgets/3', () => HttpResponse.json({ detail: 'Database is down' }, { status: 500 })))
    })
    await pen.click()

    await expect(page.getByText("Couldn't update Fountain Pen: Database is down")).toBeVisible()
    await expect(pen).not.toBeChecked()
  })

  test('the first column stays pinned when the table scrolls horizontally', async ({ page }) => {
    // A sticky column can render perfectly and still not stick (an
    // overflow-hidden ancestor, a stray position: relative) with nothing in
    // the DOM to show it — so this checks actual scroll behaviour, not the
    // presence of the sticky classes. A narrow viewport guarantees the
    // table overflows regardless of how wide any one column renders.
    await page.setViewportSize({ width: 800, height: 720 })
    await page.goto('/widgets')
    const nameCell = page.getByRole('cell', { name: 'Wireless Mouse', exact: true })
    await expect(nameCell).toBeVisible()

    const container = page.locator('[data-slot="table-container"]')
    const before = await nameCell.boundingBox()
    const scrollLeft = await container.evaluate((el) => {
      el.scrollLeft = el.scrollWidth
      return el.scrollLeft
    })
    const after = await nameCell.boundingBox()

    // Proves the table actually overflows here — otherwise scrollLeft stays
    // 0 and the position check below passes trivially.
    expect(scrollLeft).toBeGreaterThan(0)
    expect(before).not.toBeNull()
    expect(after).not.toBeNull()
    expect(after!.x).toBeCloseTo(before!.x, 0)
  })

  // a pinned first column sized to a long title was wider than
  // a phone's scroll area, so every other column scrolled underneath it
  // and none could ever be seen.
  test('on a phone a long pinned first column leaves room to scroll the others into view', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await forceWidgetsListOverride(page, {
      body: {
        items: [
          {
            id: 1,
            name: 'An adjustable standing desk with a solid oak top and twin motors',
            categoryId: 1,
            status: 'active',
            availableFrom: '2026-01-15T00:00:00Z',
            assigneeEmail: 'alice@example.com',
            price: '24.99',
            description: '',
            tags: ['fragile'],
            inStock: true,
            extraCategoryIds: [],
            checklist: [],
            pairings: [],
            checklistState: 'none',
          },
        ],
        total: 1,
      },
    })
    await page.goto('/widgets')
    const container = page.locator('[data-slot="table-container"]')
    const pinned = page.locator('thead th').first()
    const status = page.getByRole('columnheader', { name: 'Status' })
    await expect(status).toBeAttached()

    const area = (await container.boundingBox())!
    expect((await pinned.boundingBox())!.width).toBeLessThanOrEqual(area.width / 2)

    // Scroll Status to just right of the pinned column: its centre is then
    // in sight, not under the pinned cell (nor the pinned last column).
    await container.evaluate((element, width) => {
      const header = [...element.querySelectorAll('th')].find((th) => th.textContent?.trim() === 'Status')!
      element.scrollLeft = header.offsetLeft - width
    }, (await pinned.boundingBox())!.width)
    const [first, last, target] = [
      (await pinned.boundingBox())!,
      (await page.locator('thead th').last().boundingBox())!,
      (await status.boundingBox())!,
    ]
    const centre = target.x + target.width / 2
    expect(centre).toBeGreaterThan(first.x + first.width)
    expect(centre).toBeLessThan(last.x)
  })

  test('a narrow window scrolls the table, not the whole page', async ({ page }) => {
    // Without min-w-0 on <SidebarInset> (app-shell.tsx) the page grows to
    // the table's width: the table's own scroll container never overflows,
    // and its right edge — with any right-pinned column — sits off-screen.
    await page.setViewportSize({ width: 800, height: 720 })
    await page.goto('/widgets')
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()

    const pageOverflows = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    const tableOverflows = await page
      .locator('[data-slot="table-container"]')
      .evaluate((el) => el.scrollWidth > el.clientWidth)

    expect(pageOverflows).toBe(false)
    expect(tableOverflows).toBe(true)
  })

  test('the last column (the In Stock switch) stays pinned to the right edge, opaque, when scrolled', async ({
    page,
  }) => {
    // The mirror of the test above. At the left edge, before scrolling, a
    // right-pinned column already sits at the viewport's right edge rather
    // than off-screen — so it must also not move once scrolled fully right.
    await page.setViewportSize({ width: 800, height: 720 })
    await page.goto('/widgets')
    const toggle = page.getByRole('switch', { name: 'In Stock: Wireless Mouse' })
    await expect(toggle).toBeInViewport()

    const container = page.locator('[data-slot="table-container"]')
    const before = await toggle.boundingBox()
    const scrollLeft = await container.evaluate((el) => {
      el.scrollLeft = el.scrollWidth
      return el.scrollLeft
    })
    const after = await toggle.boundingBox()

    expect(scrollLeft).toBeGreaterThan(0)
    expect(before).not.toBeNull()
    expect(after).not.toBeNull()
    expect(after!.x).toBeCloseTo(before!.x, 0)

    // Opaque on every row, striped or not, so scrolled columns can't bleed
    // through. Alpha is the "/ A" of Tailwind v4's oklch(L C H / A), or the
    // fourth value of rgba() — which is how a cell with no background at
    // all serializes: rgba(0, 0, 0, 0).
    const alphas = await page.locator('tbody tr td:last-child').evaluateAll((cells) =>
      cells.map((cell) => {
        const color = getComputedStyle(cell).backgroundColor
        const alpha = color.match(/\/\s*([\d.]+)\s*\)$/) ?? color.match(/^rgba\(.*,\s*([\d.]+)\)$/)
        return alpha ? parseFloat(alpha[1]) : 1
      }),
    )
    expect(alphas.length).toBeGreaterThan(1)
    for (const alpha of alphas) expect(alpha).toBe(1)
  })

  // The whole row lights on hover (the list page standard): every
  // cell, both pinned ones included, in one solid tint, the same on every
  // row, with a bar on the first cell only.
  // Dark only: the app's palette (src/main.tsx) forces it.
  for (const colorScheme of ['dark'] as const) {
    test(`hovering lights every cell of the row, pinned ones included, with a bar at its start (${colorScheme})`, async ({
      page,
      isMobile,
    }) => {
      // Hover is a pointer affordance; a touch device has no hover state.
      test.skip(!!isMobile, 'no hover on a touch device')
      await page.emulateMedia({ colorScheme })
      await page.setViewportSize({ width: 800, height: 720 })
      await page.goto('/widgets')
      await expect(page.locator('html')).toHaveClass(colorScheme)
      await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()

      const styles = (rowIndex: number) =>
        page
          .locator('tbody tr')
          .nth(rowIndex)
          .locator('td')
          .evaluateAll((cells) => cells.map((cell) => ({ background: getComputedStyle(cell).backgroundColor, boxShadow: getComputedStyle(cell).boxShadow })))
      const read = async (rowIndex: number) => {
        const idle = await styles(rowIndex)
        await page.locator('tbody tr').nth(rowIndex).getByRole('cell').nth(1).hover()
        return { idle, hovered: await styles(rowIndex) }
      }

      const rows = [await read(0), await read(1)]
      for (const { idle, hovered } of rows) {
        const tint = hovered[0].background
        // Every cell in the one tint, and it changed from rest...
        expect(hovered.map((cell) => cell.background)).toEqual(hovered.map(() => tint))
        expect(tint).not.toBe(idle[0].background)
        // ...opaque, so scrolled columns can't bleed through the pinned ones...
        expect(tint).not.toMatch(/\/\s*[\d.]+\s*\)$|^rgba\(.*,\s*[\d.]+\)$/)
        // ...and the bar on the first cell, none on the pinned last.
        expect(hovered[0].boxShadow).toContain('inset')
        expect(hovered.at(-1)!.boxShadow).toBe('none')
      }
      // The same on either side of where a stripe would fall.
      expect(rows[1].hovered[0].background).toBe(rows[0].hovered[0].background)
    })
  }

  // No zebra stripes on lists: rows are told apart by the line under
  // each, and the pinned columns (opaque) match the row.
  // Dark only: the app's palette (src/main.tsx) forces it.
  for (const colorScheme of ['dark'] as const) {
    test(`rows carry no stripe, and the pinned columns match them (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.setViewportSize({ width: 800, height: 720 })
      await page.goto('/widgets')
      await expect(page.locator('html')).toHaveClass(colorScheme)
      await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()

      // Each cell as seen: its background over its row's, over the page's,
      // flattened to sRGB through a canvas (the browser's own compositing).
      const seen = (rowIndex: number) =>
        page.locator('tbody tr').nth(rowIndex).locator('td').evaluateAll((cells) => {
          const canvas = document.createElement('canvas')
          canvas.width = canvas.height = 1
          const ctx = canvas.getContext('2d', { willReadFrequently: true })!
          const page = getComputedStyle(document.body).backgroundColor
          return cells.map((cell) => {
            ctx.clearRect(0, 0, 1, 1)
            for (const colour of [page, getComputedStyle(cell.parentElement!).backgroundColor, getComputedStyle(cell).backgroundColor]) {
              ctx.fillStyle = colour
              ctx.fillRect(0, 0, 1, 1)
            }
            return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3))
          })
        })
      const close = (a: number[], b: number[]) => a.every((value, index) => Math.abs(value - b[index]) <= 1)

      for (const rowIndex of [0, 1]) {
        const cells = await seen(rowIndex)
        const [first, middle, last] = [cells[0], cells[1], cells.at(-1)!]
        expect(close(first, middle), `row ${rowIndex}: pinned first ${first} vs ${middle}`).toBe(true)
        expect(close(last, middle), `row ${rowIndex}: pinned last ${last} vs ${middle}`).toBe(true)
      }
      // The second row looks like the first: no stripe.
      expect(close((await seen(0))[1], (await seen(1))[1])).toBe(true)
      // The line under each row stays.
      expect(await page.locator('tbody tr').first().evaluate((row) => getComputedStyle(row).borderBottomWidth)).toBe('1px')
      // Still opaque, so scrolled columns can't show through.
      const pinned = await page.locator('tbody tr').nth(1).locator('td').first().evaluate((el) => getComputedStyle(el).backgroundColor)
      expect(pinned).not.toMatch(/\/\s*[\d.]+\s*\)$|^rgba\(.*,\s*0\)$/)
    })
  }

  test('a bottom scrollbar stays reachable without scrolling past every row, and mirrors the real one', async ({
    page,
  }) => {
    // The container's own scrollbar sits directly under the last row, which
    // on a full page is off-screen until you have already scrolled past
    // every row. This second bar is stuck to the viewport bottom and stays
    // in sync with the container in both directions.
    await page.setViewportSize({ width: 800, height: 720 })
    await page.goto('/widgets')
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()

    const bar = page.locator('[data-slot="bottom-scrollbar"]')
    await expect(bar).toBeVisible()
    const container = page.locator('[data-slot="table-container"]')

    const barScrollLeft = await bar.evaluate((el) => {
      el.scrollLeft = el.scrollWidth
      return el.scrollLeft
    })
    expect(barScrollLeft).toBeGreaterThan(0)
    await expect.poll(() => container.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)

    await container.evaluate((el) => {
      el.scrollLeft = 0
    })
    await expect.poll(() => bar.evaluate((el) => el.scrollLeft)).toBe(0)

    // The container's native scrollbar is hidden now that the sticky bar is
    // the visible one — it stays fully functional (this test just scrolled
    // it by script), so there is exactly one visible scrollbar.
    const scrollbarWidth = await container.evaluate((el) => getComputedStyle(el).scrollbarWidth)
    expect(scrollbarWidth).toBe('none')
  })

  test('the sparse fixture renders every empty optional field, on both screens', async ({
    page,
  }) => {
    // Guards the convention itself, not just this row. "Blank Slate" has
    // every optional field empty at once (src/mocks/data.ts); without such
    // a row nothing exercises the empty-value rendering path, which is how
    // a Select once shipped displaying a raw sentinel with verify green.
    await page.goto('/widgets')
    const row = page.getByRole('row').filter({ hasText: 'Blank Slate' })
    await expect(row).toBeVisible()

    // A null assignee, an empty tag list, no extra categories and an empty checklist all render the shared em
    // dash, never a blank cell — a blank reads as a rendering bug.
    // Matched on the <td> with exactly that text: a substring match also
    // catches the wrapping cell of a <span>-wrapped dash, so the count
    // depends on markup rather than on behaviour.
    await expect(row.locator('td').filter({ hasText: /^—$/ })).toHaveCount(4)

    // And the form shows empty controls rather than placeholder values.
    await page.goto('/widgets/4/edit')
    await expect(page.getByRole('heading', { name: 'Edit Widget' })).toBeVisible()
    await expect(page.locator('#widget-assignee')).toHaveValue('')
  })

  test('success: the default MSW data renders in the table', async ({ page }) => {
    await page.goto('/widgets')
    await expect(page.getByRole('cell', { name: 'Wireless Mouse', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Standing Desk', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Fountain Pen', exact: true })).toBeVisible()
    await expect(page.getByText('1–4 of 4')).toBeVisible()
  })
})
