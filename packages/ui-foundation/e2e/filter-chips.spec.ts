import AxeBuilder from './axe'
import type { Page } from '@playwright/test'
import { expect, test } from './test'

// Filters that make their own chips, Clear and Clear All, on the harness's
// Filter chips list (src/components/app/filter-chips.fixtures.tsx): its
// FilterBar gets no `primaryActive`, `active`, `onClear` or `onClearAll`.
// The list's filters live in the URL under a memory router, where two
// setters in one tick would lose all but the last, so a Clear All that
// empties the address took every filter off in one update.
const HARNESS = 'http://localhost:6180/story.html?id='
const story = (id: string, theme: 'light' | 'dark' = 'light') => `${HARNESS}app-filter-chips--${id}&theme=${theme}`

const chips = (page: Page) => page.locator('[data-slot=secondary-filter-chip]')
const address = (page: Page) => page.getByTestId('address')
const filtersButton = (page: Page) => page.getByRole('button', { name: /^Filters/ })
const panel = (page: Page) => page.getByRole('dialog', { name: 'Filters' })

async function atPhoneWidth(page: Page) {
  await page.setViewportSize({ width: 375, height: 800 })
}

test.describe('at the page width', () => {
  test("each filter that's on has a chip saying what its control says, in the order they stand", async ({ page }) => {
    await page.goto(story('reporting-filtered'))
    await expect(chips(page)).toHaveText(['Status: Watch', 'Rooms: Hall, Office', 'Light: Bright', 'Watered: Before today'])
    await expect(page.getByRole('combobox', { name: 'Status: Watch' })).toBeVisible()
    await expect(page.locator('[data-slot=multi-choice-summary]')).toHaveText('Rooms: Hall +1')
    // Two of them are behind Filters.
    await expect(filtersButton(page)).toHaveAccessibleName('Filters, 2 active')
    await filtersButton(page).click()
    await expect(panel(page).getByRole('combobox', { name: 'Light: Bright' })).toBeVisible()
    await expect(panel(page).getByRole('combobox', { name: 'Watered: Before today' })).toBeVisible()
  })

  test('Clear All takes every filter off in one update', async ({ page }) => {
    await page.goto(story('reporting-filtered'))
    await page.getByRole('button', { name: 'Clear All' }).click()
    await expect(chips(page)).toHaveCount(0)
    await expect(address(page)).toHaveText('Address: (plain)')
    await expect(page.getByRole('combobox', { name: 'Status', exact: true })).toContainText('Any Status')
    await expect(filtersButton(page)).toHaveAccessibleName('Filters')
  })

  test("the panel's Clear Filters takes off only the filters behind it", async ({ page }) => {
    await page.goto(story('reporting-filtered'))
    await filtersButton(page).click()
    await panel(page).getByRole('button', { name: 'Clear Filters' }).click()
    await panel(page).getByRole('button', { name: 'Done' }).click()
    await expect(chips(page)).toHaveText(['Status: Watch', 'Rooms: Hall, Office'])
    await expect(address(page)).toHaveText('Address: ?status=watch&rooms=Hall&rooms=Office')
  })

  test('picking a value adds its chip; its remove button clears the control and drops the chip', async ({ page }) => {
    await page.goto(story('reporting'))
    await expect(chips(page)).toHaveCount(0)
    await page.getByRole('combobox', { name: 'Status', exact: true }).click()
    await page.getByRole('option', { name: 'Resting' }).click()
    await expect(chips(page)).toHaveText(['Status: Resting'])
    // One chip: no Clear All yet.
    await expect(page.getByRole('button', { name: 'Clear All' })).toHaveCount(0)

    // A filter behind the closed panel reports too: a hand-made control
    // with useFilterChip.
    await filtersButton(page).click()
    await panel(page).getByRole('button', { name: 'Has Notes' }).click()
    await panel(page).getByRole('button', { name: 'Done' }).click()
    await expect(chips(page)).toHaveText(['Status: Resting', 'Has Notes'])
    await expect(filtersButton(page)).toHaveAccessibleName('Filters, 1 active')

    await page.getByRole('button', { name: 'Remove filter: Status: Resting' }).click()
    await expect(chips(page)).toHaveText(['Has Notes'])
    await expect(page.getByRole('combobox', { name: 'Status', exact: true })).toContainText('Any Status')
    await expect(address(page)).toHaveText('Address: ?notes=true')
  })

  test('a filter that unmounts takes its chip with it', async ({ page }) => {
    await page.goto(story('reporting-filtered'))
    await expect(chips(page)).toHaveCount(4)
    await page.getByRole('button', { name: 'Hide Light Filter' }).click()
    await expect(chips(page)).toHaveText(['Status: Watch', 'Rooms: Hall, Office', 'Watered: Before today'])
    await expect(filtersButton(page)).toHaveAccessibleName('Filters, 1 active')
    // Back, it reports again: a filter that mounts later puts its chip last.
    await page.getByRole('button', { name: 'Show Light Filter' }).click()
    await expect(chips(page)).toHaveText(['Status: Watch', 'Rooms: Hall, Office', 'Watered: Before today', 'Light: Bright'])
  })

  test("an app's own chips and Clear All win over the filters' own", async ({ page }) => {
    await page.goto(story('app-chips'))
    // `primaryActive` given: the bar draws exactly it, and no other chip,
    // though Light and Watered are on behind Filters.
    await expect(chips(page)).toHaveText(['Picked: thriving', '2 rooms'])
    await expect(page.getByRole('combobox', { name: 'Status: Thriving' })).toBeVisible()
    await expect(filtersButton(page)).toHaveAccessibleName('Filters')

    // The app's onClearAll is the one Clear All calls.
    await expect(page.getByTestId('app-clears')).toHaveText("The app's Clear All: 0")
    await page.getByRole('button', { name: 'Clear All' }).click()
    await expect(page.getByTestId('app-clears')).toHaveText("The app's Clear All: 1")
    await expect(chips(page)).toHaveCount(0)
    await expect(address(page)).toHaveText('Address: (plain)')
  })

  test('SecondaryFilters on its own counts and chips what its filters report', async ({ page }) => {
    await page.goto(story('secondary-alone'))
    await expect(filtersButton(page)).toHaveAccessibleName('Filters, 2 active')
    await expect(chips(page)).toHaveText(['Status: Watch', 'Light: Bright'])
    await page.getByRole('button', { name: 'Clear Filters' }).click()
    await expect(chips(page)).toHaveCount(0)
    await expect(filtersButton(page)).toHaveAccessibleName('Filters')
  })
})

test.describe('on a phone', () => {
  test('every filter is in the sheet, and their chips follow the search', async ({ page }) => {
    await atPhoneWidth(page)
    await page.goto(story('reporting-filtered'))
    await expect(page.locator('[data-slot=filter-bar]')).toHaveAttribute('data-layout', 'phone')
    await expect(chips(page)).toHaveText(['Status: Watch', 'Rooms: Hall, Office', 'Light: Bright', 'Watered: Before today'])
    await expect(filtersButton(page)).toHaveAccessibleName('Filters, 4 active')
    await expect(panel(page)).toHaveCount(0)

    // A pick in the sheet changes its chip.
    await filtersButton(page).click()
    await panel(page).getByRole('combobox', { name: 'Light: Bright' }).click()
    await page.getByRole('option', { name: 'Low' }).click()
    await panel(page).getByRole('button', { name: 'Done' }).click()
    await expect(chips(page)).toHaveText(['Status: Watch', 'Rooms: Hall, Office', 'Light: Low', 'Watered: Before today'])
  })

  test("Clear Filters beside the chips takes every filter off, primary ones too", async ({ page }) => {
    await atPhoneWidth(page)
    await page.goto(story('reporting-filtered'))
    await page.locator('[data-slot=secondary-filters]').getByRole('button', { name: 'Clear Filters' }).last().click()
    await expect(chips(page)).toHaveCount(0)
    await expect(address(page)).toHaveText('Address: (plain)')
    await expect(filtersButton(page)).toHaveAccessibleName('Filters')
  })
})

for (const theme of ['light', 'dark'] as const) {
  test(`zero axe violations, chips and Clear All showing, at the page width (${theme})`, async ({ page }) => {
    await page.goto(story('reporting-filtered', theme))
    await expect(chips(page)).toHaveCount(4)
    expect((await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'region']).analyze()).violations).toEqual([])
    await filtersButton(page).click()
    await expect(panel(page)).toBeVisible()
    expect((await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'region']).exclude('[data-base-ui-focus-guard]').analyze()).violations).toEqual([])
  })

  test(`zero axe violations, chips and the sheet, on a phone (${theme})`, async ({ page }) => {
    await atPhoneWidth(page)
    await page.goto(story('reporting-filtered', theme))
    await expect(chips(page)).toHaveCount(4)
    expect((await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'region']).analyze()).violations).toEqual([])
    await filtersButton(page).click()
    await expect(panel(page)).toBeVisible()
    expect((await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'region']).exclude('[data-base-ui-focus-guard]').analyze()).violations).toEqual([])
  })
}
