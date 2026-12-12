import { expect, test } from './test'
import AxeBuilder from './axe'

// RelatedTable drawing a record's own rows (app/RelatedTable): every row,
// rows that open nothing, values edited in their cells, and DataTable's
// `add` row at the foot. Axe in both themes is e2e/fixtures-visual.spec.ts's.
const STORY = 'http://localhost:6180/story.html?id=app-relatedtable--own-rows'
const EMPTY = 'http://localhost:6180/story.html?id=app-relatedtable--own-rows-empty'

const bodyRows = (page: import('@playwright/test').Page) => page.locator('tbody tr')

test('every row shows, with no pager, no View all and no row a link', async ({ page }) => {
  await page.goto(STORY)
  await expect(bodyRows(page)).toHaveCount(5)
  await expect(page.locator('[data-slot=data-table-pagination]')).toHaveCount(0)
  await expect(page.getByRole('link')).toHaveCount(0)
  // The row from the funds has no pencil and no Delete.
  const funds = bodyRows(page).filter({ hasText: 'From funds' })
  await expect(funds.getByRole('button')).toHaveCount(0)
})

test('a value is edited in its cell', async ({ page }) => {
  await page.goto(STORY)
  await page.getByRole('button', { name: 'Edit Amount of the Nov 1, 2026 balance' }).click()
  await page.getByRole('textbox', { name: 'Amount of the Nov 1, 2026 balance' }).fill('83000')
  await page.keyboard.press('Enter')
  await expect(bodyRows(page).filter({ hasText: 'Nov 1, 2026' })).toContainText('$83,000.00')
})

test('the add row adds on Enter, newest first, and keeps the caret for the next', async ({ page }) => {
  await page.goto(STORY)
  const amount = page.getByRole('textbox', { name: 'New balance: amount' })
  await amount.fill('85000')
  await amount.press('Enter')
  await expect(page.getByRole('button', { name: 'Adding…' })).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(6)
  await expect(bodyRows(page).first()).toContainText('Dec 11, 2026')
  await expect(bodyRows(page).first()).toContainText('$85,000.00')
  await expect(amount).toHaveValue('')
  await expect(page.locator('[data-slot=table-add-row] :focus')).toHaveCount(1)
})

test('a refusal before sending, and a refusal from the server, show under the row', async ({ page }) => {
  await page.goto(STORY)
  await page.getByRole('button', { name: 'Add Balance' }).click()
  await expect(page.getByRole('alert')).toHaveText('Enter the balance.')
  await expect(bodyRows(page)).toHaveCount(5)

  const amount = page.getByRole('textbox', { name: 'New balance: amount' })
  await amount.fill('0')
  await page.getByRole('button', { name: 'Add Balance' }).click()
  await expect(page.getByRole('alert')).toHaveText(/isn’t taken/)
  await expect(amount).toHaveValue('0')
  await expect(bodyRows(page)).toHaveCount(5)

  // A row added clears it.
  await amount.fill('100')
  await amount.press('Enter')
  await expect(bodyRows(page)).toHaveCount(6)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('with no rows, the empty title is a row and the first can be added', async ({ page }) => {
  await page.goto(EMPTY)
  await expect(page.locator('[data-slot=table-add-empty]')).toHaveText('No balances yet: add the first below.')
  await expect(page.locator('[data-state=empty]')).toHaveCount(0)
  await page.getByRole('textbox', { name: 'New balance: amount' }).fill('500')
  await page.getByRole('button', { name: 'Add Balance' }).click()
  await expect(page.locator('[data-slot=table-add-empty]')).toHaveCount(0)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText('$500.00')
})

// `meta.phoneUnder`: on a phone, Source is a muted line under the day, in
// the same row, and the table fits instead of scrolling sideways; at a
// laptop's width it's its own column. Axe in both themes at the phone's width.
test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('Source folds under the day, and the rows fit', async ({ page }) => {
    await page.goto(STORY)
    await expect(page.getByRole('columnheader')).toHaveText(['As Of', 'Balance', 'Actions'])
    const first = bodyRows(page).first()
    await expect(first.locator('td')).toHaveCount(3)
    const folded = first.locator('td').first().locator('[data-slot=data-table-folded]')
    await expect(folded).toHaveText('Statement')
    const [day, source] = [await first.getByText('Dec 1, 2026').boundingBox(), await folded.boundingBox()]
    expect(source!.y).toBeGreaterThanOrEqual(day!.y + day!.height - 1)
    const scroller = page.locator('[data-slot=table-container]').first()
    expect(await scroller.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`is accessible (${theme})`, async ({ page }) => {
      await page.goto(`${STORY}&theme=${theme}`)
      if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      await expect(bodyRows(page).first().locator('[data-slot=data-table-folded]')).toHaveText('Statement')
      const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect(results.violations).toEqual([])
    })
  }
})

test('at a laptop width, Source is its own column', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(STORY)
  await expect(page.getByRole('columnheader')).toHaveText(['As Of', 'Balance', 'Source', 'Actions'])
  await expect(page.locator('[data-slot=data-table-folded]')).toHaveCount(0)
})
