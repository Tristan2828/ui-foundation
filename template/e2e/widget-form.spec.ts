import type { Page } from '@playwright/test'
import { expect, test } from '@tristan2828/ui-foundation/testing'

// For an override registered *after* the page has already loaded: see
// e2e/widgets-table.spec.ts's waitForMswReady for why this wait is needed.
async function waitForMswReady(page: Page) {
  await page.waitForFunction(() => window.__msw !== undefined)
}

// A value on the widget's view, where every save lands: the <dd> beside
// its exact label.
function fieldValue(page: Page, label: string) {
  return page
    .locator('dl > div')
    .filter({ has: page.locator('dt').getByText(label, { exact: true }) })
    .locator('dd')
}

async function pickCategory(page: Page, name: string) {
  await page.locator('#widget-category').click()
  await page.getByRole('option', { name }).click()
}

// Available From is a DateField: a box to type the day in, its calendar on
// a button, with quick picks over the calendar (a day ahead).
const availableFromField = (page: Page) =>
  page.locator('[data-slot="date-field"]').filter({ has: page.locator('#widget-available-from') })
const quickPicks = (page: Page) =>
  page.locator('[data-slot="date-field-calendar"]').getByRole('group', { name: 'Quick Picks' })

async function pickAvailableFromDate(page: Page) {
  await availableFromField(page).getByRole('button', { name: 'Open Calendar' }).click()
  // Today's quick pick is there whatever day the suite runs on: no
  // hardcoded date going stale.
  await quickPicks(page).getByRole('button', { name: /^Today,/ }).click()
  // The focus comes back to the box once the calendar has closed: wait for
  // it, or it lands after the next field has been reached.
  await expect(page.locator('#widget-available-from')).toBeFocused()
}

// Multi choice: open the chips input and pick an option; Escape closes the
// list, which stays open between picks in multiple mode.
// Multi reference: type to search the server, pick the match, close the
// list. The search is the server's (GET /widget-categories?search=...).
async function pickExtraCategory(page: Page, search: string, name: string) {
  await page.locator('#widget-extra-categories').fill(search)
  await page.getByRole('option', { name, exact: true }).click()
  await page.keyboard.press('Escape')
}

// Multi choice: options and chips show each tag's label (WIDGET_TAG_LABELS),
// never its wire value.
async function pickTag(page: Page, name: string) {
  await page.locator('#widget-tags').click()
  await page.getByRole('option', { name, exact: true }).click()
  await page.keyboard.press('Escape')
}

// Every required field, so Add sends the widget.
async function fillRequired(page: Page, name: string) {
  await page.locator('#widget-name').fill(name)
  await pickCategory(page, 'Electronics')
  await pickAvailableFromDate(page)
  await page.locator('#widget-price').fill('9.99')
  await page.locator('#widget-description').fill(`${name}, made by a test.`)
}

// The create answers with this status and body, once the page has loaded.
async function answerCreate(page: Page, status: number, body: Record<string, unknown>) {
  await waitForMswReady(page)
  await page.evaluate(
    ([status, body]) => {
      const { worker, http, HttpResponse } = window.__msw
      worker.use(http.post('*/api/widgets', () => HttpResponse.json(body, { status: status as number })))
    },
    [status, body] as const,
  )
}

test.describe('widget form', () => {
  // No loading or not-found state: the form is only for a new widget. A
  // failed save is the bar's Notice, with Try Again, and nothing is lost.
  test('error: a failed save says so in the bar, keeps what was typed, and Try Again sends it', async ({ page }) => {
    await page.goto('/widgets/new')
    await fillRequired(page, 'Retried Widget')
    await answerCreate(page, 500, { detail: 'Database is down' })
    await page.getByRole('button', { name: 'Add Widget' }).click()
    const notice = page.locator('[data-slot=entity-form-bar] [data-slot=notice]')
    await expect(notice).toBeVisible()
    await expect(page.locator('#widget-name')).toHaveValue('Retried Widget')
    await page.evaluate(() => window.__msw.worker.resetHandlers())
    await notice.getByRole('button', { name: 'Try Again' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Retried Widget' })).toBeVisible()
  })

  test('validation: a 422 on submit binds the message to the right field', async ({ page }) => {
    await page.goto('/widgets/new')
    await waitForMswReady(page)

    await page.evaluate(() => {
      const { worker, http, HttpResponse } = window.__msw
      worker.use(
        http.post('*/api/widgets', () =>
          HttpResponse.json(
            {
              detail: [{ loc: ['body', 'price'], msg: 'must be greater than zero', type: 'value_error' }],
            },
            { status: 422 },
          ),
        ),
      )
    })

    await page.locator('#widget-name').fill('Validation Test Widget')
    await pickCategory(page, 'Electronics')
    await pickAvailableFromDate(page)
    await page.locator('#widget-price').fill('19.99')
    await page.locator('#widget-description').fill('Exercises the 422 -> fieldErrors path.')
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page.getByText('must be greater than zero')).toBeVisible()
    // Still on the form — a validation error must not navigate away.
    await expect(page.getByRole('heading', { name: 'New Widget' })).toBeVisible()
  })

  test('success: a valid submission creates the widget and opens its view', async ({
    page,
  }) => {
    await page.goto('/widgets/new')

    await page.locator('#widget-name').fill('Playwright Success Widget')
    await pickCategory(page, 'Furniture')
    await pickAvailableFromDate(page)
    await page.locator('#widget-price').fill('9.99')
    await page.locator('#widget-description').fill('Created by the success e2e test.')
    await pickTag(page, 'Bulky')
    await pickTag(page, 'Seasonal')
    await page.getByRole('button', { name: 'Add Widget' }).click()

    // The new widget's own view (the four seeded widgets are ids 1–4).
    await expect(page).toHaveURL('/widgets/5')
    await expect(page.getByRole('heading', { level: 1, name: 'Playwright Success Widget' })).toBeVisible()
    // The toast's words come from notify.done: the verb, then the name.
    await expect(page.getByText('Added Playwright Success Widget', { exact: true })).toBeVisible()
    await expect(fieldValue(page, 'Tags')).toHaveText('BulkySeasonal')

    // And it's in the table.
    await page.getByRole('main').getByRole('link', { name: 'Widgets', exact: true }).click()
    await expect(page.getByRole('cell', { name: 'Playwright Success Widget', exact: true })).toBeVisible()
  })

  // A day ahead (add-an-entity.md "A date"): quick picks over the
  // calendar, a pick sets the day and closes, and a typed day is read.
  test('Available From: a quick pick sets the day and closes; a typed day is read', async ({ page }) => {
    // Tuesday, Nov 24, 2026, at noon.
    await page.clock.setFixedTime(new Date(2026, 10, 24, 12))
    await page.goto('/widgets/new')
    const date = page.locator('#widget-available-from')
    const calendar = page.locator('[data-slot="date-field-calendar"]')
    await availableFromField(page).getByRole('button', { name: 'Open Calendar' }).click()
    await expect(quickPicks(page).getByRole('button')).toHaveText([
      'Today Tue, Nov 24',
      'Tomorrow Wed, Nov 25',
      'This Weekend Sat, Nov 28',
      'Next Week Mon, Nov 30',
    ])
    await quickPicks(page).getByRole('button', { name: 'Next Week, Mon, Nov 30', exact: true }).click()
    await expect(calendar).toHaveCount(0)
    await expect(date).toBeFocused()
    await expect(date).toHaveValue('Nov 30, 2026')
    // Closed, so the next press is for the field under it.
    await pickTag(page, 'Bulky')
    await expect(date).toHaveValue('Nov 30, 2026')

    await date.fill('12/3')
    await date.press('Tab')
    await expect(date).toHaveValue('Dec 3, 2026')
  })

  test('cancel: leaving a new widget unsaved asks first, then goes back to the list', async ({ page }) => {
    await page.goto('/widgets/new')
    // Nothing typed: nothing asked.
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(page).toHaveURL('/widgets')
    await page.goto('/widgets/new')
    await page.locator('#widget-name').fill('Never Saved')
    await page.getByRole('button', { name: 'Cancel' }).click()
    const prompt = page.getByRole('dialog', { name: 'Discard your changes?' })
    await prompt.getByRole('button', { name: 'Keep Editing' }).click()
    await expect(page.locator('#widget-name')).toHaveValue('Never Saved')
    await page.getByRole('button', { name: 'Cancel' }).click()
    await prompt.getByRole('button', { name: 'Discard' }).click()
    await expect(page).toHaveURL('/widgets')
    await expect(page.getByRole('cell', { name: 'Never Saved', exact: true })).toHaveCount(0)
  })

  test('the form standard: required marked, short fields sharing a row, a refused submit counted', async ({ page }) => {
    await page.goto('/widgets/new')
    // Available From is DateField's box, which takes no aria-required (its asterisk still shows).
    // Status is ChoiceButtons, a group: a role that takes no aria-required.
    for (const id of ['widget-name', 'widget-category', 'widget-price']) {
      await expect(page.locator(`#${id}`)).toHaveAttribute('aria-required', 'true')
    }
    await expect(page.locator('#widget-assignee')).not.toHaveAttribute('aria-required')
    await expect(page.getByText('(optional)')).toHaveCount(0)
    const top = async (id: string) => Math.round((await page.locator(`[data-slot=field]:has(#${id})`).boundingBox())!.y)
    const viewport = page.viewportSize()!
    // A choice shares a row only with another choice: Status alone, then
    // Available From and Price side by side.
    if (viewport.width >= 768) {
      expect(await top('widget-price')).toBe(await top('widget-available-from'))
      expect(await top('widget-available-from')).toBeGreaterThan(await top('widget-status'))
    }

    await page.getByRole('button', { name: 'Add Widget' }).click()
    await expect(page.locator('#widget-name')).toBeFocused()
    await expect(page.locator('[data-slot=entity-form-to-fix]')).toHaveText(/^\d+ to fix$/)
  })

  test('multi choice: picked tags are removable chips, and the picked set is what saves', async ({ page }) => {
    await page.goto('/widgets/new')
    await fillRequired(page, 'Tagged Widget')
    await pickTag(page, 'Fragile')
    await pickTag(page, 'Featured')
    await page.getByRole('button', { name: 'Remove Fragile' }).click()
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page).toHaveURL(/\/widgets\/\d+$/)
    await expect(fieldValue(page, 'Tags')).toHaveText('Featured')
  })

  test('multi reference: picks found by searching save, and show by name in the table', async ({ page }) => {
    await page.goto('/widgets/new')
    await page.locator('#widget-name').fill('Linked Widget')
    await pickCategory(page, 'Electronics')
    await pickAvailableFromDate(page)
    await page.locator('#widget-price').fill('3.00')
    await page.locator('#widget-description').fill('Has two extra categories.')
    await pickExtraCategory(page, 'furn', 'Furniture')
    await pickExtraCategory(page, 'stat', 'Stationery')
    await expect(page.getByRole('button', { name: 'Remove Furniture' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove Stationery' })).toBeVisible()
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page).toHaveURL(/\/widgets\/\d+$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Linked Widget' })).toBeVisible()
    await expect(fieldValue(page, 'Extra Categories')).toHaveText('FurnitureStationery')
  })

  test('multi reference: picks keep their names while a search shows other records', async ({ page }) => {
    // Electronics and Stationery picked. Searching "furn" returns only
    // Furniture, so the two chips' names must come from the lookup by id,
    // not from the search results.
    await page.goto('/widgets/new')
    await fillRequired(page, 'Searched Widget')
    await pickExtraCategory(page, 'elec', 'Electronics')
    await pickExtraCategory(page, 'stat', 'Stationery')

    await page.locator('#widget-extra-categories').fill('furn')
    await expect(page.getByRole('option', { name: 'Furniture', exact: true })).toBeVisible()
    await expect(page.getByRole('option', { name: 'Electronics', exact: true })).toHaveCount(0)
    // The open list makes the rest of the form inert, so the chips are
    // matched by their visible text rather than by role.
    const chips = page.locator('[data-slot="combobox-chip"]')
    await expect(chips.filter({ hasText: /^Electronics$/ })).toBeVisible()
    await expect(chips.filter({ hasText: /^Stationery$/ })).toBeVisible()
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Remove Electronics' }).click()
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page).toHaveURL(/\/widgets\/\d+$/)
    await expect(fieldValue(page, 'Extra Categories')).toHaveText('Stationery')
  })

  // Base UI empties a multiple combobox on Escape with its list
  // closed, so a second Escape after a pick would wipe every chip.
  test('multi choice: Escape never clears the picks; Backspace removes one', async ({ page }) => {
    await page.goto('/widgets/new')
    await fillRequired(page, 'Escaped Widget')
    const tags = page.locator('#widget-tags')
    await pickTag(page, 'Fragile')
    await tags.click()
    await page.getByRole('option', { name: 'Featured', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(tags).toHaveAttribute('aria-expanded', 'false')
    // Gone, not fading out: only a closed list's Escape cleared the value.
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Remove Fragile' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove Featured' })).toBeVisible()

    await tags.press('Backspace')
    await expect(page.getByRole('button', { name: 'Remove Featured' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Remove Fragile' })).toBeVisible()
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page).toHaveURL(/\/widgets\/\d+$/)
    await expect(fieldValue(page, 'Tags')).toHaveText('Fragile')
  })

  test('multi reference: Escape never clears the picks; a chip removes one', async ({ page }) => {
    await page.goto('/widgets/new')
    await fillRequired(page, 'Chipped Widget')
    const picker = page.locator('#widget-extra-categories')
    await pickExtraCategory(page, 'elec', 'Electronics')
    await pickExtraCategory(page, 'stat', 'Stationery')
    // Picks Furniture and presses Escape once, closing the list.
    await pickExtraCategory(page, 'furn', 'Furniture')
    await expect(picker).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await picker.press('Escape')
    await picker.press('Escape')
    for (const name of ['Electronics', 'Stationery', 'Furniture']) {
      await expect(page.getByRole('button', { name: `Remove ${name}` })).toBeVisible()
    }

    await page.getByRole('button', { name: 'Remove Electronics' }).click()
    await expect(page.getByRole('button', { name: 'Remove Electronics' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page).toHaveURL(/\/widgets\/\d+$/)
    await expect(fieldValue(page, 'Extra Categories')).toHaveText('FurnitureStationery')
  })

  test('multi reference: Enter before the search answers waits, and never removes a pick', async ({ page }) => {
    // Electronics picked. The list opens on every category, Electronics
    // (already picked) highlighted. Typing "furn" starts a slow search:
    // until it answers, the list still shows that old list, and Enter
    // there would unpick Electronics.
    await page.goto('/widgets/new')
    await pickExtraCategory(page, 'elec', 'Electronics')
    await expect(page.getByRole('button', { name: 'Remove Electronics' })).toBeVisible()
    await waitForMswReady(page)
    await page.evaluate(() => {
      const { worker, http, delay } = window.__msw
      worker.use(
        http.get('*/api/widget-categories', async ({ request }) => {
          if (new URL(request.url).searchParams.get('search')) await delay(800)
        }),
      )
    })
    await page.locator('#widget-extra-categories').click()
    await expect(page.getByRole('option')).toHaveCount(3)
    await page.keyboard.type('furn')
    await expect(page.getByRole('listbox')).toHaveAttribute('aria-busy', 'true')
    await page.keyboard.press('Enter')
    // Nothing picked or unpicked while it searched (chips by text: the open
    // list makes the rest of the form inert).
    const chips = page.locator('[data-slot="combobox-chip"]')
    await expect(chips.filter({ hasText: /^Electronics$/ })).toBeVisible()
    await expect(chips.filter({ hasText: /^Furniture$/ })).toHaveCount(0)

    // Once it answers, its first match is highlighted and Enter picks it.
    const furniture = page.getByRole('option', { name: 'Furniture', exact: true })
    await expect(page.getByRole('option')).toHaveCount(1)
    await expect(furniture).toHaveAttribute('data-highlighted', '')
    await expect(page.getByRole('listbox')).not.toHaveAttribute('aria-busy', 'true')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Remove Furniture' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove Electronics' })).toBeVisible()
  })

  test('multi reference: a 422 on the field binds to it', async ({ page }) => {
    await page.goto('/widgets/new')
    await fillRequired(page, 'Refused Widget')
    await pickExtraCategory(page, 'stat', 'Stationery')
    await answerCreate(page, 422, {
      detail: [{ loc: ['body', 'extraCategoryIds'], msg: 'unknown category ids: [99]', type: 'value_error.foreign_key' }],
    })
    await page.getByRole('button', { name: 'Add Widget' }).click()
    await expect(page.getByText('unknown category ids: [99]')).toBeVisible()
    await expect(page.locator('#widget-extra-categories')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('heading', { name: 'New Widget' })).toBeVisible()
  })

  test('sub-records: add, tick, reorder and remove, and the list saves in order', async ({ page }) => {
    await page.goto('/widgets/new')
    await fillRequired(page, 'Listed Widget')
    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    // The new row's text box takes focus, ready to type.
    await expect(page.getByLabel('Item 1 text')).toBeFocused()
    await page.keyboard.type('Charge the battery')
    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    await page.keyboard.type('Pair the receiver')
    // The first row can't move up, the last can't move down.
    await expect(page.getByRole('button', { name: 'Move item 1 up' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Move item 2 down' })).toBeDisabled()

    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    await page.keyboard.type('Test the scroll wheel')
    await page.getByLabel('Item 3 done').click()
    await page.getByRole('button', { name: 'Move item 3 up' }).click()
    await expect(page.getByLabel('Item 2 text')).toHaveValue('Test the scroll wheel')
    await page.getByRole('button', { name: 'Remove item 1' }).click()
    await expect(page.getByLabel('Item 1 text')).toHaveValue('Test the scroll wheel')
    await page.getByRole('button', { name: 'Add Widget' }).click()

    // The view shows the saved list in its order.
    await expect(page).toHaveURL(/\/widgets\/\d+$/)
    const checklist = page.getByRole('region', { name: 'Checklist' })
    await expect(checklist.getByText('1/2 done', { exact: true })).toBeVisible()
    await expect(checklist.getByRole('listitem')).toHaveText(['Test the scroll wheel', 'Pair the receiver'])
    await expect(checklist.getByRole('checkbox', { name: 'Done: Test the scroll wheel' })).toBeChecked()
  })

  test('computed field: never on the form, and worked out by the server on save', async ({ page }) => {
    await page.goto('/widgets/new')
    await expect(page.getByText('Progress')).toHaveCount(0)
    await fillRequired(page, 'Finished Widget')
    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    await page.keyboard.type('The only step')
    await page.getByLabel('Item 1 done').click()
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page).toHaveURL(/\/widgets\/\d+$/)
    const header = page.locator('header').filter({ has: page.getByRole('heading', { level: 1 }) })
    await expect(header.getByText('Complete', { exact: true })).toBeVisible()
  })

  test('sub-records: an empty list says so, and a blank item is caught on its own row', async ({ page }) => {
    await page.goto('/widgets/new')
    await expect(page.getByText('No items yet.')).toBeVisible()
    await page.getByRole('button', { name: 'Add Item' }).click()
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page.getByText('Write something or remove the item')).toBeVisible()
    await expect(page.getByLabel('Item 1 text')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('heading', { name: 'New Widget' })).toBeVisible()
  })

  test('sub-records: a server 422 inside one item binds to that row', async ({ page }) => {
    await page.goto('/widgets/new')
    await fillRequired(page, 'Stepped Widget')
    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    await page.keyboard.type('Charge the battery')
    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    await page.keyboard.type('Pair the receiver')
    await answerCreate(page, 422, {
      detail: [{ loc: ['body', 'checklist', 1, 'text'], msg: 'That step is not allowed', type: 'value_error' }],
    })
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page.getByText('That step is not allowed')).toBeVisible()
    await expect(page.getByLabel('Item 2 text')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByLabel('Item 1 text')).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('sub-records with a reference: each row searches on its own, and picks save by id', async ({ page }) => {
    await page.goto('/widgets/new')
    await fillRequired(page, 'Paired Widget')
    await page.getByRole('button', { name: 'Add pairing', exact: true }).click()
    await page.getByRole('combobox', { name: 'Pairing 1 category' }).fill('stat')
    await page.getByRole('option', { name: 'Stationery' }).click()
    await page.getByLabel('Pairing 1 note').fill('Desk sets')
    await page.getByRole('button', { name: 'Add pairing', exact: true }).click()
    // Each row has its own search: this one finds Electronics alone.
    const picker = page.getByRole('combobox', { name: 'Pairing 2 category' })
    await picker.fill('elec')
    await page.getByRole('option', { name: 'Electronics' }).click()
    await expect(picker).toHaveValue('Electronics')
    await expect(page.getByRole('combobox', { name: 'Pairing 1 category' })).toHaveValue('Stationery')
    await page.getByLabel('Pairing 2 note').fill('  Gift sets  ')
    await page.getByRole('button', { name: 'Add Widget' }).click()

    // The view shows each item's name and its trimmed note.
    await expect(page).toHaveURL(/\/widgets\/\d+$/)
    const pairings = page.getByRole('region', { name: 'Pairings' })
    await expect(pairings.getByRole('listitem')).toHaveText(['Stationery · Desk sets', 'Electronics · Gift sets'])
  })

  test('sub-records with a reference: a row with no pick is caught on its own row', async ({ page }) => {
    await page.goto('/widgets/new')
    await expect(page.getByText('No pairings yet.')).toBeVisible()
    await page.getByRole('button', { name: 'Add pairing', exact: true }).click()
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page.getByText('Pick a category or remove the pairing')).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Pairing 1 category' })).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('heading', { name: 'New Widget' })).toBeVisible()
  })

  test("sub-records with a reference: a server 422 on one item's reference binds to that row's picker", async ({
    page,
  }) => {
    await page.goto('/widgets/new')
    await fillRequired(page, 'Misplaced Widget')
    for (const [row, search, name] of [[1, 'stat', 'Stationery'], [2, 'furn', 'Furniture']] as const) {
      await page.getByRole('button', { name: 'Add pairing', exact: true }).click()
      await page.getByRole('combobox', { name: `Pairing ${row} category` }).fill(search)
      await page.getByRole('option', { name }).click()
    }
    await answerCreate(page, 422, {
      detail: [{ loc: ['body', 'pairings', 1, 'categoryId'], msg: 'Category not found', type: 'value_error.foreign_key' }],
    })
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page.getByText('Category not found')).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Pairing 2 category' })).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('combobox', { name: 'Pairing 1 category' })).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('yes/no: a new widget starts in stock, and the switch state is what saves', async ({ page }) => {
    await page.goto('/widgets/new')
    const inStock = page.getByRole('switch', { name: 'In Stock' })
    // The default the API also applies: on.
    await expect(inStock).toBeChecked()

    // Clicking the label toggles it too: the label is wired to the switch.
    await page.getByText('In Stock', { exact: true }).click()
    await expect(inStock).not.toBeChecked()

    await page.locator('#widget-name').fill('Out Of Stock Widget')
    await pickCategory(page, 'Furniture')
    await pickAvailableFromDate(page)
    await page.locator('#widget-price').fill('5.00')
    await page.locator('#widget-description').fill('Saved with the switch off.')
    await page.getByRole('button', { name: 'Add Widget' }).click()

    await expect(page).toHaveURL(/\/widgets\/\d+$/)
    await expect(page.getByRole('switch', { name: 'In Stock' })).not.toBeChecked()
    await page.getByRole('main').getByRole('link', { name: 'Widgets', exact: true }).click()
    await expect(page.getByRole('switch', { name: 'In Stock: Out Of Stock Widget' })).not.toBeChecked()
  })

})
