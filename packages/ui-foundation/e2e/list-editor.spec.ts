import type { Page } from '@playwright/test'
import { expect, test } from './test'

// ListEditor's rows that open and its Duplicate (app/ListEditor): RowsThatOpen opens one row at a time, a
// refused item opens, Add and Duplicate open what they make; Default has no summary and no Duplicate.
const stories = {
  default: 'http://localhost:6180/story.html?id=app-listeditor--default',
  rows: 'http://localhost:6180/story.html?id=app-listeditor--rows-that-open',
  controlled: 'http://localhost:6180/story.html?id=app-listeditor--controlled',
  draft: 'http://localhost:6180/story.html?id=app-listeditor--draft',
  draftButtons: 'http://localhost:6180/story.html?id=app-listeditor--draft-buttons',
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

// On a phone each row shows the item and one ⋯ button whose menu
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

// A list saved as one draft (Draft: `menu="always"`, a header, the marks
// placed after the name; DraftButtons: the row buttons beside each row from
// md up, the marks at the row's end). Mow the lawn starts removed, with a
// question under it; Weed the path is edited, Sow the lettuce new, and
// Prune the roses changed elsewhere.
test.describe('a draft list', () => {
  async function draft(page: Page, story: 'draft' | 'draftButtons', width = 1280) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(stories[story])
    await expect(page.getByRole('heading', { level: 1, name: /^Garden week/ })).toBeVisible()
  }
  const jobs = (page: Page) => page.getByRole('list', { name: 'Jobs' })
  const row = (page: Page, text: string) => jobs(page).getByRole('listitem').filter({ hasText: text })
  const value = (page: Page) => page.getByTestId('draft')
  const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? null)
  // Whether the element, or anything around it inside its row, strikes its text through.
  const struck = (locator: ReturnType<Page['locator']>) =>
    locator.evaluate((element) => {
      for (let at: Element | null = element; at && at.tagName !== 'LI'; at = at.parentElement) {
        if (getComputedStyle(at).textDecorationLine.includes('line-through')) return true
      }
      return false
    })
  const menuItems = (page: Page) => page.getByRole('menuitem').allTextContents()

  for (const story of ['draft', 'draftButtons'] as const) {
    test(`${story}: a removed item is struck through, marked Removed, and has only Undo`, async ({ page }) => {
      await draft(page, story)
      const mow = row(page, 'Mow the lawn')
      await expect(mow).toHaveAttribute('data-removed', '')
      expect(await struck(mow.getByText('Mow the lawn'))).toBe(true)
      await expect(mow.getByText('Removed', { exact: true }).locator('visible=true')).toHaveCount(1)
      await expect(mow.getByRole('button', { name: /^(Move|Remove|Duplicate|Actions)/ })).toHaveCount(0)
      await expect(mow.getByRole('button', { name: 'Undo removing Mow the lawn', exact: true })).toBeVisible()

      await mow.getByRole('button', { name: 'Undo removing Mow the lawn', exact: true }).click()
      await expect(value(page)).toHaveText('water, weed, mow, prune, compost, seed')
      await expect(mow).not.toHaveAttribute('data-removed')
      expect(await struck(mow.getByText('Mow the lawn'))).toBe(false)
      await expect(mow.getByRole('button', { name: 'Actions for Mow the lawn', exact: true })).toBeVisible()
    })

    test(`${story}: the question under a removed row isn't struck through`, async ({ page }) => {
      await draft(page, story)
      const question = row(page, 'Mow the lawn').getByText('Remove it:')
      await expect(question).toBeVisible()
      expect(await struck(question)).toBe(false)
      expect(await struck(row(page, 'Mow the lawn').getByRole('button', { name: 'Every Week' }))).toBe(false)
    })

    // A line-through reaches flex items under the box that sets it, so the
    // computed style can't say whether a badge is crossed: each badge is
    // drawn with the row's strike and without it, and must look the same.
    // The text, drawn the same way, must not (the strike is there to take).
    test(`${story}: a removed row's strike crosses its text, never its badges`, async ({ page }) => {
      await draft(page, story)
      const mow = row(page, 'Mow the lawn')
      const badges = [mow.getByText('Removed', { exact: true }).locator('visible=true')]
      if (story === 'draft') badges.push(mow.getByText('Weekly', { exact: true }))
      const text = story === 'draft' ? mow.getByText('Front and back', { exact: true }) : mow.getByText('Mow the lawn · Saturday')
      for (const badge of badges) await expect(badge).toBeVisible()
      const struckBadges = await Promise.all(badges.map((badge) => badge.screenshot()))
      const struckText = await text.screenshot()
      await mow.evaluate((li) => {
        for (const element of [li, ...li.querySelectorAll<HTMLElement>('*')]) {
          if (getComputedStyle(element).textDecorationLine.includes('line-through')) (element as HTMLElement).style.textDecorationLine = 'none'
        }
      })
      expect((await text.screenshot()).equals(struckText)).toBe(false)
      for (const [at, badge] of badges.entries()) expect((await badge.screenshot()).equals(struckBadges[at]!), `badge ${at}`).toBe(true)
    })
  }

  test('Remove puts the focus on Undo, and Undo puts it back on the ⋯ (menu="always")', async ({ page }) => {
    await draft(page, 'draft')
    await page.getByRole('button', { name: 'Actions for Water the beds', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Remove' }).click()
    await expect(value(page)).toHaveText('water (removed), weed, mow (removed), prune, compost, seed')
    await expect.poll(() => focused(page)).toBe('Undo removing Water the beds')
    await page.keyboard.press('Enter')
    await expect(value(page)).toHaveText('water, weed, mow (removed), prune, compost, seed')
    await expect.poll(() => focused(page)).toBe('Actions for Water the beds')
  })

  test('Remove puts the focus on Undo, and Undo puts it back on Remove (row buttons)', async ({ page }) => {
    await draft(page, 'draftButtons')
    await page.getByRole('button', { name: 'Remove Turn the compost', exact: true }).click()
    await expect(value(page)).toHaveText('water, weed, mow (removed), prune, compost (removed), seed')
    expect(await focused(page)).toBe('Undo removing Turn the compost')
    await page.keyboard.press('Enter')
    expect(await focused(page)).toBe('Remove Turn the compost')
    // A new item isn't kept removed: the app drops it, and the focus goes to the row now in its place, else the one before.
    await page.getByRole('button', { name: 'Remove Sow the lettuce', exact: true }).click()
    await expect(value(page)).toHaveText('water, weed, mow (removed), prune, compost')
    expect(await focused(page)).toBe('Remove Turn the compost')
  })

  test('moves pass over a removed item, and the announcement counts live rows', async ({ page }) => {
    await draft(page, 'draftButtons')
    await expect(page.getByRole('button', { name: 'Move Water the beds up', exact: true })).toHaveAttribute('aria-disabled', 'true')
    await expect(page.getByRole('button', { name: 'Move Sow the lettuce down', exact: true })).toHaveAttribute('aria-disabled', 'true')

    // Weed the path is above the removed Mow the lawn: Down swaps it with Prune the roses.
    await page.getByRole('button', { name: 'Move Weed the path down', exact: true }).click()
    await expect(value(page)).toHaveText('water, mow (removed), prune, weed, compost, seed')
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'Weed the path, 3 of 5' })).toHaveCount(1)
    expect(await focused(page)).toBe('Move Weed the path down')

    // And Up from Prune the roses passes over it to the top.
    await page.getByRole('button', { name: 'Move Prune the roses up', exact: true }).click()
    await expect(value(page)).toHaveText('prune, water, mow (removed), weed, compost, seed')
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'Prune the roses, 1 of 5' })).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Move Prune the roses up', exact: true })).toHaveAttribute('aria-disabled', 'true')
  })

  for (const width of [390, 1280]) {
    test(`${width}px: the row menu's items come first in the ⋯ (menu="always")`, async ({ page }) => {
      await draft(page, 'draft', width)
      await page.getByRole('button', { name: 'Actions for Weed the path', exact: true }).click()
      expect(await menuItems(page)).toEqual(['Rename', 'Change How Much', 'Next Week', 'Move Up', 'Move Down', 'Remove'])
      await expect(page.getByRole('menu').getByText('Edit', { exact: true })).toBeVisible()
      await page.getByRole('menuitem', { name: 'Rename' }).click()
      await expect(page.getByTestId('last-action')).toHaveText('Rename Weed the path')
    })

    test(`${width}px: the row menu's items come first in the ⋯ (row buttons)`, async ({ page }) => {
      await draft(page, 'draftButtons', width)
      await page.getByRole('button', { name: 'Actions for Weed the path', exact: true }).click()
      expect(await menuItems(page)).toEqual(['Rename', 'Change How Much', 'Next Week', 'Move Up', 'Move Down', 'Remove'])
      await page.getByRole('menuitem', { name: 'Next Week' }).click()
      await expect(page.getByTestId('last-action')).toHaveText('Move Weed the path to next week')
    })
  }

  test('1280px: with a row menu, a ⋯ follows the row buttons', async ({ page }) => {
    await draft(page, 'draftButtons')
    const weed = row(page, 'Weed the path')
    const remove = (await weed.getByRole('button', { name: 'Remove Weed the path', exact: true }).boundingBox())!
    const actions = (await weed.getByRole('button', { name: 'Actions for Weed the path', exact: true }).boundingBox())!
    expect(actions.x).toBeGreaterThan(remove.x)
  })

  test('menu="always": no row buttons at 1280px, and a 44px ⋯ at 390px', async ({ page }) => {
    await draft(page, 'draft')
    await expect(jobs(page).getByRole('button', { name: /^(Move|Remove|Duplicate) / })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Actions for Water the beds', exact: true })).toBeVisible()

    await draft(page, 'draft', 390)
    const box = (await page.getByRole('button', { name: 'Actions for Water the beds', exact: true }).boundingBox())!
    expect(box.width).toBe(44)
    expect(box.height).toBe(44)
    await expect(jobs(page).getByRole('button', { name: /^(Move|Remove|Duplicate) / })).toHaveCount(0)
  })

  test('the marks show where ListEditorMarks puts them, and New and Edited rows carry data-mark', async ({ page }) => {
    await draft(page, 'draft')
    const weed = row(page, 'Weed the path')
    await expect(weed).toHaveAttribute('data-mark', 'changed')
    await expect(row(page, 'Sow the lettuce')).toHaveAttribute('data-mark', 'new')
    await expect(row(page, 'Prune the roses')).toHaveAttribute('data-conflict', '')
    await expect(row(page, 'Prune the roses')).not.toHaveAttribute('data-mark')
    await expect(row(page, 'Mow the lawn')).not.toHaveAttribute('data-mark')
    await expect(row(page, 'Water the beds')).not.toHaveAttribute('data-mark')
    // Placed after the name, inside the item's first column; the row's own end has none showing.
    await expect(weed.locator('[data-marks-placed]')).toHaveText('Edited')
    await expect(weed.getByText('Edited', { exact: true })).toHaveCount(2)
    await expect(weed.getByText('Edited', { exact: true }).locator('visible=true')).toHaveCount(1)
    const name = (await weed.getByText('Weed the path').boundingBox())!
    const badge = (await weed.locator('[data-marks-placed]').boundingBox())!
    expect(badge.x).toBeGreaterThan(name.x)
    expect(badge.x).toBeLessThan((await weed.getByText('1 bucket').boundingBox())!.x)
    await expect(row(page, 'Prune the roses').locator('[data-marks-placed]')).toHaveText('Changed Elsewhere')
    await expect(row(page, 'Sow the lettuce').locator('[data-marks-placed]')).toHaveText('New')

    // Save Changes: the removed row goes, and the marks with it.
    await page.getByRole('button', { name: 'Save Changes' }).click()
    await expect(value(page)).toHaveText('water, weed, prune, compost, seed')
    await expect(jobs(page).locator('[data-mark], [data-removed]')).toHaveCount(0)
    await expect(jobs(page).locator('[data-slot="list-editor-marks"]')).toHaveCount(0)
  })

  test('without ListEditorMarks, the marks are at the row\'s end, before its buttons', async ({ page }) => {
    await draft(page, 'draftButtons')
    const weed = row(page, 'Weed the path')
    const marks = weed.locator('[data-slot="list-editor-marks"]')
    await expect(marks).toHaveText('Edited')
    await expect(marks).not.toHaveAttribute('data-marks-placed')
    const badge = (await marks.boundingBox())!
    const up = (await weed.getByRole('button', { name: 'Move Weed the path up', exact: true }).boundingBox())!
    expect(badge.x + badge.width).toBeLessThanOrEqual(up.x)
    expect(up.x - (badge.x + badge.width)).toBeLessThan(16)
    await expect(row(page, 'Mow the lawn').locator('[data-slot="list-editor-marks"]')).toHaveText('Removed')
  })

  test('the header shows from md up, lined up with the rows, and hides on a phone', async ({ page }) => {
    await draft(page, 'draft')
    const header = page.locator('[data-slot="list-editor-header"]')
    await expect(header).toBeVisible()
    await expect(header).toHaveAttribute('aria-hidden', 'true')
    for (const [column, cell] of [
      ['Job', 'Water the beds'],
      ['How Much', '20 minutes'],
      ['When', 'Daily, morning'],
    ] as const) {
      const name = (await header.getByText(column, { exact: true }).boundingBox())!
      for (const text of [cell]) {
        const value = (await jobs(page).getByText(text, { exact: true }).boundingBox())!
        expect(Math.abs(name.x - value.x)).toBeLessThanOrEqual(1)
      }
    }
    // The removed row's columns line up too: its Undo is no wider than the ⋯'s room.
    const amount = (await row(page, 'Mow the lawn').getByText('Front and back').boundingBox())!
    const other = (await row(page, 'Turn the compost').getByText('1 heap').boundingBox())!
    expect(Math.abs(amount.x - other.x)).toBeLessThanOrEqual(1)

    await draft(page, 'draft', 390)
    await expect(header).toBeHidden()
  })
})
