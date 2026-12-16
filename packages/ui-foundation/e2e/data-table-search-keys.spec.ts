import type { Page } from '@playwright/test'
import { expect, test } from './test'

// A list's search box and the keyboard
// (src/components/app/data-table-search-keys.fixtures.tsx): the caret in
// the box on arrival, never on a touch screen, and ↓ in it moving focus to
// the first row in the table, a phone's row list and a card layout, from
// FilterBar's search and from a box of the app's own (the table's `ref`).
// Axe and the token check on the stories at rest are fixtures-visual.spec.ts's.
const story = (id: string) => `http://localhost:6180/story.html?id=app-datatablesearchkeys--${id}&theme=light`

const searchBox = (page: Page) => page.getByRole('searchbox', { name: 'Search books' })

test.describe('a search box hands the keyboard to its rows', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('arriving, the caret is in the box; ↓ goes to the first row, then the rows take ↑ and ↓', async ({ page }) => {
    await page.goto(story('search-to-rows'))
    await expect(searchBox(page)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('row', { name: /Harbour Lights/ })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('row', { name: /Winter Orchard/ })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Winter Orchard' })).toBeVisible()
  })

  test('↓ goes to the first row listed for the words typed; with none listed the caret stays', async ({ page }) => {
    await page.goto(story('search-to-rows'))
    await page.keyboard.type('lan')
    await expect(page.getByRole('row')).toHaveCount(2)
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('row', { name: /Paper Lanterns/ })).toBeFocused()

    await searchBox(page).fill('nothing like it')
    await expect(page.getByText('No books match')).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await expect(searchBox(page)).toBeFocused()
  })

  test("rows that don't open: ↓ goes to the first row's link", async ({ page }) => {
    await page.goto(story('links-only'))
    await expect(searchBox(page)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('link', { name: 'Harbour Lights' })).toBeFocused()
  })

  test("a card layout: ↓ goes to the first card's link", async ({ page }) => {
    await page.goto(story('cards'))
    await expect(searchBox(page)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('link', { name: 'Harbour Lights' })).toBeFocused()
  })

  test("a box of the app's own: useFocusOnArrival puts the caret in it, the table's ref takes ↓ to the rows", async ({ page }) => {
    await page.goto(story('own-search-box'))
    const box = page.getByRole('textbox', { name: 'Search books' })
    await expect(box).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('row', { name: /Harbour Lights/ })).toBeFocused()
    // No row to go to: the caret stays.
    await box.fill('nothing like it')
    await expect(page.getByText('No books match')).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await expect(box).toBeFocused()
  })
})

test.describe("a phone's width with a mouse", () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('the caret is in the box, and ↓ goes to the first row of the row list', async ({ page }) => {
    await page.goto(story('search-to-rows'))
    await expect(page.locator('[data-slot="data-table-phone-rows"]')).toBeVisible()
    await expect(searchBox(page)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('link', { name: /Harbour Lights/ })).toBeFocused()
  })

  test("a box of the app's own: ↓ goes to the first row of the row list", async ({ page }) => {
    await page.goto(story('own-search-box'))
    await expect(page.locator('[data-slot="data-table-phone-rows"]')).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('link', { name: /Harbour Lights/ })).toBeFocused()
  })
})

test.describe('a touch screen', () => {
  test.use({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true })

  test("arriving, the caret isn't put in the box, which would raise the keyboard", async ({ page }) => {
    for (const id of ['search-to-rows', 'own-search-box']) {
      await page.goto(story(id))
      await expect(page.locator('[data-slot="data-table-phone-rows"]')).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Books' })).toBeVisible()
      expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('INPUT')
    }
  })
})
