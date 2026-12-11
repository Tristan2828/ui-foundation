import { expect, test, type Page } from '@playwright/test'

// Editing in place and tables between the usual states
// (app/EditingAndTables, and app/FormDialog's default): leaving while a
// save is in flight, a refetch that fails under loaded data, a panel
// table's other links, a double-click on Remove, Shift+click on a sort,
// groups that keep their rows, a layout and a page written at once, and
// a form dialog that stays while it saves.
const story = (id: string) => `http://localhost:6180/story.html?id=app-editingandtables--${id}`

async function open(page: Page, id: string) {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(story(id))
}

const discard = (page: Page) => page.getByRole('dialog', { name: 'Discard your changes?' })

test.describe('leaving while a click-to-edit save is in flight', () => {
  test('waits for the save, then goes, with no question', async ({ page }) => {
    await open(page, 'leave-mid-save')
    await page.getByText('Ada Lovelace').click()
    await page.getByRole('textbox', { name: 'Owner' }).fill('Grace Hopper')
    await page.keyboard.press('Enter')
    await expect(page.getByText('Saving…')).toBeVisible()
    await page.getByRole('link', { name: 'Go Elsewhere' }).click()
    await expect(page.getByText('Somewhere else')).toBeVisible({ timeout: 5000 })
    await expect(discard(page)).toHaveCount(0)
  })

  test('a save that fails asks, and the draft stays', async ({ page }) => {
    await open(page, 'leave-mid-save')
    await page.getByText('Ada Lovelace').click()
    await page.getByRole('textbox', { name: 'Owner' }).fill('refuse')
    await page.keyboard.press('Enter')
    await page.getByRole('link', { name: 'Go Elsewhere' }).click()
    await expect(discard(page)).toBeVisible({ timeout: 5000 })
    await discard(page).getByRole('button', { name: 'Keep Editing' }).click()
    await expect(page.getByRole('textbox', { name: 'Owner' })).toHaveValue('refuse')
    await expect(page.getByText('Refused, as a server would.')).toBeVisible()
  })
})

test('a refetch that fails under a loaded record keeps it, and an open draft, with the error above', async ({ page }) => {
  await open(page, 'refetch-error')
  await page.getByText('Ada Lovelace').click()
  await page.getByRole('textbox', { name: 'Owner' }).fill('Grace')
  // Without moving focus: a click would leave the field and save it.
  await page.getByRole('button', { name: 'Fail The Refetch' }).dispatchEvent('click')
  await expect(page.getByRole('status').getByText('Connection problem')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Owner' })).toHaveValue('Grace')
  await expect(page.getByRole('heading', { level: 1, name: 'Office move' })).toBeVisible()
  await page.getByRole('button', { name: 'Try Again' }).dispatchEvent('click')
  await expect(page.getByText('Connection problem')).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Owner' })).toHaveValue('Grace')
})

test('a refetch that fails under a table keeps its rows, with the error above', async ({ page }) => {
  await open(page, 'table-refetch-error')
  await page.getByRole('button', { name: 'Fail The Refetch' }).click()
  await expect(page.getByRole('status').getByText('Connection problem')).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Rake the leaves' })).toBeVisible()
  await expect(page.locator('[data-state="error"]')).toHaveCount(0)
})

test.describe('a panel table', () => {
  // Whether each click on a link reached the page un-prevented, and keeps
  // the browser from following links off the harness.
  async function watchLinks(page: Page) {
    await page.evaluate(() => {
      const seen: boolean[] = []
      ;(window as unknown as { followed: boolean[] }).followed = seen
      window.addEventListener('click', (event) => {
        const link = (event.target as Element).closest('a')
        if (!link || link.getAttribute('href')?.startsWith('/')) return
        seen.push(!event.defaultPrevented)
        event.preventDefault()
      })
    })
  }
  const followed = (page: Page) => page.evaluate(() => (window as unknown as { followed: boolean[] }).followed)
  const panel = (page: Page) => page.getByRole('complementary', { name: 'Chore' })

  test('the title link picks the row', async ({ page }) => {
    await open(page, 'panel-links')
    await page.getByRole('link', { name: 'Rake the leaves' }).click()
    await expect(panel(page)).toContainText('Rake the leaves, 40 minutes')
  })

  test('an email or another site is followed, not the row picked', async ({ page }) => {
    await open(page, 'panel-links')
    await watchLinks(page)
    await page.getByRole('link', { name: 'Email 2' }).click()
    await page.getByRole('link', { name: 'Guide 2' }).click()
    expect(await followed(page)).toEqual([true, true])
    await expect(panel(page)).toHaveCount(0)
  })

  test('a link to another record goes there', async ({ page }) => {
    await open(page, 'panel-links')
    await page.getByRole('link', { name: 'Owner 2' }).click()
    await expect(page.getByText("A person's page")).toBeVisible()
  })
})

test('a second click on Remove before the list renders again removes nothing more', async ({ page }) => {
  await open(page, 'double-remove')
  const region = page.getByRole('region', { name: 'Checklist', exact: true })
  // Both clicks in one task: nothing renders between them, so only a
  // guard set at once (not rendered state) stops the second.
  await region.getByRole('button', { name: 'Remove Item 2' }).evaluate((button: HTMLButtonElement) => {
    button.click()
    button.click()
  })
  await expect(region.getByText('Saving…')).toHaveCount(0, { timeout: 5000 })
  // eslint-disable-next-line no-restricted-properties -- checks the second click removed nothing more: nothing to wait on
  await page.waitForTimeout(800)
  await expect(region.getByText('Book the lift')).toBeVisible()
  await expect(region.getByText('Label the boxes')).toHaveCount(0)
  await expect(region.getByText('Pack the kitchen')).toBeVisible()
  await expect(region.getByText('Return the keys')).toBeVisible()
})

test('Shift+click on a column sorts by it, as a click does', async ({ page }) => {
  await open(page, 'shift-click-sort')
  await page.getByRole('button', { name: 'Chore' }).click()
  await expect(page.getByTestId('address')).toHaveText('?sort=title%3Aasc')
  await page.getByRole('button', { name: 'Minutes' }).click({ modifiers: ['Shift'] })
  // Minutes alone (a number column starts descending, as on a plain click).
  await expect(page.getByTestId('address')).toHaveText(/^\?sort=minutes%3A(asc|desc)$/)
})

test('a group keeps its rows when another appears before it', async ({ page }) => {
  await open(page, 'groups-keep-their-place')
  const doing = page.locator('tbody[data-slot="table-group"]').filter({ hasText: 'Rake the leaves' })
  await doing.evaluate((element) => element.setAttribute('data-marked', ''))
  await page.getByRole('button', { name: 'Add A To Do' }).click()
  await expect(page.getByRole('cell', { name: 'Water the plants' })).toBeVisible()
  await expect(page.locator('tbody[data-marked]')).toContainText('Rake the leaves')
})

test('a layout and a page set in one handler both stay in the address', async ({ page }) => {
  await open(page, 'layout-and-page')
  await page.getByRole('button', { name: 'Cards On Page Two' }).click()
  await expect(page.getByTestId('address')).toContainText('page=2')
  await expect(page.getByTestId('address')).toContainText('layout=cards')
})

test('a form dialog stays while it saves: Esc neither closes it nor asks', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('http://localhost:6180/story.html?id=app-formdialog--default')
  const book = page.getByRole('dialog', { name: 'New Book' })
  await book.getByRole('textbox', { name: 'Title' }).fill('fail')
  await book.getByRole('button', { name: 'Add Book' }).click()
  await page.keyboard.press('Escape')
  await expect(discard(page)).toHaveCount(0)
  await expect(book).toBeVisible()
  await expect(book.getByRole('button', { name: 'Try Again' })).toBeVisible({ timeout: 5000 })
})
