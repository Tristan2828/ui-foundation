import type { Page } from '@playwright/test'
import {
  expect,
  forceMswOverride,
  test,
  type MswOverride,
  type MswOverrideOptions,
} from '@tristan2828/ui-foundation/testing'

// Forces widget id 2's (Standing Desk) *first* GET, before the page's own
// scripts run — see e2e/widgets-table.spec.ts for why this can't be a
// post-navigation worker.use() call for a first-load state.
function forceWidgetGetOverride(
  page: Page,
  override: Pick<MswOverride, 'status' | 'body'>,
  options?: MswOverrideOptions,
) {
  return forceMswOverride(page, { method: 'get', path: '*/api/widgets/2', ...override }, options)
}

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

test.describe('widget form', () => {
  test('loading: editing shows a skeleton before the widget loads', async ({ page }) => {
    // Held until released, not delayed: see e2e/widgets-table.spec.ts.
    const widget = await forceWidgetGetOverride(page, {
      body: {
        id: 2,
        name: 'Standing Desk',
        categoryId: 2,
        status: 'draft',
        availableFrom: '2026-03-01T00:00:00Z',
        assigneeEmail: null,
        price: '349.00',
        description: 'Electric height-adjustable desk, 120x60cm top.',
      },
    }, { hold: true })
    await page.goto('/widgets/2/edit')
    await expect(page.locator('[data-state="loading"]')).toBeVisible()
    await widget.release()
    await expect(page.getByRole('heading', { name: 'Edit Widget' })).toBeVisible()
    await expect(page.locator('#widget-name')).toHaveValue('Standing Desk')
  })

  test('empty: a null assignee renders as an empty field, not a placeholder value', async ({
    page,
  }) => {
    // Standing Desk (id 2) has assigneeEmail: null in the default mock data
    // — openapi.yaml's own comment names this the nullable field's
    // "empty-state display" forcing case (see src/routes/widgets/widget-schema.ts).
    await page.goto('/widgets/2/edit')
    await expect(page.getByRole('heading', { name: 'Edit Widget' })).toBeVisible()
    await expect(page.locator('#widget-assignee')).toHaveValue('')
  })

  test('error: a 404 shows the error state instead of a broken form', async ({ page }) => {
    await forceWidgetGetOverride(page, { status: 404, body: { detail: 'Widget 2 not found' } })
    await page.goto('/widgets/2/edit')
    await expect(page.getByText('Not found', { exact: true })).toBeVisible()
    await expect(page.getByText('Widget 2 not found')).toBeVisible()
  })

  // A description the editor's merge refuses an edit in (a `1)` list right
  // before a `10.` one): the edit can't be saved as it stands, so the form
  // says so on the field and Save sends nothing, rather than the old text
  // with "Saved Standing Desk".
  test('refused: an edit the description editor cannot save is the field’s error, and Save sends nothing', async ({ page }) => {
    await forceWidgetGetOverride(page, {
      body: {
        id: 2,
        name: 'Standing Desk',
        categoryId: 2,
        status: 'draft',
        availableFrom: '2026-03-01T00:00:00Z',
        assigneeEmail: null,
        price: '349.00',
        description: '1) a\n2) b\n10. ten\n11. eleven\n\nTail paragraph.\n',
        tags: ['bulky', 'featured'],
        inStock: true,
        extraCategoryIds: [1, 3],
        checklist: [],
        pairings: [],
        checklistState: 'none',
      },
    })
    const patches: string[] = []
    page.on('request', (request) => {
      if (request.method() === 'PATCH' && /\/api\/widgets\/2$/.test(request.url())) patches.push(request.postData() ?? '')
    })
    await page.goto('/widgets/2/edit')
    const box = page.getByRole('textbox', { name: 'Description' })
    await expect(box.locator('li')).toHaveCount(4)
    await box.locator('li').first().click()
    await page.waitForTimeout(100)
    await page.keyboard.press('End')
    await page.keyboard.type(' EDIT ONE')
    const field = page.locator('[data-slot=field]').filter({ has: page.locator('#widget-description-label') })
    await expect(field.getByText(/can't be saved/)).toBeVisible()
    await expect(box).toHaveAttribute('aria-invalid', 'true')

    await page.getByRole('button', { name: 'Save Changes' }).click()
    await expect(page.getByRole('heading', { name: 'Edit Widget' })).toBeVisible()
    await expect(field.getByText(/can't be saved/)).toBeVisible()
    await page.waitForTimeout(500)
    expect(patches).toEqual([])

    // Negative control: undo the refused edit and Save goes through, with
    // the edit the merge takes.
    for (let i = 0; i < ' EDIT ONE'.length; i++) await page.keyboard.press('Backspace')
    await expect(field.getByText(/can't be saved/)).toHaveCount(0)
    await box.getByText('Tail paragraph.').click()
    await page.waitForTimeout(100)
    await page.keyboard.press('End')
    await page.keyboard.type(' EDIT TWO')
    await page.getByRole('button', { name: 'Save Changes' }).click()
    await expect(page).toHaveURL('/widgets/2')
    expect(patches).toHaveLength(1)
    expect(patches[0]).toContain('Tail paragraph. EDIT TWO')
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

  test('multi choice: existing tags are removable chips, and the edited set is what saves', async ({
    page,
  }) => {
    await page.goto('/widgets/1/edit')
    await expect(page.getByRole('button', { name: 'Remove Fragile' })).toBeVisible()

    await page.getByRole('button', { name: 'Remove Fragile' }).click()
    await pickTag(page, 'Featured')
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(page).toHaveURL('/widgets/1')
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

  test('multi reference: saved picks keep their names while a search shows other records', async ({ page }) => {
    // Standing Desk (id 2) links Electronics and Stationery. Searching
    // "furn" returns only Furniture, so the two chips' names must come from
    // the lookup by id, not from the search results.
    await page.goto('/widgets/2/edit')
    await expect(page.getByRole('button', { name: 'Remove Electronics' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove Stationery' })).toBeVisible()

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
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(page).toHaveURL('/widgets/2')
    await expect(fieldValue(page, 'Extra Categories')).toHaveText('Stationery')
  })

  // Base UI empties a multiple combobox on Escape with its list
  // closed, so a second Escape after a pick would wipe every chip.
  test('multi choice: Escape never clears the picks; Backspace removes one', async ({ page }) => {
    await page.goto('/widgets/1/edit')
    const tags = page.locator('#widget-tags')
    await expect(page.getByRole('button', { name: 'Remove Fragile' })).toBeVisible()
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
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(page).toHaveURL('/widgets/1')
    await expect(fieldValue(page, 'Tags')).toHaveText('Fragile')
  })

  test('multi reference: Escape never clears the picks; a chip removes one', async ({ page }) => {
    // Standing Desk (id 2) links Electronics and Stationery.
    await page.goto('/widgets/2/edit')
    const picker = page.locator('#widget-extra-categories')
    await expect(page.getByRole('button', { name: 'Remove Electronics' })).toBeVisible()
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
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(page).toHaveURL('/widgets/2')
    await expect(fieldValue(page, 'Extra Categories')).toHaveText('FurnitureStationery')
  })

  test('multi reference: Enter before the search answers waits, and never removes a pick', async ({ page }) => {
    // Standing Desk (id 2) has Electronics and Stationery. The list opens
    // on every category, Electronics (already picked) highlighted. Typing
    // "furn" starts a slow search: until it answers, the list still shows
    // that old list, and Enter there would unpick Electronics.
    await page.goto('/widgets/2/edit')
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
    await expect(page.getByRole('button', { name: 'Remove Stationery' })).toBeVisible()
  })

  test('multi reference: a 422 on the field binds to it', async ({ page }) => {
    await page.goto('/widgets/1/edit')
    await expect(page.getByRole('button', { name: 'Remove Stationery' })).toBeVisible()
    await waitForMswReady(page)
    await page.evaluate(() => {
      const { worker, http, HttpResponse } = window.__msw
      worker.use(
        http.patch('*/api/widgets/1', () =>
          HttpResponse.json(
            { detail: [{ loc: ['body', 'extraCategoryIds'], msg: 'unknown category ids: [99]', type: 'value_error.foreign_key' }] },
            { status: 422 },
          ),
        ),
      )
    })
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByText('unknown category ids: [99]')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Edit Widget' })).toBeVisible()
  })

  test('sub-records: a saved checklist loads in order, and add, tick, reorder and remove all save', async ({
    page,
  }) => {
    // Wireless Mouse (id 1): "Charge the battery" (done), "Pair the receiver".
    await page.goto('/widgets/1/edit')
    await expect(page.getByLabel('Item 1 text')).toHaveValue('Charge the battery')
    await expect(page.getByLabel('Item 1 done')).toBeChecked()
    await expect(page.getByLabel('Item 2 text')).toHaveValue('Pair the receiver')
    await expect(page.getByLabel('Item 2 done')).not.toBeChecked()
    // The first row can't move up, the last can't move down.
    await expect(page.getByRole('button', { name: 'Move item 1 up' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Move item 2 down' })).toBeDisabled()

    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    // The new row's text box takes focus, ready to type.
    await expect(page.getByLabel('Item 3 text')).toBeFocused()
    await page.keyboard.type('Test the scroll wheel')
    await page.getByLabel('Item 3 done').click()
    await page.getByRole('button', { name: 'Move item 3 up' }).click()
    await expect(page.getByLabel('Item 2 text')).toHaveValue('Test the scroll wheel')
    await page.getByRole('button', { name: 'Remove item 1' }).click()
    await expect(page.getByLabel('Item 1 text')).toHaveValue('Test the scroll wheel')
    await page.getByRole('button', { name: 'Save changes' }).click()

    // The view shows the saved list in its new order.
    await expect(page).toHaveURL('/widgets/1')
    const checklist = page.getByRole('region', { name: 'Checklist' })
    await expect(checklist.getByText('1/2 done', { exact: true })).toBeVisible()
    await expect(checklist.getByRole('listitem')).toHaveText(['Test the scroll wheel', 'Pair the receiver'])
    await expect(checklist.getByRole('checkbox', { name: 'Done: Test the scroll wheel' })).toBeChecked()

    // Reopening shows the saved order. Through the view's Edit button, not
    // page.goto: a full load restarts the mocks with their seed data.
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await expect(page.getByLabel('Item 1 text')).toHaveValue('Test the scroll wheel')
    await expect(page.getByLabel('Item 1 done')).toBeChecked()
    await expect(page.getByLabel('Item 2 text')).toHaveValue('Pair the receiver')
    await expect(page.getByLabel('Item 3 text')).toHaveCount(0)
  })

  test('computed field: never on the form, and recomputed by the server after a save', async ({ page }) => {
    await page.goto('/widgets/1/edit')
    await expect(page.getByText('In progress')).toHaveCount(0)
    // Ticking the last open item makes the whole checklist complete.
    await page.getByLabel('Item 2 done').click()
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(page).toHaveURL('/widgets/1')
    const header = page.locator('header').filter({ has: page.getByRole('heading', { level: 1 }) })
    await expect(header.getByText('Complete', { exact: true })).toBeVisible()
  })

  test('sub-records: an empty list says so, and a blank item is caught on its own row', async ({ page }) => {
    await page.goto('/widgets/2/edit')
    await expect(page.getByText('No items yet.')).toBeVisible()
    await page.getByRole('button', { name: 'Add Item' }).click()
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(page.getByText('Write something or remove the item')).toBeVisible()
    await expect(page.getByLabel('Item 1 text')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('heading', { name: 'Edit Widget' })).toBeVisible()
  })

  test('sub-records: a server 422 inside one item binds to that row', async ({ page }) => {
    await page.goto('/widgets/1/edit')
    await expect(page.getByLabel('Item 2 text')).toHaveValue('Pair the receiver')
    await waitForMswReady(page)
    await page.evaluate(() => {
      const { worker, http, HttpResponse } = window.__msw
      worker.use(
        http.patch('*/api/widgets/1', () =>
          HttpResponse.json(
            { detail: [{ loc: ['body', 'checklist', 1, 'text'], msg: 'That step is not allowed', type: 'value_error' }] },
            { status: 422 },
          ),
        ),
      )
    })
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(page.getByText('That step is not allowed')).toBeVisible()
    await expect(page.getByLabel('Item 2 text')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByLabel('Item 1 text')).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('sub-records with a reference: saved picks load by name, and a pick found by searching saves', async ({
    page,
  }) => {
    // Wireless Mouse (id 1): Stationery (Desk sets), then Furniture.
    await page.goto('/widgets/1/edit')
    await expect(page.getByRole('combobox', { name: 'Pairing 1 category' })).toHaveValue('Stationery')
    await expect(page.getByLabel('Pairing 1 note')).toHaveValue('Desk sets')
    await expect(page.getByRole('combobox', { name: 'Pairing 2 category' })).toHaveValue('Furniture')
    await expect(page.getByLabel('Pairing 2 note')).toHaveValue('')

    await page.getByRole('button', { name: 'Add pairing', exact: true }).click()
    // Each row has its own search: this one finds Electronics alone.
    const picker = page.getByRole('combobox', { name: 'Pairing 3 category' })
    await picker.fill('elec')
    await page.getByRole('option', { name: 'Electronics' }).click()
    await expect(picker).toHaveValue('Electronics')
    await expect(page.getByRole('combobox', { name: 'Pairing 1 category' })).toHaveValue('Stationery')
    await page.getByLabel('Pairing 3 note').fill('  Gift sets  ')
    await page.getByRole('button', { name: 'Remove pairing 2' }).click()
    await page.getByRole('button', { name: 'Save changes' }).click()

    // The view shows each item's name and its trimmed note.
    await expect(page).toHaveURL('/widgets/1')
    const pairings = page.getByRole('region', { name: 'Pairings' })
    await expect(pairings.getByRole('listitem')).toHaveText(['Stationery · Desk sets', 'Electronics · Gift sets'])
  })

  test('sub-records with a reference: a row with no pick is caught on its own row', async ({ page }) => {
    await page.goto('/widgets/2/edit')
    await expect(page.getByText('No pairings yet.')).toBeVisible()
    await page.getByRole('button', { name: 'Add pairing', exact: true }).click()
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(page.getByText('Pick a category or remove the pairing')).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Pairing 1 category' })).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('heading', { name: 'Edit Widget' })).toBeVisible()
  })

  test("sub-records with a reference: a server 422 on one item's reference binds to that row's picker", async ({
    page,
  }) => {
    await page.goto('/widgets/1/edit')
    await expect(page.getByRole('combobox', { name: 'Pairing 2 category' })).toHaveValue('Furniture')
    await waitForMswReady(page)
    await page.evaluate(() => {
      const { worker, http, HttpResponse } = window.__msw
      worker.use(
        http.patch('*/api/widgets/1', () =>
          HttpResponse.json(
            { detail: [{ loc: ['body', 'pairings', 1, 'categoryId'], msg: 'Category not found', type: 'value_error.foreign_key' }] },
            { status: 422 },
          ),
        ),
      )
    })
    await page.getByRole('button', { name: 'Save changes' }).click()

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

  test('yes/no: editing shows the stored value, and turning it on saves', async ({ page }) => {
    // Fountain Pen (id 3) is out of stock in the mocks.
    await page.goto('/widgets/3/edit')
    const inStock = page.getByRole('switch', { name: 'In Stock' })
    await expect(inStock).not.toBeChecked()

    await inStock.click()
    await expect(inStock).toBeChecked()
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(page).toHaveURL('/widgets/3')
    await expect(page.getByRole('switch', { name: 'In Stock' })).toBeChecked()
  })
})

// The edit form sends the version of the widget it opened with
// (useFormVersion; docs/foundation/add-an-entity.md "Saves that don't
// overwrite"): another writer's save in between makes the form's a 409,
// nothing is written, and what was typed stays until Keep Mine or Show
// Saved. The package's own spec (e2e/form-conflict.spec.ts) covers the
// Notice at both widths and axe.
test.describe('widget form: two writers', () => {
  // Another writer saves, straight to the API: this tab's cache doesn't hear of it.
  async function saveElsewhere(page: Page) {
    await waitForMswReady(page)
    await page.evaluate(async () => {
      const widget = await (await fetch('/api/widgets/2')).json()
      await fetch('/api/widgets/2', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Standing Desk Pro', baseUpdatedAt: widget.updatedAt }),
      })
    })
  }
  const storedName = (page: Page) =>
    page.evaluate(async () => ((await (await fetch('/api/widgets/2')).json()) as { name: string }).name)

  async function staleSave(page: Page) {
    const sent: Record<string, unknown>[] = []
    page.on('request', (request) => {
      if (request.method() === 'PATCH' && request.headers()['x-requested-with']) sent.push(request.postDataJSON())
    })
    await page.goto('/widgets/2/edit')
    await expect(page.locator('#widget-name')).toHaveValue('Standing Desk')
    await page.locator('#widget-name').fill('Sit-Stand Desk')
    await saveElsewhere(page)
    await page.getByRole('button', { name: 'Save Changes' }).click()
    const notice = page.locator('[data-slot=entity-form-bar] [data-slot=notice]')
    await expect(notice).toContainText('Changed elsewhere')
    return { sent, notice }
  }

  test("a stale save is refused, nothing is written, and what's typed stays", async ({ page }) => {
    const { sent } = await staleSave(page)
    expect(sent[0]).toHaveProperty('baseUpdatedAt')
    expect(await storedName(page)).toBe('Standing Desk Pro')
    await expect(page).toHaveURL('/widgets/2/edit')
    await expect(page.locator('#widget-name')).toHaveValue('Sit-Stand Desk')
  })

  test('Keep Mine saves the form over theirs, built on their version', async ({ page }) => {
    const { sent, notice } = await staleSave(page)
    await notice.getByRole('button', { name: 'Keep Mine' }).click()
    await expect(page).toHaveURL('/widgets/2')
    expect(await storedName(page)).toBe('Sit-Stand Desk')
    expect(sent).toHaveLength(2)
    expect(sent[1].baseUpdatedAt).not.toBe(sent[0].baseUpdatedAt)
  })

  test('Show Saved shows theirs in the form, and saving it then works', async ({ page }) => {
    const { notice } = await staleSave(page)
    await notice.getByRole('button', { name: 'Show Saved' }).click()
    await expect(page.locator('#widget-name')).toHaveValue('Standing Desk Pro')
    await expect(notice).toHaveCount(0)
    await page.locator('#widget-price').fill('399.00')
    await page.getByRole('button', { name: 'Save Changes' }).click()
    await expect(page).toHaveURL('/widgets/2')
    expect(await storedName(page)).toBe('Standing Desk Pro')
  })
})

// The search shows only its first page (20 by default): a widget whose
// category isn't on it still shows the category's name, looked up by id.
test('the Category box names a category outside the first page of results', async ({ page }) => {
  await page.goto('/widgets/2')
  await expect(page.getByRole('heading', { name: 'Standing Desk' })).toBeVisible()
  await waitForMswReady(page)
  await page.evaluate(() => {
    const { worker, http, HttpResponse } = window.__msw
    const all = [
      ...Array.from({ length: 30 }, (_, i) => ({ id: 100 + i, name: `Aisle ${String(i).padStart(2, '0')}` })),
      { id: 2, name: 'Furniture' },
    ]
    worker.use(
      http.get('*/api/widget-categories', ({ request }) => {
        const ids = new URL(request.url).searchParams.getAll('ids').map(Number)
        if (ids.length > 0) return HttpResponse.json(all.filter((c) => ids.includes(c.id)))
        return HttpResponse.json(all.slice(0, 20))
      }),
    )
  })
  // A client-side move, so the handler above stays.
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Edit Widget' })).toBeVisible()
  await expect(page.locator('#widget-category')).toHaveValue('Furniture')
})

// East of UTC, local midnight is the day before in UTC: the date field shows
// the widget's own day wherever it runs.
test.describe('east of UTC', () => {
  test.use({ timezoneId: 'Pacific/Auckland', locale: 'en-US' })

  test('the date field shows the saved day, not the one before', async ({ page }) => {
    await page.goto('/widgets/2/edit')
    await expect(page.getByRole('heading', { name: 'Edit Widget' })).toBeVisible()
    // Standing Desk's availableFrom is 2026-03-01T00:00:00Z.
    await expect(page.locator('#widget-available-from')).toHaveValue('Mar 1, 2026')
  })
})
