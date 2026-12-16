import type { Locator, Page } from '@playwright/test'
import { afterPause, focusSettled } from './editor-timing'
import { expect, test } from './test'
import { FOLDING_SAMPLE } from '../src/components/app/folding.fixtures'

// Folding by headings (`foldKey`) and NotesOutline, on the Folding stories
// of <Markdown> and the rich-text editor. Each opens with Watering folded
// (unless something already is), the outline beside the text. Their axe
// checks, in both themes, are fixtures-visual.spec.ts's.
const MARKDOWN = 'http://localhost:6180/story.html?id=app-markdown--folding'
const EDITOR = 'http://localhost:6180/story.html?id=app-richtexteditor--folding'

const outline = (page: Page) => page.getByRole('navigation', { name: 'Outline' })
// A heading's fold button, in the text (the outline's buttons are its headings' words too).
const fold = (page: Page, name: string) => page.locator('[data-slot="fold-button"]').and(page.getByRole('button', { name, exact: true, includeHidden: true }))

// Find in page in folded text. Playwright can't drive the browser's Find
// bar: `window.find()` shows the text is reachable (it never fires
// `beforematch`), and a text fragment (`#:~:text=`), which the browser
// reveals the same way as a Find match, shows it opening the section.
const findable = (page: Page, words: string) =>
  page.evaluate((words) => {
    getSelection()?.removeAllRanges()
    // Not standard, so not in the DOM's types; Chromium and Firefox have it.
    return (window as unknown as { find: (words: string) => boolean }).find(words)
  }, words)
const reveal = (page: Page, url: string, words: string) => page.goto(`${url}#:~:text=${encodeURIComponent(words)}`)
// From the bottom of one top-level block to the top of the next: a folded block between them takes no room.
async function spaceBetween(scope: Locator | Page, above: string, below: string) {
  const top = await scope.locator(above).first().boundingBox()
  const next = await scope.locator(below).first().boundingBox()
  return next!.y - (top!.y + top!.height)
}

function findInFolded(url: string, scope: (page: Page) => Locator | Page) {
  test('find in page reaches folded text, and revealing it opens its heading, remembered', async ({ page }) => {
    // Beds folded too: with nothing folded, the story folds Watering again on load.
    await fold(page, 'Beds').click()
    await expect(scope(page).getByText('Every other morning in July and August.')).toBeHidden()
    expect(await findable(page, 'Every other morning')).toBe(true)
    await reveal(page, url, 'Every other morning')
    await expect(scope(page).getByText('Every other morning in July and August.')).toBeVisible()
    await expect(fold(page, 'Watering')).toHaveAttribute('aria-expanded', 'true')
    await expect(outline(page).getByRole('listitem')).toHaveText(['Garden plan', 'Beds (folded)', 'Watering', 'Harvest', 'Shopping list'])
    await page.goto(url)
    await expect(scope(page).getByText('Every other morning in July and August.')).toBeVisible()
    await expect(scope(page).getByText('Three raised beds along the fence.')).toBeHidden()
  })

  test('revealing text folded twice over opens both headings, and only those', async ({ page }) => {
    await outline(page).getByRole('button', { name: 'Fold All' }).click()
    await expect(scope(page).getByText('Compost in March')).toBeHidden()
    await reveal(page, url, 'Compost in March')
    await expect(scope(page).getByText('Compost in March')).toBeVisible()
    await expect(fold(page, 'Garden plan')).toHaveAttribute('aria-expanded', 'true')
    await expect(fold(page, 'Beds')).toHaveAttribute('aria-expanded', 'true')
    await expect(fold(page, 'Watering')).toHaveAttribute('aria-expanded', 'false')
    await expect(scope(page).getByText('Every other morning in July and August.')).toBeHidden()
  })

  test('a folded section takes no room: its heading sits on the next as an open one does', async ({ page }) => {
    const folded = await spaceBetween(scope(page), '[data-fold-id="2:Watering"]', '[data-fold-id="2:Harvest"]')
    await fold(page, 'Watering').click()
    await expect(scope(page).getByText('Water the roots, not the leaves.')).toBeVisible()
    expect(await spaceBetween(scope(page), '[data-callout="tip"]', '[data-fold-id="2:Harvest"]')).toBeCloseTo(folded, 0)
  })
}

test.describe('folding <Markdown>', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(MARKDOWN)
    await expect(page.getByText('Three raised beds along the fence.')).toBeVisible()
  })

  test('opens with Watering folded: its section hidden, its button collapsed, the rest showing', async ({ page }) => {
    await expect(page.getByText('Every other morning in July and August.')).toBeHidden()
    await expect(page.getByText('Water the roots, not the leaves.')).toBeHidden()
    await expect(fold(page, 'Watering')).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByText('Beans from July')).toBeVisible()
  })

  test("a heading's button folds its section, sub-headings and table included, and opens it again", async ({ page }) => {
    await fold(page, 'Beds').click()
    await expect(fold(page, 'Beds')).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByText('Three raised beds along the fence.')).toBeHidden()
    await expect(page.getByText('Compost in March')).toBeHidden()
    await expect(page.getByRole('table')).toBeHidden()
    await fold(page, 'Beds').click()
    await expect(page.getByRole('table')).toBeVisible()
    await expect(page.getByText('Compost in March')).toBeVisible()
  })

  test('the keyboard folds and opens: the buttons are tab stops', async ({ page }) => {
    await fold(page, 'Harvest').focus()
    await page.keyboard.press('Enter')
    await expect(page.getByText('Beans from July')).toBeHidden()
    await page.keyboard.press('Space')
    await expect(page.getByText('Beans from July')).toBeVisible()
  })

  test('what is folded is remembered on reload', async ({ page }) => {
    await fold(page, 'Harvest').click()
    await page.reload()
    await expect(page.getByText('Three raised beds along the fence.')).toBeVisible()
    await expect(page.getByText('Beans from July')).toBeHidden()
    await expect(page.getByText('Every other morning in July and August.')).toBeHidden()
  })

  test('the outline lists the top two levels and folds and opens everything', async ({ page }) => {
    await expect(outline(page).getByRole('listitem')).toHaveText(['Garden plan', 'Beds', 'Watering (folded)', 'Harvest', 'Shopping list'])
    await outline(page).getByRole('button', { name: 'Fold All' }).click()
    await expect(page.getByText('What goes where this year')).toBeHidden()
    await expect(page.getByText('Twine')).toBeHidden()
    await expect(outline(page).getByRole('button', { name: 'Fold All' })).toBeDisabled()
    await outline(page).getByRole('button', { name: 'Open All' }).click()
    await expect(page.getByText('Every other morning in July and August.')).toBeVisible()
    await expect(page.getByText('Twine')).toBeVisible()
    await expect(outline(page).getByRole('button', { name: 'Open All' })).toBeDisabled()
  })

  test('a jump from the outline opens the sections around a heading and lands on its button', async ({ page }) => {
    await outline(page).getByRole('button', { name: 'Fold All' }).click()
    await outline(page).getByRole('button', { name: 'Harvest' }).click()
    await expect(fold(page, 'Harvest')).toBeFocused()
    await expect(fold(page, 'Garden plan')).toHaveAttribute('aria-expanded', 'true')
    // Harvest itself stays folded; Enter on its button now opens it.
    await expect(page.getByText('Beans from July')).toBeHidden()
    await page.keyboard.press('Enter')
    await expect(page.getByText('Beans from July')).toBeVisible()
  })

  findInFolded(MARKDOWN, (page) => page)
})

test.describe('folding in the rich-text editor', () => {
  const text = (page: Page) => page.getByRole('textbox', { name: 'folding', exact: true })
  const saved = (page: Page) => page.getByTestId('saved-folding')

  test.beforeEach(async ({ page }) => {
    await page.goto(EDITOR)
    await expect(text(page).getByText('Three raised beds along the fence.')).toBeVisible()
  })

  test('opens with Watering folded, and a fold button folds and opens a section', async ({ page }) => {
    await expect(text(page).getByText('Every other morning in July and August.')).toBeHidden()
    await fold(page, 'Beds').click()
    await expect(text(page).getByText('Three raised beds along the fence.')).toBeHidden()
    await expect(text(page).locator('table')).toBeHidden()
    await fold(page, 'Beds').click()
    await expect(text(page).locator('table')).toBeVisible()
  })

  test('folding never changes the Markdown, and an edit with sections folded keeps them', async ({ page }) => {
    await fold(page, 'Beds').click()
    await afterPause(page)
    expect(await saved(page).textContent()).toBe(FOLDING_SAMPLE)
    await text(page).getByText('Twine').click()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.type(' and labels')
    await expect(saved(page)).toContainText('Twine and labels')
    await afterPause(page)
    expect(await saved(page).textContent()).toBe(FOLDING_SAMPLE.replace('Twine', 'Twine and labels'))
  })

  test('Ctrl+Alt+[ folds the toggle section the caret is in, Ctrl+Alt+] opens it', async ({ page }) => {
    // Under the plain Soil, in the toggle Beds: Beds folds.
    await text(page).getByText('Compost in March').click()
    await focusSettled(page)
    await page.keyboard.press('ControlOrMeta+Alt+BracketLeft')
    await expect(fold(page, 'Beds')).toHaveAttribute('aria-expanded', 'false')
    await expect(text(page).getByText('Compost in March')).toBeHidden()
    // The caret went to Beds' heading, which still shows.
    await page.keyboard.type('!')
    await expect(saved(page)).toContainText('## Beds! {toggle="true"}')
    await page.keyboard.press('Backspace')
    await page.keyboard.press('ControlOrMeta+Alt+BracketRight')
    await expect(text(page).getByText('Compost in March')).toBeVisible()
  })

  // Roadmap-style report: a toggle `##` once seemed to have no way to fold.
  // A toggle heading of each level, typed at the end (">#… "), gets its
  // button, and the button folds and opens what is under it.
  for (const level of [1, 2, 3]) {
    test(`a toggle heading ${level} typed in the editor shows its button and folds`, async ({ page }) => {
      await text(page).getByText('Twine').click()
      await focusSettled(page)
      await page.keyboard.press('End')
      // Twine is a list's last item: a second Enter leaves the list.
      await page.keyboard.press('Enter')
      await page.keyboard.press('Enter')
      await page.keyboard.type(`>${'#'.repeat(level)} Deep ${level}`)
      await page.keyboard.press('Enter')
      await page.keyboard.type('Under the deep one.')
      await expect(saved(page)).toContainText(`${'#'.repeat(level)} Deep ${level} {toggle="true"}`)
      await expect(fold(page, `Deep ${level}`)).toBeVisible()
      await fold(page, `Deep ${level}`).click()
      await expect(text(page).getByText('Under the deep one.')).toBeHidden()
      await fold(page, `Deep ${level}`).click()
      await expect(text(page).getByText('Under the deep one.')).toBeVisible()
    })
  }

  test('a plain heading has no fold button and no marker; only toggle headings fold', async ({ page }) => {
    await expect(text(page).getByRole('heading', { name: 'Soil' })).toBeVisible()
    await expect(fold(page, 'Soil')).toHaveCount(0)
    await expect(fold(page, 'Layout')).toHaveCount(0)
    await expect(fold(page, 'Beds')).toHaveCount(1)
    await expect(text(page)).not.toContainText('{toggle')
  })

  test('the caret put inside a folded section opens it (an undo there)', async ({ page }) => {
    await text(page).getByText('Compost in March').click()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.type(' and May')
    await expect(saved(page)).toContainText('and May')
    // Folded around the caret, the caret goes to the heading that folded.
    await fold(page, 'Beds').click()
    await expect(text(page).getByText('Compost in March')).toBeHidden()
    await page.keyboard.type('!')
    await expect(saved(page)).toContainText('## Beds!')
    await page.keyboard.press('ControlOrMeta+z')
    await page.keyboard.press('ControlOrMeta+z')
    await expect(fold(page, 'Beds')).toHaveAttribute('aria-expanded', 'true')
    await expect(text(page).getByText('Compost in March')).toBeVisible()
    await afterPause(page)
    expect(await saved(page).textContent()).toBe(FOLDING_SAMPLE)
  })

  test('arrow keys pass over a folded section', async ({ page }) => {
    await fold(page, 'Beds').click()
    await text(page).getByText('Beds', { exact: true }).click()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await expect(saved(page)).toContainText('## Watering!')
    await expect(fold(page, 'Beds')).toHaveAttribute('aria-expanded', 'false')
  })

  test("the outline lists the editor's headings as they're edited, before the edit is saved", async ({ page }) => {
    await expect(outline(page).getByRole('listitem')).toHaveText(['Garden plan', 'Beds', 'Watering (folded)', 'Harvest', 'Shopping list'])
    await text(page).getByText('Harvest', { exact: true }).click()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.type(' soon')
    // A frame after the change, not the 300 ms pause before a save.
    await expect(outline(page).getByRole('button', { name: 'Harvest soon' })).toBeVisible({ timeout: 250 })
    expect(await saved(page).textContent()).not.toContain('Harvest soon')
    // Typing in a paragraph leaves the list as it is.
    await text(page).getByText('Twine').click()
    await page.keyboard.press('End')
    await page.keyboard.type(' and labels')
    await expect(saved(page)).toContainText('Twine and labels')
    await expect(outline(page).getByRole('listitem')).toHaveText(['Garden plan', 'Beds', 'Watering (folded)', 'Harvest soon', 'Shopping list'])
  })

  findInFolded(EDITOR, text)

  test('revealing folded text in the editor never changes the Markdown', async ({ page }) => {
    await reveal(page, EDITOR, 'Every other morning')
    await expect(fold(page, 'Watering')).toHaveAttribute('aria-expanded', 'true')
    await afterPause(page)
    expect(await saved(page).textContent()).toBe(FOLDING_SAMPLE)
  })

  test("the outline beside the editor folds it and jumps into it: the caret at the end of the heading's line", async ({ page }) => {
    await outline(page).getByRole('button', { name: 'Fold All' }).click()
    await expect(text(page).getByText('What goes where this year')).toBeHidden()
    await outline(page).getByRole('button', { name: 'Harvest' }).click()
    await expect(fold(page, 'Garden plan')).toHaveAttribute('aria-expanded', 'true')
    await expect(text(page)).toBeFocused()
    // Harvest itself stays folded; Ctrl+Alt+] opens it from the caret, and typing goes on there.
    await expect(text(page).getByText('Beans from July')).toBeHidden()
    await page.keyboard.press('Control+Alt+BracketRight')
    await expect(text(page).getByText('Beans from July')).toBeVisible()
    await page.keyboard.type(' soon')
    await expect(outline(page).getByRole('button', { name: 'Harvest soon' })).toBeVisible()
  })
})

test('<Markdown>: a plain heading has no fold button and no marker', async ({ page }) => {
  await page.goto(MARKDOWN)
  await expect(page.getByRole('heading', { name: 'Soil' })).toBeVisible()
  await expect(fold(page, 'Soil')).toHaveCount(0)
  await expect(fold(page, 'Beds')).toHaveCount(1)
  await expect(page.getByText('{toggle')).toHaveCount(0)
})

test('foldable={false} keeps headings plain: no fold buttons, every section showing', async ({ page }) => {
  await page.goto('http://localhost:6180/story.html?id=app-markdown--folding-off')
  await expect(page.getByText('Three raised beds along the fence.')).toBeVisible()
  await expect(page.getByText('Every other morning in July and August.')).toBeVisible()
  await expect(page.locator('[data-slot="fold-button"]')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Watering' })).toBeVisible()
})
