import type { Page } from '@playwright/test'
import { expect, test } from './test'

// DeleteAction's sentence from facts, its record's mutations, and a table
// row's Delete that confirms (app/DeleteAction). The confirm's look, Undo
// and refusals are e2e/feedback.spec.ts's; axe in both themes is
// e2e/fixtures-visual.spec.ts's.
const story = (id: string) => `http://localhost:6180/story.html?id=app-deleteaction--${id}`
const toast = (page: Page, text: string) => page.locator('[data-sonner-toast]').filter({ hasText: text })

test.describe('the sentence under the question', () => {
  test('a soft delete on a list with no Deleted view says Undo brings it back', async ({ page }) => {
    await page.goto(story('open-no-deleted-view'))
    const dialog = page.getByRole('dialog', { name: 'Delete Shopping?' })
    await expect(dialog.getByText('You can undo this right after.', { exact: true })).toBeVisible()
    await expect(dialog.getByText(/Deleted/)).toHaveCount(0)
  })

  test('what stays comes first and what to do instead last, around what happens', async ({ page }) => {
    await page.goto(story('open-keeps-instead'))
    const dialog = page.getByRole('dialog', { name: 'Delete Kitchen?' })
    await expect(dialog.getByText('Its items stay. This can’t be undone. To keep it, archive it instead.', { exact: true })).toBeVisible()
  })
})

test('remove and restore: the record is deleted and Undo restores it, each mutation given its id', async ({ page }) => {
  await page.goto(story('mutations'))
  await page.getByRole('button', { name: 'Delete Harbor Light' }).click()
  await page.getByRole('dialog', { name: 'Delete Harbor Light?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Harbor Light', { exact: true })).toHaveCount(0)
  await toast(page, 'Deleted Harbor Light').getByRole('button', { name: 'Undo' }).click()
  await expect(toast(page, 'Restored Harbor Light')).toBeVisible()
  await expect(page.getByText('Harbor Light', { exact: true })).toBeVisible()
  await expect(page.getByTestId('calls')).toHaveText('delete 2, restore 2')
})

test.describe("a table row's Delete", () => {
  test('from the ⋯ menu it asks "Delete <row>?", deletes that row, and Undo brings it back', async ({ page }) => {
    await page.goto(story('row-menu'))
    await page.getByRole('button', { name: 'Actions for Paper Atlas' }).click()
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    const dialog = page.getByRole('dialog', { name: 'Delete Paper Atlas?' })
    await expect(dialog.getByText('It goes to Deleted, and Restore brings it back.')).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole('cell', { name: 'Paper Atlas', exact: true })).toHaveCount(0)
    await toast(page, 'Deleted Paper Atlas').getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByRole('cell', { name: 'Paper Atlas', exact: true })).toBeVisible()
    await expect(page.getByTestId('calls')).toHaveText('delete 3, restore 3')
  })

  test('Cancel leaves the row', async ({ page }) => {
    await page.goto(story('row-menu'))
    await page.getByRole('button', { name: 'Actions for The Long Walk' }).click()
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    await page.getByRole('dialog', { name: 'Delete The Long Walk?' }).getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('cell', { name: 'The Long Walk', exact: true })).toBeVisible()
    await expect(page.getByTestId('calls')).toHaveText('none')
  })

  test("as the row's only action, its icon opens the confirm", async ({ page }) => {
    await page.goto(story('row-menu-only-delete'))
    await page.getByRole('button', { name: 'Delete Harbor Light' }).click()
    await page.getByRole('dialog', { name: 'Delete Harbor Light?' }).getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByRole('cell', { name: 'Harbor Light', exact: true })).toHaveCount(0)
    await expect(page.getByTestId('calls')).toHaveText('delete 2')
  })
})
