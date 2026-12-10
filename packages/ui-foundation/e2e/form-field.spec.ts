import type { Page } from '@playwright/test'
import { expect, test } from './test'

// FormField, EntityForm given only `form={form}`, and NameDialog (the
// app/FormField stories), in a real browser. The form standard's own
// rules (rows, the bar, the prompt's words) are entity-form.spec.ts's;
// axe is fixtures-visual.spec.ts's.
const story = (id: string) => `http://localhost:6180/story.html?id=app-formfield--${id}`
const prompt = (page: Page) => page.getByRole('dialog', { name: 'Discard your changes?' })

test.describe('a bound form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(story('bound-form'))
    await expect(page.getByRole('heading', { level: 1, name: 'New Book' })).toBeVisible()
  })

  test('each label names its control; the required are marked; the hint describes it', async ({ page }) => {
    await expect(page.getByRole('textbox', { name: 'Title' })).toHaveAttribute('aria-required', 'true')
    await expect(page.getByRole('textbox', { name: 'Author' })).not.toHaveAttribute('aria-required', /./)
    await expect(page.getByRole('textbox', { name: 'Author' })).toHaveAccessibleDescription('As on the cover.')
    await page.getByText('Pages', { exact: true }).click()
    await expect(page.getByRole('textbox', { name: 'Pages' })).toBeFocused()
  })

  test('Add with nothing typed: "2 to fix", the first problem focused, each error under its control', async ({ page }) => {
    await page.getByRole('button', { name: 'Add Book' }).click()
    await expect(page.locator('[data-slot=entity-form-to-fix]')).toHaveText('2 to fix')
    const title = page.getByRole('textbox', { name: 'Title' })
    await expect(title).toBeFocused()
    await expect(title).toHaveAttribute('aria-invalid', 'true')
    await expect(title).toHaveAccessibleDescription('Give it a title')
    await expect(page.locator('[data-slot=field][data-invalid=true]')).toHaveCount(2)
    await expect(page.getByText('Pick a status')).toBeVisible()
    await title.fill('Dune')
    await expect(page.locator('[data-slot=entity-form-to-fix]')).toHaveText('1 to fix')
  })

  test('typed, then leaving by a link asks first: dirty is read from the form', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Title' }).fill('Dune')
    await page.getByRole('link', { name: 'Books' }).click()
    await expect(prompt(page)).toBeVisible()
    await prompt(page).getByRole('button', { name: 'Keep Editing' }).click()
    await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Dune')
  })

  test('saving: the buttons wait, and the save leaves with no prompt', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Title' }).fill('Dune')
    await page.getByRole('combobox', { name: 'Status' }).click()
    await page.getByRole('option', { name: 'Reading' }).click()
    await page.getByRole('button', { name: 'Add Book' }).click()
    await expect(page.getByRole('button', { name: 'Add Book' })).toBeDisabled()
    await expect(page.getByText('Added Dune')).toBeVisible()
    await expect(prompt(page)).toHaveCount(0)
  })
})

test.describe('a name dialog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(story('name-dialogs'))
  })

  const dialog = (page: Page, name: string) => page.getByRole('dialog', { name })

  test('New: empty is refused; the name is saved trimmed and it closes', async ({ page }) => {
    await page.getByRole('button', { name: 'New Topic' }).click()
    const box = dialog(page, 'New Topic').getByRole('textbox', { name: 'Name' })
    await expect(box).toHaveValue('')
    await box.press('Enter')
    await expect(dialog(page, 'New Topic').getByText('Give it a name')).toBeVisible()
    await expect(box).toHaveAttribute('aria-invalid', 'true')
    await box.fill('  Herbs  ')
    await box.press('Enter')
    await expect(dialog(page, 'New Topic')).toHaveCount(0)
    await expect(page.getByTestId('saved')).toHaveText('Saved: Herbs')
  })

  test('Rename and a picker\'s Create open with the name filled in, each time afresh', async ({ page }) => {
    await page.getByRole('button', { name: 'Rename' }).click()
    await expect(dialog(page, 'Rename Topic').getByRole('textbox', { name: 'Name' })).toHaveValue('Garden')
    await dialog(page, 'Rename Topic').getByRole('textbox', { name: 'Name' }).fill('Yard')
    await dialog(page, 'Rename Topic').getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Topic: Yard')).toBeVisible()
    await page.getByRole('button', { name: 'Create “Kitchen”' }).click()
    await expect(dialog(page, 'New Topic').getByRole('textbox', { name: 'Name' })).toHaveValue('Kitchen')
  })

  test('a name the server refuses is under the field; a failed save is in the dialog, the name kept', async ({ page }) => {
    await page.getByRole('button', { name: 'New Topic' }).click()
    const box = dialog(page, 'New Topic').getByRole('textbox', { name: 'Name' })
    await box.fill('taken')
    await box.press('Enter')
    await expect(box).toHaveAccessibleDescription('A topic has that name already')
    await box.fill('fail')
    await box.press('Enter')
    await expect(dialog(page, 'New Topic').getByText("Couldn't save the topic")).toBeVisible()
    await expect(dialog(page, 'New Topic').getByRole('button', { name: 'Try Again' })).toBeVisible()
    await expect(box).toHaveValue('fail')
  })

  test('typed, then Esc asks first: dirty is read from the form', async ({ page }) => {
    await page.getByRole('button', { name: 'New Topic' }).click()
    await dialog(page, 'New Topic').getByRole('textbox', { name: 'Name' }).fill('Herbs')
    await page.keyboard.press('Escape')
    await expect(prompt(page)).toBeVisible()
  })
})
