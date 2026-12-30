import type { Locator, Page } from '@playwright/test'
import AxeBuilder from './axe'
import { focusSettled } from './editor-timing'
import { expect, test } from './test'
import { waitForTransitions } from '../src/testing/transitions'

// EditInPlaceScope (app/EditInPlaceScope stories), in a real browser: an
// always-editable note on a page of the app's own, with no EntityView or
// DataTable around it, saving the way cell pattern 18 promises. The second
// story is two notes in one scope, one hidden, as a notes app's tabs; the
// third, the same with each tab its own URL (`staysOnPage`). Axe in both
// themes is e2e/fixtures-visual.spec.ts's COMPOSITE_STORIES.
const story = (id: string) => `http://localhost:6180/story.html?id=app-editinplacescope--${id}`

async function open(page: Page, id: string) {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(story(id))
  await expect(page.getByRole('link', { name: 'All Notes' })).toBeVisible()
}

async function typeAtEnd(page: Page, editor: Locator, text: string) {
  await editor.locator('p').last().click()
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.type(text)
}

// The lost edit's title: what was typed has left the page unsaved.
const LOST_SHOPPING = "Shopping wasn't saved and is no longer on the page"

const saves = (page: Page, id: string) => page.getByTestId(`${id}-saves`)
const saved = (page: Page, id: string) => page.getByTestId(`${id}-saved`)
// From outside the editor without taking the caret from it: a click on
// the button would move focus, and leaving the note saves on its own.
const press = (page: Page, name: string) => page.getByRole('button', { name }).dispatchEvent('click')

test.describe('EditInPlaceScope, one note that autosaves', () => {
  test('typing saves with no click away, and the note stays editable while saving', async ({ page }) => {
    await open(page, 'note')
    const editor = page.getByRole('textbox', { name: 'Shopping' })
    await expect(editor).toBeVisible()
    await expect(page.getByRole('button', { name: 'Edit Shopping' })).toHaveCount(0)

    await typeAtEnd(page, editor, ' And tea.')
    // Watched every frame: the 500ms "Saving…" is easy to step over.
    await page.waitForFunction(() => [...document.querySelectorAll('[role=status]')].some((s) => s.textContent === 'Saving…'), undefined, {
      polling: 'raf',
      timeout: 5000,
    })
    await expect(editor).toBeFocused()
    await expect(editor).toHaveAttribute('aria-readonly', 'false')
    await page.keyboard.type(' And jam.')
    await expect(saved(page, 'shopping')).toHaveText('Milk, eggs and bread. And tea. And jam.', { timeout: 5000 })
    await expect(saves(page, 'shopping')).toHaveText('2')
    await expect(editor).toBeFocused()
  })

  test('a refusal keeps exactly what was typed, with the reason', async ({ page }) => {
    await open(page, 'note')
    const editor = page.getByRole('textbox', { name: 'Shopping' })
    await typeAtEnd(page, editor, ' refuse')
    await expect(page.getByText('The server refused it, as a server would.').first()).toBeVisible({ timeout: 5000 })
    await expect(editor).toContainText('Milk, eggs and bread. refuse')
    await expect(editor).toHaveAttribute('aria-invalid', 'true')
    await expect(saved(page, 'shopping')).toHaveText('Milk, eggs and bread.')
  })

  test('leaving the page saves first and goes on, asking only when the save fails', async ({ page }) => {
    await open(page, 'note')
    const editor = page.getByRole('textbox', { name: 'Shopping' })
    await typeAtEnd(page, editor, ' refuse')
    await page.getByRole('link', { name: 'All Notes' }).click()
    const prompt = page.getByRole('dialog', { name: 'Discard your changes?' })
    await expect(prompt).toBeVisible({ timeout: 5000 })
    await prompt.getByRole('button', { name: 'Keep Editing' }).click()
    await expect(prompt).toHaveCount(0)

    await editor.locator('p').last().click()
    await page.keyboard.press('ControlOrMeta+End')
    for (let i = 0; i < ' refuse'.length; i++) await page.keyboard.press('Backspace')
    await page.keyboard.type(' And tea.')
    await page.getByRole('link', { name: 'All Notes' }).click()
    await expect(page.getByText('All notes', { exact: true })).toBeVisible({ timeout: 5000 })
    await expect(prompt).toHaveCount(0)
  })

  test('a value saved elsewhere under unsaved typing says so, and nothing saves over it until a pick', async ({ page }) => {
    await open(page, 'note')
    const editor = page.getByRole('textbox', { name: 'Shopping' })
    await typeAtEnd(page, editor, ' Mine.')
    await press(page, 'Change Shopping Elsewhere')
    // Said under the note, and in a toast.
    await expect(page.getByRole('alert').filter({ hasText: /changed elsewhere/ })).toBeVisible()
    // eslint-disable-next-line no-restricted-properties -- checks nothing saves past the pause: nothing to wait on
    await page.waitForTimeout(2000)
    await expect(saves(page, 'shopping')).toHaveText('0')
    await expect(saved(page, 'shopping')).toContainText('Added in another tab.')

    await page.getByRole('button', { name: 'Show Saved' }).click()
    await expect(editor).toContainText('Added in another tab.')
    await expect(editor).not.toContainText('Mine.')
    await expect(saves(page, 'shopping')).toHaveText('0')
  })

  test('"Keep Mine" keeps both: what was typed, laid onto the value saved elsewhere', async ({ page }) => {
    await open(page, 'note')
    const editor = page.getByRole('textbox', { name: 'Shopping' })
    await typeAtEnd(page, editor, ' Mine.')
    await press(page, 'Change Shopping Elsewhere')
    await page.getByRole('button', { name: 'Keep Mine' }).click()
    await expect(editor).toContainText('Mine.')
    await expect(editor).toContainText('Added in another tab.')
    await expect(saves(page, 'shopping')).toHaveText('1', { timeout: 5000 })
    await expect(saved(page, 'shopping')).toContainText('Milk, eggs and bread. Mine.')
    await expect(saved(page, 'shopping')).toContainText('Added in another tab.')
  })

  test('a note taken off the page mid-typing still saves what was typed', async ({ page }) => {
    await open(page, 'note')
    const editor = page.getByRole('textbox', { name: 'Shopping' })
    await typeAtEnd(page, editor, ' And tea.')
    // At once, inside the pause: nothing has been sent yet.
    await press(page, 'Close Shopping')
    await expect(editor).toHaveCount(0)
    await expect(saved(page, 'shopping')).toHaveText('Milk, eggs and bread. And tea.', { timeout: 5000 })
    await expect(saves(page, 'shopping')).toHaveText('1')
  })

  test('a note taken off the page whose save is then refused says so, and offers what was typed', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await open(page, 'note')
    const editor = page.getByRole('textbox', { name: 'Shopping' })
    await typeAtEnd(page, editor, ' refuse this')
    await press(page, 'Close Shopping')
    await expect(editor).toHaveCount(0)
    const lost = page.locator('[data-sonner-toast]').filter({ hasText: LOST_SHOPPING })
    await expect(lost).toBeVisible({ timeout: 5000 })
    // Not the title of a refusal on the page, which can still be retried.
    await expect(lost).not.toContainText("Couldn't save")
    await expect(lost).toContainText('The server refused it, as a server would. Copy what you typed to keep it.')
    await expect(saves(page, 'shopping')).toHaveText('1')
    await expect(saved(page, 'shopping')).toHaveText('Milk, eggs and bread.')
    // It stays until it's dealt with: nothing else holds the text now.
    // eslint-disable-next-line no-restricted-properties -- checks the toast stays past the usual lifetime: nothing to wait on
    await page.waitForTimeout(5000)
    await expect(lost).toBeVisible()
    await lost.getByRole('button', { name: 'Copy Text' }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Milk, eggs and bread. refuse this')
    await expect(lost).toHaveCount(0)
  })

  // Its second line is the reason and what to do, the only place either is
  // said: it reads on the popover in the themes and a palette's.
  for (const look of ['theme=light', 'theme=dark', 'palette=graphite-green']) {
    test(`the lost edit's toast passes contrast (${look})`, async ({ page }) => {
      await page.goto(`${story('note')}&${look}`)
      const editor = page.getByRole('textbox', { name: 'Shopping' })
      await typeAtEnd(page, editor, ' refuse this')
      await press(page, 'Close Shopping')
      const lost = page.locator('[data-sonner-toast]').filter({ hasText: LOST_SHOPPING })
      await expect(lost.locator('[data-description]')).toBeVisible({ timeout: 5000 })
      await waitForTransitions(page)
      const axe = await new AxeBuilder({ page }).include('[data-sonner-toaster]').withRules(['color-contrast']).analyze()
      expect(axe.violations).toEqual([])
      // Measured, not left out as something axe couldn't tell.
      expect(axe.passes.flatMap((rule) => rule.nodes.map((node) => node.html)).join()).toContain('data-description')
    })
  }

  test('a note taken off the page after its save was refused tries once more, then says so', async ({ page }) => {
    await open(page, 'note')
    const editor = page.getByRole('textbox', { name: 'Shopping' })
    await typeAtEnd(page, editor, ' refuse')
    await expect(saves(page, 'shopping')).toHaveText('1', { timeout: 5000 })
    await press(page, 'Close Shopping')
    await expect(saves(page, 'shopping')).toHaveText('2', { timeout: 5000 })
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Copy Text' })).toBeVisible()
  })
})

test.describe('EditInPlaceScope, two notes in one scope (tabs)', () => {
  test('both editors stay mounted; each saves its own text, the hidden one included', async ({ page }) => {
    await open(page, 'two-notes')
    const shopping = page.getByTestId('shopping-pane')
    const packing = page.getByTestId('packing-pane')
    await expect(shopping.getByRole('textbox', { name: 'Shopping' })).toBeVisible()
    // The tab behind is mounted, editor and all, and hidden.
    await expect(packing.getByRole('textbox', { name: 'Packing', includeHidden: true })).toHaveCount(1)
    await expect(packing).toBeHidden()

    await typeAtEnd(page, shopping.getByRole('textbox', { name: 'Shopping' }), ' And tea.')
    await page.getByRole('button', { name: 'Packing', exact: true }).click()
    await expect(packing).toBeVisible()
    await expect(shopping).toBeHidden()
    await expect(saved(page, 'shopping')).toHaveText('Milk, eggs and bread. And tea.', { timeout: 5000 })

    const packingEditor = packing.getByRole('textbox', { name: 'Packing' })
    await typeAtEnd(page, packingEditor, ' Then desks.')
    await expect(saved(page, 'packing')).toHaveText('Pack the shared shelves first. Then desks.', { timeout: 5000 })
    await expect(saves(page, 'packing')).toHaveText('1')
    await expect(saves(page, 'shopping')).toHaveText('1')

    // Back to the first: its text was never rebuilt from the server's.
    await page.getByRole('button', { name: 'Shopping', exact: true }).click()
    await expect(shopping.getByRole('textbox', { name: 'Shopping' })).toContainText('Milk, eggs and bread. And tea.')
  })

  test('one leave guard for both: a refused save in the hidden tab asks once', async ({ page }) => {
    await open(page, 'two-notes')
    await typeAtEnd(page, page.getByTestId('shopping-pane').getByRole('textbox', { name: 'Shopping' }), ' refuse')
    await page.getByRole('button', { name: 'Packing', exact: true }).click()
    await page.getByRole('link', { name: 'All Notes' }).click()
    await expect(page.getByRole('dialog', { name: 'Discard your changes?' })).toHaveCount(1, { timeout: 5000 })
    await page.getByRole('button', { name: 'Keep Editing' }).click()
    await expect(page.getByRole('dialog', { name: 'Discard your changes?' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'All Notes' })).toBeVisible()
  })

  test('closing the tab in front mid-typing saves it, and the other comes to the front', async ({ page }) => {
    await open(page, 'two-notes')
    await typeAtEnd(page, page.getByTestId('shopping-pane').getByRole('textbox', { name: 'Shopping' }), ' And tea.')
    await press(page, 'Close Shopping')
    await expect(page.getByTestId('shopping-pane')).toHaveCount(0)
    await expect(page.getByTestId('packing-pane').getByRole('textbox', { name: 'Packing' })).toBeVisible()
    await expect(saved(page, 'shopping')).toHaveText('Milk, eggs and bread. And tea.', { timeout: 5000 })
    await expect(saves(page, 'shopping')).toHaveText('1')
    await expect(saves(page, 'packing')).toHaveText('0')
  })
})

test.describe('EditInPlaceScope, a long note changed elsewhere while the caret is not in it', () => {
  const long = (page: Page) => page.getByRole('textbox', { name: 'Long Note', includeHidden: true })
  // Where the caret is in the text it's in, and that line's place on screen.
  const caret = (page: Page) =>
    page.evaluate(() => {
      const selection = getSelection()
      const node = selection?.anchorNode
      const line = (node instanceof Element ? node : node?.parentElement)?.closest('p')
      const box = line?.getBoundingClientRect()
      return { line: line?.textContent ?? null, offset: selection?.anchorOffset, top: Math.round(box?.top ?? -1), scroll: Math.round(window.scrollY) }
    })

  async function caretInLine30(page: Page) {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(story('kept-place'))
    await expect(long(page)).toBeFocused()
    await expect.poll(async () => (await caret(page)).line).toContain('Line 60')
    await long(page).getByText('Line 30 of').click()
    await page.keyboard.press('Home')
    for (let press = 0; press < 7; press++) await page.keyboard.press('ArrowRight')
    const at = await caret(page)
    expect(at).toMatchObject({ line: 'Line 30 of a note longer than the screen.', offset: 7 })
    expect(at.scroll).toBeGreaterThan(200)
    return at
  }

  async function changedBehind(page: Page, change: string, shows: string) {
    await page.getByRole('button', { name: 'Shopping' }).click()
    const shopping = page.getByRole('textbox', { name: 'Shopping' })
    await expect(shopping).toBeFocused()
    await press(page, change)
    await expect(long(page)).toContainText(shows)
    // The change takes neither the focus nor the caret from the note in front.
    await expect(shopping).toBeFocused()
    expect((await caret(page)).line).toBe('Milk, eggs and bread.')
    await page.getByRole('button', { name: 'Long Note' }).click()
    await expect(long(page)).toBeFocused()
  }

  test('behind another tab: it comes back with the caret on its line, in view, and typing goes on there', async ({ page }) => {
    const before = await caretInLine30(page)
    await changedBehind(page, 'Put Lines Back Elsewhere', 'Put back 5.')
    const after = await caret(page)
    expect(after).toMatchObject({ line: before.line, offset: 7 })
    expect(after.top).toBeGreaterThan(0)
    expect(after.top).toBeLessThan(900)
    await page.keyboard.type('b')
    await expect(page.getByTestId('long-saved')).toContainText('Line 30b of a note', { timeout: 5000 })
  })

  test('behind another tab, the caret\'s own line reworded: the caret stays in that line and the page where it was', async ({ page }) => {
    const before = await caretInLine30(page)
    await changedBehind(page, 'Reword Line 30 Elsewhere', 'reworded')
    const after = await caret(page)
    expect(after).toEqual({ ...before, line: 'Line 30, reworded, of a note longer than the screen.' })
  })

  test('behind another tab, its line gone: the caret is in the nearest line left', async ({ page }) => {
    await caretInLine30(page)
    await page.getByRole('button', { name: 'Shopping' }).click()
    await press(page, 'Cut It Short Elsewhere')
    await expect(long(page)).toHaveText('Line 1.Line 2.')
    await page.getByRole('button', { name: 'Long Note' }).click()
    await expect(long(page)).toBeFocused()
    expect((await caret(page)).line).toBe('Line 2.')
  })

  test('in front, the focus in a search box: the box keeps it, the page stays, and the text gets its caret back on its line', async ({ page }) => {
    await caretInLine30(page)
    const search = page.getByRole('textbox', { name: 'Search' })
    await search.click()
    const scroll = (await caret(page)).scroll
    await page.keyboard.type('har')
    await press(page, 'Reword Line 30 Elsewhere')
    await expect(long(page)).toContainText('reworded')
    await page.keyboard.type('bor')
    await expect(search).toHaveValue('harbor')
    await expect(search).toBeFocused()
    expect((await caret(page)).scroll).toBe(scroll)
    await page.getByRole('button', { name: 'Long Note' }).click()
    await expect(long(page)).toBeFocused()
    expect(await caret(page)).toMatchObject({ line: 'Line 30, reworded, of a note longer than the screen.', offset: 7, scroll })
  })

  test('keys held for a new note go to it, not to a note started over meanwhile', async ({ page }) => {
    await caretInLine30(page)
    await page.getByRole('button', { name: 'Shopping' }).click()
    await expect(page.getByRole('textbox', { name: 'Shopping' })).toBeFocused()
    await press(page, 'Write a Note')
    await page.keyboard.type('Buy stamps')
    await expect(page.getByRole('textbox', { name: 'New Note' })).toHaveText('Buy stamps')
    await expect(page.getByRole('textbox', { name: 'New Note' })).toBeFocused()
    await expect(long(page)).not.toContainText('Buy')
  })
})

test.describe('EditInPlaceScope, each tab its own URL (staysOnPage)', () => {
  const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true })
  const dialog = (page: Page) => page.getByRole('dialog', { name: 'Discard your changes?' })

  test('moving to another tab mid-typing goes at once; the text behind saves itself', async ({ page }) => {
    await open(page, 'note-tabs')
    const shopping = page.getByTestId('shopping-pane')
    await typeAtEnd(page, shopping.getByRole('textbox', { name: 'Shopping' }), ' And tea.')
    await tab(page, 'Packing').click()
    await expect(page.getByTestId('packing-pane')).toBeVisible()
    // Not held for the save: it hasn't landed yet (each takes 500ms).
    await expect(saves(page, 'shopping')).toHaveText('0')
    await expect(shopping).toBeHidden()
    await expect(saved(page, 'shopping')).toHaveText('Milk, eggs and bread. And tea.', { timeout: 5000 })
  })

  test('a refused save never asks on a move between tabs, and keeps its text; leaving still asks', async ({ page }) => {
    await open(page, 'note-tabs')
    const shopping = page.getByTestId('shopping-pane')
    const editor = shopping.getByRole('textbox', { name: 'Shopping' })
    await typeAtEnd(page, editor, ' refuse')
    await expect(page.getByText('The server refused it, as a server would.').first()).toBeVisible({ timeout: 5000 })
    await tab(page, 'Packing').click()
    await expect(page.getByTestId('packing-pane')).toBeVisible()
    await expect(dialog(page)).toHaveCount(0)
    await tab(page, 'Shopping').click()
    await expect(shopping).toBeVisible()
    await expect(dialog(page)).toHaveCount(0)
    await expect(editor).toContainText('Milk, eggs and bread. refuse')

    await page.getByRole('link', { name: 'All Notes' }).click()
    await expect(dialog(page)).toBeVisible({ timeout: 5000 })
    await page.getByRole('button', { name: 'Keep Editing' }).click()
    await expect(editor).toContainText('Milk, eggs and bread. refuse')
  })

  test('closing a tab whose save is refused says so and tells the app (onLostEdit)', async ({ page }) => {
    await open(page, 'note-tabs')
    await typeAtEnd(page, page.getByTestId('shopping-pane').getByRole('textbox', { name: 'Shopping' }), ' refuse')
    await press(page, 'Close Shopping')
    await expect(page.getByTestId('packing-pane')).toBeVisible()
    await expect(dialog(page)).toHaveCount(0)
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: LOST_SHOPPING })).toBeVisible({ timeout: 5000 })
    await expect(page.getByTestId('lost-edits')).toHaveText(
      'Shopping: Milk, eggs and bread. refuse (The server refused it, as a server would.)',
    )
  })
})

// The note's routine save status on its top line (PlacedStatus:
// `saveStatusPlace` and <SaveStatus>), on a note taller than the screen.
// "Saving…" and "Saved" show there and nowhere under the field; a refusal
// and a conflict still show under it, pinned to the screen's bottom.
test.describe('EditInPlaceScope, the save status on the note’s top line', () => {
  const editor = (page: Page) => page.getByRole('textbox', { name: 'Long Note' })
  const topLine = (page: Page) => page.getByRole('banner', { name: 'Top line' }).or(page.locator('header[aria-label="Top line"]'))
  const underField = (page: Page) => page.locator('[data-slot="editable-value-status"]')

  async function typeAtTop(page: Page, text: string) {
    await editor(page).locator('p').first().click()
    await expect(editor(page)).toBeFocused()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.type(text)
  }

  test('"Saving…" then "Saved" on the top line, gone after a moment; nothing under the field or pinned', async ({ page }) => {
    await open(page, 'placed-status')
    // Taller than the screen: the line under it would be pinned.
    const box = (await editor(page).boundingBox())!
    expect(box.y + box.height).toBeGreaterThan(900)
    const status = page.getByRole('status', { name: 'Save Status' })
    // One status by that name, and it's the top line's.
    await expect(status).toHaveCount(1)
    await expect(topLine(page).getByRole('status', { name: 'Save Status' })).toHaveCount(1)

    await typeAtTop(page, ' typed')
    await page.waitForFunction(
      () => document.querySelector('header [role=status][aria-label="Save Status"]')?.textContent === 'Saving…',
      undefined,
      { polling: 'raf', timeout: 5000 },
    )
    await expect(status.locator('[data-slot="spinner"], svg').first()).toBeVisible()
    await expect(status).toHaveText('Saved', { timeout: 5000 })
    await expect(page.getByTestId('long-saved')).toContainText('Line 1 of a note longer than the screen. typed')
    // Under the field: nothing said, nothing pinned.
    await expect(underField(page)).toBeEmpty()
    await expect(underField(page)).not.toHaveAttribute('data-pinned', '')
    // "Saved" goes after SAVED_FOR_MS (2 s); the region stays for the next one.
    await expect(status).toHaveText('', { timeout: 4000 })
    await expect(status).toHaveCount(1)
    // The next save shows it again.
    await page.keyboard.type(' again')
    await expect(status).toHaveText('Saved', { timeout: 5000 })
  })

  test('a refusal shows under the field, pinned in view, not on the top line', async ({ page }) => {
    await open(page, 'placed-status')
    await typeAtTop(page, ' refuse')
    await expect(underField(page).getByText('The server refused it, as a server would.')).toBeVisible({ timeout: 5000 })
    await expect(underField(page)).toHaveAttribute('data-pinned', '')
    const line = (await underField(page).boundingBox())!
    expect(line.y + line.height).toBeLessThanOrEqual(900)
    await expect(page.getByText("Couldn't save Long Note")).toBeVisible()
    await expect(page.getByRole('status', { name: 'Save Status' })).not.toHaveText('Saved')
  })

  test('a conflict shows Keep Mine and Show Saved under the field, pinned in view', async ({ page }) => {
    await open(page, 'placed-status')
    await typeAtTop(page, ' mine')
    // Saved elsewhere while the typing waits for its pause.
    await press(page, 'Change Long Note Elsewhere')
    await expect(underField(page).getByRole('button', { name: 'Keep Mine' })).toBeVisible({ timeout: 5000 })
    await expect(underField(page).getByRole('button', { name: 'Show Saved' })).toBeVisible()
    await expect(underField(page)).toHaveAttribute('data-pinned', '')
  })

  test('control: without a place, the same note pins "Saved" under itself', async ({ page }) => {
    await open(page, 'note')
    // The Note story's field has no place: its routine status is under it.
    const field = page.locator('[data-slot="editable-value-status"]')
    await typeAtEnd(page, page.getByRole('textbox', { name: 'Shopping' }), ' And tea.')
    await expect(field.getByRole('status', { name: 'Save Status' })).toHaveText('Saved', { timeout: 5000 })
  })
})

// `fill`: the note's text takes the pane's height, so a press anywhere
// under a short note is the editor's (rich-text-edges.ts): a new line
// under a last code block, the end of a last plain line.
test.describe('EditInPlaceScope, a note that fills its pane', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(story('filled-note'))
    await expect(page.getByRole('textbox', { name: 'Ends in Code' })).toBeVisible()
  })

  // A press near the field's bottom, well under the text (the save's
  // status line is under the field).
  async function pressUnder(page: Page, id: string) {
    const field = await page.getByTestId(`${id}-pane`).locator('[data-slot=rich-text-editor]').boundingBox()
    if (!field) throw new Error('no field')
    await page.mouse.click(field.x + field.width / 2, field.y + field.height - 10)
  }

  test('the editor fills the pane down to the status line, far past its text', async ({ page }) => {
    const pane = page.getByTestId('code-pane')
    const paneBox = await pane.boundingBox()
    const field = await pane.locator('[data-slot=rich-text-editor]').boundingBox()
    const text = await pane.locator('.ProseMirror').boundingBox()
    if (!paneBox || !field || !text) throw new Error('not drawn')
    expect(field.y + field.height).toBeGreaterThan(paneBox.y + paneBox.height - 60)
    expect(field.y + field.height).toBeGreaterThan(text.y + text.height + 100)
  })

  test('a press under a note ending in a code block puts the caret on a new line under it, and typing goes there', async ({ page }) => {
    const editor = page.getByRole('textbox', { name: 'Ends in Code' })
    await pressUnder(page, 'code')
    await focusSettled(page)
    await expect(editor).toBeFocused()
    await page.keyboard.type('Then open it.')
    await expect(editor.locator('> p').last()).toHaveText('Then open it.')
    await expect(saved(page, 'code')).toHaveText('Run this:\n\n```sh\nnpm run dev\n```\n\nThen open it.\n', { timeout: 5000 })
  })

  test('a press under a note ending in a plain line puts the caret at its end', async ({ page }) => {
    const editor = page.getByRole('textbox', { name: 'Ends in a Line' })
    await pressUnder(page, 'line')
    await focusSettled(page)
    await expect(editor).toBeFocused()
    await page.keyboard.type(' Then the boxes.')
    await expect(editor.locator('> p')).toHaveCount(1)
    await expect(saved(page, 'line')).toHaveText('Pack the shared shelves first. Then the boxes.\n', { timeout: 5000 })
  })
})

// A note that fills a phone's window, as a notes app's page: the row of
// tools is pinned to the screen's bottom while the text has focus, and
// the phone's toasts show there too. A refused save's line and a
// conflict's Keep Mine and Show Saved show right under the text, clear of
// both, and a tap on Keep Mine is Keep Mine's.
test.describe('EditInPlaceScope, a note that fills a phone\'s window', () => {
  test.use({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true })

  const editor = (page: Page) => page.getByRole('textbox', { name: 'Shopping' })
  const line = (page: Page) => page.locator('[data-slot="editable-value-status"]')
  const bar = (page: Page) => page.locator('[data-slot=rich-text-keyboard-bar]').getByRole('toolbar', { name: 'Formatting' })

  test.beforeEach(async ({ page }) => {
    await page.goto(story('filled-page'))
    await expect(editor(page)).toBeVisible()
  })

  // Whether a tap at the middle of `target` lands on it, nothing drawn over it.
  const onTop = (target: Locator) =>
    target.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      return hit !== null && (hit === element || element.contains(hit))
    })

  // The line sits right under the text, well above the window's bottom and
  // the row of tools, and isn't pinned.
  async function expectUnderText(page: Page) {
    const text = (await editor(page).boundingBox())!
    const status = (await line(page).boundingBox())!
    const row = (await bar(page).boundingBox())!
    await expect(line(page)).not.toHaveAttribute('data-pinned')
    expect(status.y).toBeGreaterThanOrEqual(text.y + text.height)
    expect(status.y).toBeLessThan(text.y + text.height + 24)
    expect(status.y + status.height).toBeLessThan(row.y - 100)
  }

  test('the text still fills the window: a tap far under it puts the caret in it', async ({ page }) => {
    const field = (await page.locator('[data-slot=rich-text-editor]').boundingBox())!
    expect(field.y + field.height).toBeGreaterThan(852 - 40)
    await page.mouse.click(field.x + field.width / 2, field.y + field.height - 20)
    await focusSettled(page)
    await expect(editor(page)).toBeFocused()
    await page.keyboard.type(' And tea.')
    await expect(saved(page, 'shopping')).toHaveText('Milk, eggs and bread. And tea.\n', { timeout: 5000 })
  })

  test('a refused save\'s line shows under the text, above the row of tools and the toast', async ({ page }) => {
    await typeAtEnd(page, editor(page), ' refuse')
    await expect(bar(page)).toBeVisible()
    const reason = line(page).getByText('The server refused it, as a server would.')
    await expect(reason).toBeVisible({ timeout: 5000 })
    await expect(page.getByText("Couldn't save Shopping")).toBeVisible()
    await expectUnderText(page)
    expect(await onTop(reason)).toBe(true)
  })

  test('a conflict\'s Keep Mine shows under the text, and a tap on it keeps both', async ({ page }) => {
    await typeAtEnd(page, editor(page), ' Mine.')
    // Saved elsewhere while the typing waits for its pause.
    await press(page, 'Change Shopping Elsewhere')
    const keep = line(page).getByRole('button', { name: 'Keep Mine' })
    await expect(keep).toBeVisible({ timeout: 5000 })
    await expect(bar(page)).toBeVisible()
    await expectUnderText(page)
    expect(await onTop(keep)).toBe(true)
    expect(await onTop(line(page).getByRole('button', { name: 'Show Saved' }))).toBe(true)
    await keep.tap()
    await expect(saved(page, 'shopping')).toContainText('Mine.', { timeout: 5000 })
    await expect(saved(page, 'shopping')).toContainText('Added in another tab.')
    await expect(keep).toHaveCount(0)
  })

  // A busy phone: the row of tools and the conflict are both there before
  // the field is next measured, its line still where it was before the
  // text was drawn, at the window's bottom.
  test('a conflict that comes before the text is first measured still shows Keep Mine under it', async ({ page }) => {
    await page.addInitScript(() => {
      const request = window.requestAnimationFrame.bind(window)
      const held: FrameRequestCallback[] = []
      let released = false
      window.requestAnimationFrame = (callback) =>
        released || !document.querySelector('[data-fill-text]') ? request(callback) : -held.push(callback)
      window.addEventListener('release-frames', () => {
        released = true
        for (const callback of held.splice(0)) request(callback)
      })
    })
    await page.goto(story('filled-page'))
    await typeAtEnd(page, editor(page), ' Mine.')
    await press(page, 'Change Shopping Elsewhere')
    const keep = line(page).getByRole('button', { name: 'Keep Mine' })
    await expect(keep).toBeVisible({ timeout: 5000 })
    await expect(bar(page)).toBeVisible()
    const before = (await keep.boundingBox())!.y
    await page.evaluate(() => window.dispatchEvent(new Event('release-frames')))
    await expect.poll(async () => (await keep.boundingBox())!.y).not.toBe(before)
    await expectUnderText(page)
    expect(await onTop(keep)).toBe(true)
  })
})

// The same page with a note longer than the window. While the text has
// focus, the page gains room under its end as tall as the row of tools,
// so scrolled to its end the last line sits clear of the row, not under
// it; the room goes with the row.
test.describe('EditInPlaceScope, a long note that fills a phone\'s window', () => {
  test.use({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true })

  const editor = (page: Page) => page.getByRole('textbox', { name: 'Long Note' })
  const bar = (page: Page) => page.locator('[data-slot=rich-text-keyboard-bar]').getByRole('toolbar', { name: 'Formatting' })
  const pageEnd = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight)
  const toEnd = (page: Page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  // How far the text's last line runs under the row's top (0 or less: clear of it).
  const under = async (page: Page) => {
    const last = (await editor(page).locator('p').last().boundingBox())!
    const row = (await bar(page).boundingBox())!
    return last.y + last.height - row.y
  }

  test('scrolled to its end, the last line is clear of the row of tools, typing there too', async ({ page }) => {
    await page.goto(story('filled-long-page'))
    await expect(editor(page)).toBeVisible()
    const before = await pageEnd(page)
    await editor(page).locator('p').last().tap()
    await expect(editor(page)).toBeFocused()
    await expect(bar(page)).toBeVisible()
    expect(await pageEnd(page)).toBeGreaterThan(before)

    await toEnd(page)
    await expect.poll(() => under(page)).toBeLessThanOrEqual(0)
    await page.keyboard.press('ControlOrMeta+End')
    await page.keyboard.type(' The end.')
    await toEnd(page)
    await expect(editor(page).locator('p').last()).toHaveText(/The end\.$/)
    await expect.poll(() => under(page)).toBeLessThanOrEqual(0)

    // Left, the row goes and its room with it (the typed words may have
    // added a line, so the end is measured against the one with the room).
    const withRoom = await pageEnd(page)
    await editor(page).evaluate((element) => (element as HTMLElement).blur())
    await expect(bar(page)).toHaveCount(0)
    await expect(page.locator('[data-slot="rich-text-keyboard-room"]')).toHaveCount(0)
    await expect.poll(() => pageEnd(page)).toBeLessThanOrEqual(withRoom - 48)
  })

  // The note runs past the screen, so its status line is pinned to the
  // screen's bottom: above the row of tools while the text has focus, and
  // under the toast, which sits above it. Nothing covers Keep Mine.
  const line = (page: Page) => page.locator('[data-slot="editable-value-status"]')
  const toastOf = (page: Page, text: string) => page.locator('[data-sonner-toast]').filter({ hasText: text })
  const onTop = (target: Locator) =>
    target.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      return hit !== null && (hit === element || element.contains(hit))
    })
  async function typeAtTop(page: Page, text: string) {
    await page.goto(story('filled-long-page'))
    await expect(editor(page)).toBeVisible()
    await editor(page).locator('p').first().tap()
    await expect(editor(page)).toBeFocused()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.type(text)
    await expect(bar(page)).toBeVisible()
  }
  // The pinned line's bottom at or above the row's top, and the toast's
  // bottom at or above the line's top.
  async function expectStacked(page: Page, toast: Locator) {
    await expect(line(page)).toHaveAttribute('data-pinned', '')
    await expect(toast).toBeVisible()
    await expect.poll(async () => {
      const row = (await bar(page).boundingBox())!
      const status = (await line(page).boundingBox())!
      return Math.round(status.y + status.height - row.y)
    }).toBeLessThanOrEqual(0)
    await expect.poll(async () => {
      const status = (await line(page).boundingBox())!
      const shown = (await toast.boundingBox())!
      return Math.round(shown.y + shown.height - status.y)
    }).toBeLessThanOrEqual(0)
  }

  test('a refused save\'s pinned line sits above the row of tools, and its toast above the line', async ({ page }) => {
    await typeAtTop(page, ' refuse')
    const reason = line(page).getByText('The server refused it, as a server would.')
    await expect(reason).toBeVisible({ timeout: 5000 })
    await expectStacked(page, toastOf(page, "Couldn't save Long Note"))
    expect(await onTop(reason)).toBe(true)
  })

  test('a conflict\'s pinned Keep Mine sits above the row and under the toast, and a tap on it keeps both', async ({ page }) => {
    await typeAtTop(page, ' Mine.')
    await press(page, 'Change Long Note Elsewhere')
    const keep = line(page).getByRole('button', { name: 'Keep Mine' })
    await expect(keep).toBeVisible({ timeout: 5000 })
    await expectStacked(page, toastOf(page, 'Long Note changed elsewhere'))
    expect(await onTop(keep)).toBe(true)
    expect(await onTop(line(page).getByRole('button', { name: 'Show Saved' }))).toBe(true)
    await keep.tap()
    await expect(saved(page, 'long')).toContainText('Mine.', { timeout: 5000 })
    await expect(saved(page, 'long')).toContainText('Added in another tab.')
    await expect(keep).toHaveCount(0)
  })

  test('with the text left, the row goes and the pinned line comes back down to the screen\'s bottom', async ({ page }) => {
    await typeAtTop(page, ' refuse')
    await expect(line(page).getByText('The server refused it, as a server would.')).toBeVisible({ timeout: 5000 })
    const above = (await line(page).boundingBox())!
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    await expect(bar(page)).toHaveCount(0)
    await expect.poll(async () => {
      const box = (await line(page).boundingBox())!
      return Math.round(852 - (box.y + box.height))
    }, { timeout: 3000 }).toBeLessThanOrEqual(16)
    expect((await line(page).boundingBox())!.y).toBeGreaterThan(above.y + 40)
  })

  // A tap on what sits under the editor, with the page scrolled into the
  // room: the focus leaving the text takes the room away, and the tap
  // must still land where it was aimed (a form whose submit button is
  // last on the page).
  const taps = (page: Page) => page.getByTestId('taps')
  const scrolledIntoRoom = async (page: Page) => {
    await page.goto(story('filled-long-page-end'))
    await expect(editor(page)).toBeVisible()
    await editor(page).locator('p').last().tap()
    await expect(editor(page)).toBeFocused()
    await expect(bar(page)).toBeVisible()
    await toEnd(page)
    await expect(page.locator('[data-slot="rich-text-keyboard-room"]')).toHaveCount(1)
  }

  test('a tap on the button last on the page lands though it takes the focus from the text', async ({ page }) => {
    await scrolledIntoRoom(page)
    const button = page.getByRole('button', { name: 'Submit' })
    const box = (await button.boundingBox())!
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect(taps(page)).toHaveText('Submit taps: 1, footer taps: 0')
    // The room goes once the tap is done.
    await expect(page.locator('[data-slot="rich-text-keyboard-room"]')).toHaveCount(0)
  })

  test('a tap on a block that is not a button lands too', async ({ page }) => {
    await scrolledIntoRoom(page)
    const box = (await page.getByTestId('footer-block').boundingBox())!
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect(taps(page)).toHaveText('Submit taps: 0, footer taps: 1')
    await expect(page.locator('[data-slot="rich-text-keyboard-room"]')).toHaveCount(0)
  })

  test('a gesture that never clicks (a scroll) still lets the room go', async ({ page }) => {
    await scrolledIntoRoom(page)
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    await expect(bar(page)).toHaveCount(0)
    await expect(page.locator('[data-slot="rich-text-keyboard-room"]')).toHaveCount(0, { timeout: 3000 })
  })

  test('taking the focus back before the room has gone keeps the one room', async ({ page }) => {
    await scrolledIntoRoom(page)
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    await editor(page).locator('p').last().tap()
    await expect(editor(page)).toBeFocused()
    await expect(bar(page)).toBeVisible()
    // Past the time the room would have waited for a click, on the page's own clock.
    await page.evaluate(() => new Promise((done) => setTimeout(done, 800)))
    await expect(page.locator('[data-slot="rich-text-keyboard-room"]')).toHaveCount(1)
  })
})

// The save sent as the page goes, for a long text that gives
// `saveChange`. The story's whole saves are held (the one in flight a page
// that's going never hears back from); `pagehide` is dispatched, so the page
// stays to be read. That the request is sent with `keepalive` and reaches a
// server is an app's real-API spec's to show: the harness has no server.
test.describe('EditInPlaceScope, leaving the page with a long text that sends its change', () => {
  const requests = (page: Page) => page.getByTestId('requests').locator('li')

  test('sent at once behind a save in flight, as a change against both texts, and the save it overtook is no conflict', async ({ page }) => {
    await open(page, 'leaving-note')
    const editor = page.getByRole('textbox', { name: 'Shopping' })
    await typeAtEnd(page, editor, ' And tea.')
    // The pause runs out: an ordinary save, whole, held in flight.
    await expect(requests(page)).toHaveText(['whole: Milk, eggs and bread. And tea.'], { timeout: 5000 })
    await page.keyboard.type(' And jam.')
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))

    // At once, not behind the held save: the change, against the text last
    // saved and the one in flight, made against the first.
    await expect(requests(page)).toHaveCount(2)
    await expect(requests(page).nth(1)).toHaveText(/^change: 2 against the server's texts, \d+ bytes, made$/)
    await expect(saved(page, 'shopping')).toHaveText('Milk, eggs and bread. And tea. And jam.')

    // The whole save it overtook is refused as it lands (its version old):
    // not a conflict, the words already saved.
    await press(page, 'Answer Held Save')
    await expect(page.getByText(/changed elsewhere/)).toHaveCount(0)
    await expect(editor).toContainText('Milk, eggs and bread. And tea. And jam.')
    await expect(requests(page)).toHaveCount(2)
  })

  test('with nothing in flight, the change is small and the ordinary save is still whole', async ({ page }) => {
    await open(page, 'leaving-note')
    const editor = page.getByRole('textbox', { name: 'Shopping' })
    await typeAtEnd(page, editor, ' And tea.')
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
    await expect(requests(page)).toHaveCount(1)
    await expect(requests(page).first()).toHaveText(/^change: 1 against the server's texts, \d+ bytes, made$/)
    const bytes = Number((await requests(page).first().textContent())?.match(/(\d+) bytes/)?.[1])
    expect(bytes).toBeLessThan(200)
    await expect(saved(page, 'shopping')).toHaveText('Milk, eggs and bread. And tea.')
  })
})
