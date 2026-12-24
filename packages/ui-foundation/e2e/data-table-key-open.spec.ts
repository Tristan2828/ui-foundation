import type { Page } from '@playwright/test'
import { expect, test } from './test'

// DataTable's `onKeyOpen` (src/components/app/data-table-key-open.fixtures.tsx):
// Enter on a row tells the app which record is about to open, in the
// press's own task, in the table, a phone's row list and a card layout; a
// click tells it nothing; and the app can open the record itself.
const story = (id: string) => `http://localhost:6180/story.html?id=app-datatablekeyopen--${id}&theme=light`

const told = (page: Page) => page.getByTestId('told')
const opened = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })
const back = (page: Page) => page.getByRole('button', { name: 'Back' })

test.describe('on a laptop', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('Enter on a row tells the app, once, and opens the row', async ({ page }) => {
    await page.goto(story('told'))
    const rows = page.locator('tbody tr')
    await rows.first().focus()
    await page.keyboard.press('ArrowDown')
    await expect(told(page)).toHaveText('Told: none')
    await page.keyboard.press('Enter')
    await expect(opened(page, 'Book 2')).toBeVisible()
    await expect(told(page)).toHaveText('Told: Winter Orchard')
    // Opened once: one step back is the list.
    await back(page).click()
    await expect(rows).toHaveCount(3)
  })

  test("the app is told in the press's own task", async ({ page }) => {
    await page.goto(story('app-opens'))
    const row = page.locator('tbody tr').nth(1)
    await row.focus()
    // Read before the dispatch's task ends: the app's flushSync has drawn.
    const heading = await row.evaluate((element) => {
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      return document.querySelector('h1')?.textContent
    })
    expect(heading).toBe('Book 2 opened by the app')
  })

  test("Enter on the title's link is the row's; another link's is its own", async ({ page }) => {
    await page.goto(story('told'))
    await page.getByRole('link', { name: 'The Salt Road' }).focus()
    await page.keyboard.press('Enter')
    await expect(opened(page, 'Book 3')).toBeVisible()
    await expect(told(page)).toHaveText('Told: The Salt Road')
    await back(page).click()
    await page.getByRole('link', { name: 'M. Okafor' }).focus()
    await page.keyboard.press('Enter')
    await expect(opened(page, 'Author 1')).toBeVisible()
    await expect(told(page)).toHaveText('Told: The Salt Road')
  })

  test('a click opens the row and tells the app nothing', async ({ page }) => {
    await page.goto(story('told'))
    await page.getByRole('link', { name: 'Harbour Lights' }).click()
    await expect(opened(page, 'Book 1')).toBeVisible()
    await expect(told(page)).toHaveText('Told: none')
  })

  test('preventDefault leaves the opening to the app: it opens once, by the app', async ({ page }) => {
    await page.goto(story('app-opens'))
    for (const target of [page.locator('tbody tr').nth(1), page.getByRole('link', { name: 'Winter Orchard' })]) {
      await target.focus()
      await page.keyboard.press('Enter')
      await expect(opened(page, 'Book 2 opened by the app')).toBeVisible()
      await back(page).click()
      await expect(page.locator('tbody tr')).toHaveCount(3)
    }
  })

  test("Enter on a card's link tells the app and opens it", async ({ page }) => {
    await page.goto(story('cards'))
    await page.getByRole('link', { name: 'Winter Orchard' }).focus()
    await page.keyboard.press('Enter')
    await expect(opened(page, 'Book 2')).toBeVisible()
    await expect(told(page)).toHaveText('Told: Winter Orchard')
  })

  test('with onRowClick, Enter on a row tells the app, then calls it', async ({ page }) => {
    await page.goto(story('row-click'))
    await page.locator('tbody tr').first().focus()
    await page.keyboard.press('Enter')
    await expect(opened(page, 'Book 1')).toBeVisible()
    await expect(told(page)).toHaveText('Told: Harbour Lights')
  })
})

test.describe("a phone's width", () => {
  test.use({ viewport: { width: 393, height: 852 } })

  const rows = (page: Page) => page.locator('[data-slot="data-table-phone-row"]')

  for (const [id, kind] of [['told', 'link'], ['row-click', 'button']] as const) {
    test(`Enter on a row (a ${kind}) tells the app, once, and opens it; a click tells it nothing`, async ({ page }) => {
      await page.goto(story(id))
      const row = rows(page).nth(1).getByRole(kind, { name: /Winter Orchard/ })
      await row.click()
      await expect(opened(page, 'Book 2')).toBeVisible()
      await expect(told(page)).toHaveText('Told: none')
      await back(page).click()
      await row.focus()
      await page.keyboard.press('Enter')
      await expect(opened(page, 'Book 2')).toBeVisible()
      await expect(told(page)).toHaveText('Told: Winter Orchard')
      await back(page).click()
      await expect(rows(page)).toHaveCount(3)
    })
  }

  test("the app opens it itself, in the press's own task", async ({ page }) => {
    await page.goto(story('app-opens'))
    const link = rows(page).nth(1).getByRole('link')
    await link.focus()
    const heading = await link.evaluate((element) => {
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      return document.querySelector('h1')?.textContent
    })
    expect(heading).toBe('Book 2 opened by the app')
    await back(page).click()
    await expect(rows(page)).toHaveCount(3)
  })
})
