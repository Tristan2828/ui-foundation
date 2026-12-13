import { expect, test } from './test'
import AxeBuilder from './axe'

// RelatedTable drawing a record's own rows (app/RelatedTable): every row,
// rows that open nothing, values edited in their cells, and DataTable's
// `add` row at the foot; grouped lines with each group's sums under their
// columns and two totals rows; a scroll box that's a tab stop only while
// it scrolls; and the wide detail panel opened from a row's own button.
// Axe at rest in both themes is e2e/fixtures-visual.spec.ts's; at a
// phone's width and with the panel open, it's here.
const STORY = 'http://localhost:6180/story.html?id=app-relatedtable--own-rows'
const EMPTY = 'http://localhost:6180/story.html?id=app-relatedtable--own-rows-empty'
const GROUPED = 'http://localhost:6180/story.html?id=app-relatedtable--grouped-lines'
const PANEL = 'http://localhost:6180/story.html?id=app-relatedtable--lines-with-panel'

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

const axe = (page: import('@playwright/test').Page) =>
  new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()

const headingRows = (page: import('@playwright/test').Page) => page.locator('[data-slot=table-group-heading]')

// `groupBy` with a category, `groupSummary`, `groupTotals` and a list of
// `totals`: an invoice's lines by kind.
test.describe('grouped lines', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('each heading has its dot, its count and its sums under Amount and Tax', async ({ page }) => {
    await page.goto(GROUPED)
    await expect(page.getByRole('table', { name: 'Invoice Lines' })).toBeVisible()
    await expect(headingRows(page)).toHaveCount(3)
    const labour = headingRows(page).first()
    await expect(labour.locator('th')).toHaveText('Labour2 lines')
    await expect(labour.locator('[data-slot=table-group-dot]')).toBeVisible()
    await expect(labour.locator('[data-slot=table-group-total]')).toHaveText(['$807.50', '$161.50'])
    // Each sum ends where its column's header does (both right-aligned).
    for (const [index, name] of ['Amount', 'Tax'].entries()) {
      const header = await page.getByRole('columnheader', { name }).boundingBox()
      const total = await labour.locator('[data-slot=table-group-total]').nth(index).boundingBox()
      expect(Math.abs(header!.x + header!.width - (total!.x + total!.width))).toBeLessThanOrEqual(1)
    }
  })

  test('two totals rows, in order, each value under its column', async ({ page }) => {
    await page.goto(GROUPED)
    const totals = page.locator('[data-slot=table-totals]')
    await expect(totals).toHaveCount(2)
    await expect(totals.first().locator('th')).toHaveText('Total · 7 lines')
    await expect(totals.first().locator('td')).toHaveText(['', '', '$1,053.40', '$210.68'])
    await expect(totals.nth(1).locator('th')).toHaveText('Due after deposit')
    await expect(totals.nth(1).locator('td')).toHaveText(['', '', '$803.40', ''])
    expect((await totals.nth(1).boundingBox())!.y).toBeGreaterThan((await totals.first().boundingBox())!.y)
  })

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 375, height: 812 } })

    test('a heading keeps its name and its sums, Tax under Amount, and the table fits', async ({ page }) => {
      await page.goto(GROUPED)
      await expect(page.getByRole('columnheader')).toHaveText(['Line', 'Qty', 'Amount'])
      const labour = headingRows(page).first()
      await expect(labour.locator('th')).toHaveText('Labour2 lines')
      const amount = labour.locator('[data-slot=table-group-total]')
      await expect(amount).toHaveCount(1)
      await expect(amount.locator('[data-slot=data-table-folded]')).toHaveText('$161.50')
      await expect(amount).toContainText('$807.50')
      await expect(page.locator('[data-slot=table-totals]').first().locator('[data-slot=data-table-folded]')).toHaveText(['$210.68'])
      const scroller = page.locator('[data-slot=table-container]')
      expect(await scroller.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0)
      // Fitting, the box is no tab stop.
      await expect(scroller).not.toHaveAttribute('tabindex')
    })

    for (const theme of ['light', 'dark'] as const) {
      test(`is accessible (${theme})`, async ({ page }) => {
        await page.goto(`${GROUPED}&theme=${theme}`)
        if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
        await expect(headingRows(page)).toHaveCount(3)
        expect((await axe(page)).violations).toEqual([])
      })
    }
  })
})

// The table's scroll box (`table-container`): a tab stop and a named
// region while the table is wider than it, nothing while it fits.
test.describe('a table that scrolls sideways', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('its box is a named tab stop: Tab reaches it, it shows a focus ring, the arrow keys scroll it', async ({ page }) => {
    await page.goto(PANEL)
    const box = page.getByRole('region', { name: 'Invoice Lines, scrolls sideways' })
    await expect(box).toHaveAttribute('tabindex', '0')
    // The page's first tab stop: the More buttons in it come after it.
    await page.keyboard.press('Tab')
    await expect(box).toBeFocused()
    expect(await box.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe('none')
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => box.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`is accessible while it scrolls (${theme})`, async ({ page }) => {
      await page.goto(`${PANEL}&theme=${theme}`)
      if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      await expect(page.locator('[data-slot=table-container]')).toHaveAttribute('tabindex', '0')
      expect((await axe(page)).violations).toEqual([])
    })
  }

  test('wide enough to fit, it is no tab stop and no region', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(PANEL)
    await expect(page.getByRole('table', { name: 'Invoice Lines' })).toBeVisible()
    const box = page.locator('[data-slot=table-container]')
    await expect(box).not.toHaveAttribute('tabindex')
    await expect(box).not.toHaveAttribute('role')
  })
})

// `detailPanel` with `detailWidth="wide"`, opened from a row's own button
// through `detailRow` and `onDetailRowChange`.
test.describe('the wide detail panel', () => {
  test.use({ viewport: { width: 1280, height: 900 } })
  const panel = (page: import('@playwright/test').Page) => page.getByRole('complementary', { name: 'Line' })

  test('More opens the line in a panel 40rem wide, its payments a table of their own', async ({ page }) => {
    // Wide enough that half the table's area is over 40rem.
    await page.setViewportSize({ width: 1600, height: 900 })
    await page.goto(PANEL)
    await expect(panel(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'More about Fitting' }).click()
    await expect(page.getByTestId('open-line')).toHaveText('Open: Fitting')
    await expect(panel(page)).toBeVisible()
    await expect(panel(page).getByRole('table', { name: 'Payments for Fitting' })).toBeVisible()
    expect((await panel(page).boundingBox())!.width).toBeCloseTo(640, 0)
    // The lines keep their width beside it: nothing scrolls.
    const box = page.locator('[data-slot=table-container]').first()
    expect(await box.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0)
    await panel(page).getByRole('button', { name: 'Close' }).click()
    await expect(panel(page)).toHaveCount(0)
    await expect(page.getByTestId('open-line')).toHaveText('None open')
  })

  // Half its area after the 1rem gap; in a card narrower than the
  // screen, e2e/related-table-widths.spec.ts.
  for (const width of [1024, 1280]) {
    test(`the panel never takes more than half the table's area (${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(PANEL)
      await page.getByRole('button', { name: 'More about Valves' }).click()
      const area = (await page.locator('section').first().boundingBox())!.width
      expect((await panel(page).boundingBox())!.width).toBeLessThanOrEqual((area - 16) / 2 + 1)
    })
  }

  for (const theme of ['light', 'dark'] as const) {
    test(`is accessible open (${theme})`, async ({ page }) => {
      await page.goto(`${PANEL}&theme=${theme}`)
      if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      await page.getByRole('button', { name: 'More about Fitting' }).click()
      await expect(panel(page)).toBeVisible()
      expect((await axe(page)).violations).toEqual([])
    })
  }
})
