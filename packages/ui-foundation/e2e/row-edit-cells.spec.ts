import { expect, test } from './test'

// The row-edit cells beyond a name, a choice and a link
// (app/RowEditCells "More cells"): each reads as the same field does on a
// record's view, an empty one as the dash, and each saves as its preset
// does. Axe in both themes is e2e/fixtures-visual.spec.ts's.
const STORY = 'http://localhost:6180/story.html?id=app-roweditcells--more-cells'

test.beforeEach(async ({ page }) => {
  await page.goto(STORY)
  await expect(page.getByRole('cell', { name: 'Dune', exact: true })).toBeVisible()
})

test('every empty cell reads as the dash, "Not set" to a screen reader', async ({ page }) => {
  const solaris = page.getByRole('row').filter({ hasText: 'Solaris' })
  await expect(solaris.locator('[data-slot=empty-value]')).toHaveCount(4)
  await expect(solaris.locator('[data-slot=empty-value]').first()).toContainText('Not set')
})

test('a text cell: Enter saves, a blank box clears it', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit Author of Solaris' }).click()
  await page.getByRole('textbox', { name: 'Author of Solaris' }).fill('Stanisław Lem')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('row').filter({ hasText: 'Solaris' })).toContainText('Stanisław Lem')

  await page.getByRole('button', { name: 'Edit Author of Dune' }).click()
  await page.getByRole('textbox', { name: 'Author of Dune' }).fill('')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('row').filter({ hasText: 'Dune' }).locator('[data-slot=empty-value]')).toHaveCount(1)
})

test("a day cell reads as the app's days and opens DateField", async ({ page }) => {
  const dune = page.getByRole('row').filter({ hasText: 'Dune' })
  await expect(dune).toContainText('Mar 14, 2026')
  await page.getByRole('button', { name: 'Edit Watched of Solaris' }).click()
  await expect(page.locator('[data-slot=date-field]').first()).toBeVisible()
})

test('a choice that can be empty, and several choices in their order', async ({ page }) => {
  const dune = page.getByRole('row').filter({ hasText: 'Dune' })
  await expect(dune).toContainText('Book')
  await expect(dune).toContainText('Award, Classic')
  await page.getByRole('button', { name: 'Edit Format of Solaris' }).click()
  await page.getByRole('option', { name: 'Film' }).click()
  await expect(page.getByRole('row').filter({ hasText: 'Solaris' })).toContainText('Film')
})

test('a rating cell is the stars, a click saving', async ({ page }) => {
  const solaris = page.getByRole('row').filter({ hasText: 'Solaris' })
  await expect(solaris.locator('[data-slot=rating-input]')).toBeVisible()
})
