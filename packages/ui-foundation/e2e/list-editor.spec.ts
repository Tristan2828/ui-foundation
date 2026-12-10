import type { Page } from '@playwright/test'
import { expect, test } from './test'

// ListEditor's rows that open and its Duplicate (app/ListEditor): RowsThatOpen opens one row at a time, a
// refused item opens, Add and Duplicate open what they make; Default has no summary and no Duplicate.
const stories = {
  default: 'http://localhost:6180/story.html?id=app-listeditor--default',
  rows: 'http://localhost:6180/story.html?id=app-listeditor--rows-that-open',
  controlled: 'http://localhost:6180/story.html?id=app-listeditor--controlled',
}

async function open(page: Page, story: keyof typeof stories, heading: string) {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(stories[story])
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
}

// An exercise's summary line, by position ("exercise 2: Back squat · …").
const line = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^exercise ${n}: `) })
const nameBox = (page: Page, n: number) => page.getByRole('textbox', { name: `Exercise ${n} name` })

test('without summary or onDuplicate, every item shows its fields as before', async ({ page }) => {
  await open(page, 'default', 'Pack for the trip')
  const list = page.getByRole('list', { name: 'Checklist' })
  await expect(page.getByRole('textbox', { name: 'Item 1 text' })).toHaveValue('Spare cables')
  await expect(page.getByRole('textbox', { name: 'Item 2 text' })).toHaveValue('Rain jacket')
  await expect(list.locator('[aria-expanded]:not([data-slot="list-editor-row-menu"])')).toHaveCount(0)
  await expect(list.getByRole('button', { name: /^Duplicate/ })).toHaveCount(0)
  await expect(list.getByRole('button', { name: 'Remove item 2', exact: true })).toBeEnabled()

  await page.getByRole('button', { name: 'Add Item', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Item 3 text' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Item 1 text' })).toBeVisible()
})

test('one item is open at a time, and its line closes it again', async ({ page }) => {
  await open(page, 'rows', 'Leg day')
  await expect(line(page, 2)).toHaveAccessibleName('exercise 2: Back squat · 3 × 8 at 60 kg')
  await expect(page.getByRole('list', { name: 'Exercises' }).locator('[aria-expanded="true"]')).toHaveCount(0)
  await expect(nameBox(page, 2)).toHaveCount(0)

  await line(page, 2).click()
  await expect(line(page, 2)).toHaveAttribute('aria-expanded', 'true')
  await expect(nameBox(page, 2)).toHaveValue('Back squat')
  // The line names the fields it opens.
  const controls = await line(page, 2).getAttribute('aria-controls')
  await expect(page.locator(`[id="${controls}"]`).getByRole('textbox', { name: 'Exercise 2 name' })).toBeVisible()

  await line(page, 5).click()
  await expect(line(page, 5)).toHaveAttribute('aria-expanded', 'true')
  await expect(line(page, 2)).toHaveAttribute('aria-expanded', 'false')
  await expect(nameBox(page, 2)).toHaveCount(0)
  await expect(nameBox(page, 5)).toHaveValue('Leg press')

  await line(page, 5).click()
  await expect(line(page, 5)).toHaveAttribute('aria-expanded', 'false')
  await expect(nameBox(page, 5)).toHaveCount(0)
})

test('Enter on a line opens it, and the summary follows what is typed', async ({ page }) => {
  await open(page, 'rows', 'Leg day')
  await line(page, 1).focus()
  await page.keyboard.press('Enter')
  await expect(line(page, 1)).toHaveAttribute('aria-expanded', 'true')
  await nameBox(page, 1).fill('Goblet squat')
  await expect(line(page, 1)).toHaveAccessibleName('exercise 1: Goblet squat · 1 × 10 at 40 kg')
})

test('the open item stays open while it moves', async ({ page }) => {
  await open(page, 'rows', 'Leg day')
  await line(page, 4).click()
  await expect(nameBox(page, 4)).toHaveValue('Romanian deadlift')

  await page.getByRole('button', { name: 'Move exercise 4 up', exact: true }).click()
  await expect(line(page, 3)).toHaveAttribute('aria-expanded', 'true')
  await expect(nameBox(page, 3)).toHaveValue('Romanian deadlift')
  await expect(line(page, 4)).toHaveAttribute('aria-expanded', 'false')

  await page.getByRole('button', { name: 'Move exercise 3 down', exact: true }).click()
  await page.getByRole('button', { name: 'Move exercise 4 down', exact: true }).click()
  await expect(line(page, 5)).toHaveAttribute('aria-expanded', 'true')
  await expect(nameBox(page, 5)).toHaveValue('Romanian deadlift')
})

test('items the save refuses open to show why, and stay open while they are fixed', async ({ page }) => {
  await open(page, 'rows', 'Leg day')
  await line(page, 2).click()
  await nameBox(page, 2).fill('')
  await line(page, 4).click()
  await nameBox(page, 4).fill('')
  await line(page, 6).click()
  await expect(line(page, 2)).toHaveAttribute('aria-expanded', 'false')
  await expect(line(page, 4)).toHaveAttribute('aria-expanded', 'false')

  // Both refused items open together. The form's focus on the first error
  // goes into exercise 2, which makes it the open one, so exercise 6 closes.
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(line(page, 2)).toHaveAttribute('aria-expanded', 'true')
  await expect(line(page, 4)).toHaveAttribute('aria-expanded', 'true')
  await expect(nameBox(page, 2)).toBeFocused()
  await expect(line(page, 6)).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByText('Name the exercise.')).toHaveCount(2)
  await expect(page.getByTestId('workout-saved')).toHaveText('nothing yet')

  // Fixing one: its error clears, and the item being typed in stays open
  // (it's the open one); the other still shows its error.
  await nameBox(page, 2).fill('Front squat')
  await expect(page.getByText('Name the exercise.')).toHaveCount(1)
  await expect(line(page, 2)).toHaveAttribute('aria-expanded', 'true')
  await expect(nameBox(page, 2)).toBeFocused()
  await expect(line(page, 4)).toHaveAttribute('aria-expanded', 'true')

  // Fixing the other moves the open item to it; exercise 2 closes.
  await nameBox(page, 4).fill('Deadlift')
  await expect(page.getByText('Name the exercise.')).toHaveCount(0)
  await expect(line(page, 4)).toHaveAttribute('aria-expanded', 'true')
  await expect(line(page, 2)).toHaveAttribute('aria-expanded', 'false')
})

test('Add opens the new item and closes the open one', async ({ page }) => {
  await open(page, 'rows', 'Leg day')
  await line(page, 3).click()
  await page.getByRole('button', { name: 'Add Exercise', exact: true }).click()
  await expect(line(page, 9)).toHaveAttribute('aria-expanded', 'true')
  await expect(line(page, 9)).toHaveAccessibleName('exercise 9: New exercise · 3 × 10')
  await expect(nameBox(page, 9)).toBeVisible()
  await expect(line(page, 3)).toHaveAttribute('aria-expanded', 'false')
})

test('Duplicate inserts the copy after its original and opens it, until the max', async ({ page }) => {
  await open(page, 'rows', 'Leg day')
  await line(page, 2).click()
  await page.getByRole('button', { name: 'Duplicate exercise 4', exact: true }).click()

  await expect(page.getByRole('list', { name: 'Exercises' }).getByRole('listitem')).toHaveCount(9)
  await expect(line(page, 4)).toHaveAccessibleName('exercise 4: Romanian deadlift · 3 × 10 at 50 kg')
  await expect(line(page, 5)).toHaveAccessibleName('exercise 5: Romanian deadlift · 3 × 10 at 50 kg')
  await expect(line(page, 6)).toHaveAccessibleName('exercise 6: Leg press · 4 × 12 at 100 kg')
  await expect(line(page, 5)).toHaveAttribute('aria-expanded', 'true')
  await expect(line(page, 4)).toHaveAttribute('aria-expanded', 'false')
  await expect(line(page, 2)).toHaveAttribute('aria-expanded', 'false')

  // The copy is its own item: changing it leaves the original as it was.
  await page.getByRole('spinbutton', { name: 'Exercise 5 weight (kg)' }).fill('55')
  await expect(line(page, 5)).toHaveAccessibleName('exercise 5: Romanian deadlift · 3 × 10 at 55 kg')
  await expect(line(page, 4)).toHaveAccessibleName('exercise 4: Romanian deadlift · 3 × 10 at 50 kg')

  // The tenth item reaches the max: Duplicate and Add both stop.
  await page.getByRole('button', { name: 'Duplicate exercise 9', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Exercises' }).getByRole('listitem')).toHaveCount(10)
  await expect(line(page, 10)).toHaveAttribute('aria-expanded', 'true')
  for (const n of [1, 5, 10]) {
    await expect(page.getByRole('button', { name: `Duplicate exercise ${n}`, exact: true })).toBeDisabled()
  }
  await expect(page.getByRole('button', { name: 'Add Exercise', exact: true })).toBeDisabled()

  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByTestId('workout-saved')).toContainText('"weight":55')
})

// On a phone (#628) each row shows the item and one ⋯ button whose menu
// holds Move Up, Move Down and Remove, so a long item keeps the row's width;
// from md up the buttons sit beside it.
test.describe('a phone row', () => {
  async function phone(page: Page) {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto(stories.default)
    await expect(page.getByRole('heading', { level: 1, name: 'Pack for the trip' })).toBeVisible()
  }
  const actions = (page: Page, n: number) => page.getByRole('button', { name: `Actions for item ${n}`, exact: true })

  test('390px: one ⋯ per row, no row buttons, and the item takes the width', async ({ page }) => {
    await phone(page)
    const list = page.getByRole('list', { name: 'Checklist' })
    await expect(actions(page, 1)).toBeVisible()
    await expect(list.getByRole('button', { name: /^(Move|Remove)/ })).toHaveCount(0)
    const row = (await list.getByRole('listitem').first().boundingBox())!
    const box = (await page.getByRole('textbox', { name: 'Item 1 text' }).boundingBox())!
    // Only the ⋯ (32px) and its gap beside the item.
    expect(row.width - box.width).toBeLessThanOrEqual(40)
  })

  test('390px: the menu moves and removes', async ({ page }) => {
    await phone(page)
    await actions(page, 1).click()
    await expect(page.getByRole('menuitem', { name: 'Move Up' })).toBeDisabled()
    await page.getByRole('menuitem', { name: 'Move Down' }).click()
    await expect(page.getByRole('textbox', { name: 'Item 1 text' })).toHaveValue('Rain jacket')
    await expect(page.getByRole('textbox', { name: 'Item 2 text' })).toHaveValue('Spare cables')
    await actions(page, 2).click()
    await page.getByRole('menuitem', { name: 'Remove' }).click()
    await expect(page.getByRole('textbox', { name: 'Item 2 text' })).toHaveCount(0)
    await expect(page.getByRole('textbox', { name: 'Item 1 text' })).toHaveValue('Rain jacket')
  })

  test('1280px: the row buttons beside the item, no ⋯', async ({ page }) => {
    await open(page, 'default', 'Pack for the trip')
    await expect(page.getByRole('button', { name: 'Move item 1 down', exact: true })).toBeVisible()
    await expect(actions(page, 1)).toBeHidden()
  })
})

// A list held as plain state through useListRows, named by itemNoun.
test.describe('a controlled list (useListRows, itemNoun)', () => {
  const value = (page: Page) => page.getByTestId('links')
  const box = (page: Page, n: number) => page.getByRole('textbox', { name: `Link ${n}`, exact: true })
  const focused = (page: Page) =>
    page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim() ?? null)

  test('the rows and Add are named from the noun', async ({ page }) => {
    await open(page, 'controlled', 'Links')
    await expect(page.getByRole('button', { name: 'Move link 2 up' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove link 3' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Duplicate link 1' })).toBeVisible()
    await page.getByRole('button', { name: 'Add link' }).click()
    await expect(value(page)).toHaveText('["example.com","docs.example.com","status.example.com",""]')
  })

  test('a moved row keeps its own box, not the box at its old place', async ({ page }) => {
    await open(page, 'controlled', 'Links')
    // Marks the second row's box element, then moves that row up.
    await box(page, 2).evaluate((element) => element.setAttribute('data-mark', 'moved'))
    await page.getByRole('button', { name: 'Move link 2 up' }).click()
    await expect(value(page)).toHaveText('["docs.example.com","example.com","status.example.com"]')
    await expect(box(page, 1)).toHaveAttribute('data-mark', 'moved')
    await expect(box(page, 1)).toHaveValue('docs.example.com')
    await expect(box(page, 2)).not.toHaveAttribute('data-mark', 'moved')
  })

  test('Down keeps the focus all the way to the end, and says where the row went', async ({ page }) => {
    await open(page, 'controlled', 'Links')
    await page.getByRole('button', { name: 'Move link 1 down' }).focus()
    await page.keyboard.press('Enter')
    expect(await focused(page)).toBe('Move link 2 down')
    await page.keyboard.press('Enter')
    expect(await focused(page)).toBe('Move link 3 down')
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'link 3, 3 of 3' })).toHaveCount(1)
    // At the end: disabled, and the focus is still on it.
    const down = page.getByRole('button', { name: 'Move link 3 down' })
    await expect(down).toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('Enter')
    expect(await focused(page)).toBe('Move link 3 down')
    await expect(value(page)).toHaveText('["docs.example.com","status.example.com","example.com"]')
  })

  test('Remove puts the focus on the row now in its place, then the one before, then Add', async ({ page }) => {
    await open(page, 'controlled', 'Links')
    await page.getByRole('button', { name: 'Remove link 2' }).click()
    await expect(value(page)).toHaveText('["example.com","status.example.com"]')
    expect(await focused(page)).toBe('Remove link 2')
    await page.keyboard.press('Enter')
    expect(await focused(page)).toBe('Remove link 1')
    await page.keyboard.press('Enter')
    expect(await focused(page)).toBe('Add link')
    await expect(page.getByText('Nothing added yet.')).toBeVisible()
  })

  test('on a phone, the row menu moves the row and Remove keeps the focus in the list', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto(stories.controlled)
    await page.getByRole('button', { name: 'Actions for link 1' }).click()
    await page.getByRole('menuitem', { name: 'Move Down' }).click()
    await expect(value(page)).toHaveText('["docs.example.com","example.com","status.example.com"]')
    await page.getByRole('button', { name: 'Actions for link 2' }).click()
    await page.getByRole('menuitem', { name: 'Remove' }).click()
    await expect(value(page)).toHaveText('["docs.example.com","status.example.com"]')
    await expect.poll(() => focused(page)).toBe('Actions for link 2')
  })
})
