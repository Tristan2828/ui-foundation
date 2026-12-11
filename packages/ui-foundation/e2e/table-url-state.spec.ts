import type { Locator, Page } from '@playwright/test'
import { expect, test } from './test'

// useTableUrlState where its updates meet the router: a table inside a
// record dialog (app/RecordDialog, A URL-state table inside) keeps the
// record open over its list through every page, sort and search change,
// and a search box edited in the middle (app/DataTable tools, BoundSearch)
// keeps its caret where the reader typed.
const DIALOG_STORY = 'http://localhost:6180/story.html?id=app-recorddialog--table-inside-open'
const SEARCH_STORY = 'http://localhost:6180/story.html?id=app-datatable-tools--bound-search'

const address = (page: Page) => page.getByTestId('address')
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Repaint the fence' })
const caret = (box: Locator) => box.evaluate((element: HTMLInputElement) => [element.selectionStart, element.selectionEnd])

test('a table inside a record dialog pages, sorts and searches with the record still open over its list', async ({ page }) => {
  await page.goto(DIALOG_STORY)
  await expect(dialog(page)).toBeVisible()
  await expect(address(page)).toHaveText('/projects/1')

  await dialog(page).getByRole('button', { name: 'Next Page' }).click()
  await expect(address(page)).toHaveText('/projects/1?page=2')
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).getByRole('cell', { name: 'Paint', exact: true })).toBeVisible()
  // Still over its list: no full page's back link, and Close goes to the list.
  await expect(page.getByRole('link', { name: 'Projects' })).toHaveCount(0)

  await dialog(page).getByRole('button', { name: 'Hours', exact: true }).click()
  await expect(address(page)).toHaveText('/projects/1?sort=hours%3Adesc')
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).getByRole('cell', { name: 'Wax', exact: true })).toBeVisible()

  await dialog(page).getByRole('searchbox', { name: 'Search steps' }).fill('a')
  await expect(address(page)).toHaveText('/projects/1?sort=hours%3Adesc&search=a')
  await expect(dialog(page)).toBeVisible()

  await dialog(page).getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(address(page)).toHaveText('/projects')
})

test('a search edited in the middle keeps its caret where the reader typed', async ({ page }) => {
  await page.goto(SEARCH_STORY)
  const box = page.getByRole('searchbox', { name: 'Search plants' })
  await box.fill('bsil')
  await expect(page.getByTestId('query')).toHaveText('bsil')
  // Back to just after the "b", then two keys a moment apart.
  await box.evaluate((element: HTMLInputElement) => element.setSelectionRange(1, 1))
  await box.pressSequentially('as', { delay: 40 })
  await expect(box).toHaveValue('bassil')
  expect(await caret(box)).toEqual([3, 3])
  // Taking one back out where it was typed.
  await box.press('Backspace')
  await expect(box).toHaveValue('basil')
  expect(await caret(box)).toEqual([2, 2])
  await expect(page.getByTestId('query')).toHaveText('basil')
  await expect(page.getByRole('cell', { name: 'Basil', exact: true })).toBeVisible()
})
