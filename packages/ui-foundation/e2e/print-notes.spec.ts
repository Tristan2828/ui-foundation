import type { Page } from '@playwright/test'
import { focusSettled } from './editor-timing'
import { expect, test } from './test'

// PrintNotes on a page of the app's own (app/PrintNotes "Note"): a notes
// app's note, always editable, printed from a Print icon on its top line.
// Paper shows the note's text alone under its name, folds open, light under
// a dark palette; the copy goes when the dialog closes, or on a phone at the
// next touch. EntityView's own Print Notes is e2e/entity-view-print.spec.ts.
const NOTE = 'http://localhost:6180/story.html?id=app-printnotes--note'
const SECTIONS = 'http://localhost:6180/story.html?id=app-printnotes--sections'

// How the browser's window.print() behaves: `blocking` waits for the dialog
// like a desktop browser (the page's clock jumps ahead, rather than the test
// really waiting), `phone` returns at once and fires afterprint inside the
// call, before any preview exists.
type PrintMode = 'blocking' | 'phone'

async function stubPrint(page: Page, mode: PrintMode = 'blocking') {
  await page.addInitScript((printMode) => {
    const w = window as unknown as { printCalls: number; printedText: string | null }
    w.printCalls = 0
    w.printedText = null
    const now = performance.now.bind(performance)
    let skew = 0
    performance.now = () => now() + skew
    window.print = () => {
      w.printCalls += 1
      // What paper would get: the copy as it stands when print() is called.
      w.printedText = document.querySelector('[data-print-notes]')?.textContent ?? null
      if (printMode === 'phone') window.dispatchEvent(new Event('afterprint'))
      else skew += 5000
    }
  }, mode)
}

async function open(page: Page, query = '', mode: PrintMode = 'blocking') {
  await stubPrint(page, mode)
  await page.goto(`${NOTE}${query}`)
  await expect(page.getByRole('textbox', { name: 'Note' })).toBeVisible()
}

const copy = (page: Page) => page.locator('[data-print-notes]')
const printButton = (page: Page) => page.getByRole('button', { name: 'Print', exact: true })
const printCalls = (page: Page) => page.evaluate(() => (window as unknown as { printCalls: number }).printCalls)

test('the Print icon prints the note alone under its name, its folds open', async ({ page }) => {
  await open(page)
  // Folded on screen.
  await expect(page.getByRole('textbox', { name: 'Note' }).getByText('Book the campsite for next month.')).toBeHidden()
  await expect(copy(page)).toHaveCount(0)

  await printButton(page).click()
  expect(await printCalls(page)).toBe(1)
  await expect(copy(page)).toHaveCount(1)
  // On screen it never shows.
  await expect(copy(page)).toBeHidden()

  await page.emulateMedia({ media: 'print' })
  await expect(copy(page)).toBeVisible()
  await expect(page.locator('#root')).toBeHidden()
  const printed = copy(page)
  await expect(printed.getByRole('heading', { level: 1 })).toHaveText('Weekend trip')
  // The note's own headings, one level under the name; no section label.
  await expect(printed.getByRole('heading', { level: 2 })).toHaveText(['Pack', 'Later'])
  await expect(printed.getByText('Things for the weekend.')).toBeVisible()
  await expect(printed.getByText('Book the campsite for next month.')).toBeVisible()
  await expect(printed.locator('td').first()).toBeVisible()
  // Nothing to press on paper: no fold buttons, no editor.
  await expect(printed.getByRole('button')).toHaveCount(0)
  await expect(printed.getByRole('textbox')).toHaveCount(0)
})

test('what was typed last is printed, even with the press straight after the key', async ({ page }) => {
  await open(page)
  const note = page.getByRole('textbox', { name: 'Note' })
  await note.getByText('Things for the weekend.').click()
  await focusSettled(page)
  await page.keyboard.press('End')
  await page.keyboard.type(' Typed last.')
  // A press that leaves focus in the text (a script's click), inside the
  // editor's pause before it reports: only the press's own flush has it.
  await printButton(page).evaluate((button) => (button as HTMLButtonElement).click())
  await expect(note).toBeFocused()
  expect(await printCalls(page)).toBe(1)
  // The copy as print() found it, not as it became after the pause.
  expect(await page.evaluate(() => (window as unknown as { printedText: string | null }).printedText)).toContain('Things for the weekend. Typed last.')
})

test('the copy goes when the dialog closes', async ({ page }) => {
  await open(page)
  await printButton(page).click()
  await expect(copy(page)).toHaveCount(1)
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(copy(page)).toHaveCount(0)
})

test('on a phone, the early afterprint is ignored: the copy stays until the next touch', async ({ page }) => {
  await open(page, '', 'phone')
  await printButton(page).click()
  expect(await printCalls(page)).toBe(1)
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(copy(page)).toHaveCount(1)
  await page.emulateMedia({ media: 'print' })
  await expect(copy(page)).toBeVisible()
  await expect(page.locator('#root')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await page.evaluate(() => window.dispatchEvent(new Event('pointerdown')))
  await expect(copy(page)).toHaveCount(0)
})

// Graphite and Green, always dark (a notes app's whole look): paper is the
// light theme's white with its black text, not the palette's.
test('a dark palette prints light', async ({ page }) => {
  await open(page, '&theme=dark&palette=graphite-green')
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'graphite-green')
  const before = await page.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor)
  await printButton(page).click()
  await page.emulateMedia({ media: 'print' })
  const paper = await copy(page).evaluate((el) => {
    const probe = document.createElement('div')
    probe.style.backgroundColor = 'var(--white)'
    probe.style.color = 'var(--black)'
    el.append(probe)
    const { backgroundColor: white, color: black } = getComputedStyle(probe)
    probe.remove()
    return { background: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color, white, black }
  })
  expect(paper.background).not.toBe(before)
  expect(paper.background).toBe(paper.white)
  expect(paper.color).toBe(paper.black)
})

test('sections with labels: each under its own, fields as rows, the button in words', async ({ page }) => {
  await stubPrint(page)
  await page.goto(SECTIONS)
  await page.getByRole('button', { name: 'Print Notes' }).click()
  await page.emulateMedia({ media: 'print' })
  const printed = copy(page)
  await expect(printed.getByRole('heading', { level: 1 })).toHaveText('Garden plan')
  await expect(printed.getByText('Spring, back beds')).toBeVisible()
  await expect(printed.getByRole('heading', { level: 2 })).toHaveText(['Details', 'Plan', 'Questions', 'Files'])
  await expect(printed.getByText('Back left')).toBeVisible()
  await expect(printed.getByText('No files yet')).toBeVisible()
  const question = printed.locator('[data-answer-space] ol > li').first()
  expect(await question.evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom))).toBeGreaterThanOrEqual(80)
})

// usePrintNotes, from a menu item (app/PrintNotes "From A Menu"): All Notes'
// row ⋯ and the open note's own menu. print() is called from the item's
// select handler as the menu closes; what's on paper at that moment is the
// copy alone, and focus goes back to the menu's trigger, not into the copy.
test.describe('from a menu', () => {
  const FROM_A_MENU = 'http://localhost:6180/story.html?id=app-printnotes--from-a-menu'

  // A stub that also records, when print() is called, whether everything in
  // <body> but the copy is what paper leaves off, and where focus is.
  async function openMenuPage(page: Page, mode: PrintMode = 'blocking') {
    await stubPrint(page, mode)
    await page.addInitScript(() => {
      const w = window as unknown as { atPrint: { othersOff: boolean; copyInBody: boolean; focusInCopy: boolean } | null }
      w.atPrint = null
      const print = window.print
      window.print = () => {
        const copy = document.querySelector('[data-print-notes]')
        const others = [...document.body.children].filter((el) => el !== copy)
        w.atPrint = {
          // styles/index.css: on paper, <body>'s other children aren't shown.
          othersOff: others.every((el) => el.matches('body:has(> [data-print-notes]) > :not([data-print-notes])')),
          copyInBody: copy?.parentElement === document.body,
          focusInCopy: !!copy && copy.contains(document.activeElement),
        }
        print()
      }
    })
    await page.goto(FROM_A_MENU)
    await expect(page.getByRole('textbox', { name: 'Open Note' })).toBeVisible()
  }

  // A row's ⋯, named by its row ("Actions for Ideas").
  const rowMenu = (page: Page, name: string) => page.getByRole('button', { name: `Actions for ${name}`, exact: true })

  const atPrint = (page: Page) =>
    page.evaluate(() => (window as unknown as { atPrint: { othersOff: boolean; copyInBody: boolean; focusInCopy: boolean } | null }).atPrint)

  test("a row's ⋯ menu prints that note alone, the menu on its way out left off paper", async ({ page }) => {
    await openMenuPage(page)
    const trigger = rowMenu(page, 'Ideas')
    await trigger.click()
    await page.getByRole('menuitem', { name: 'Print' }).click()
    expect(await printCalls(page)).toBe(1)
    expect(await page.evaluate(() => (window as unknown as { printedText: string | null }).printedText)).toContain('Paint the hall.')
    expect(await atPrint(page)).toEqual({ othersOff: true, copyInBody: true, focusInCopy: false })
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(trigger).toBeFocused()

    await page.emulateMedia({ media: 'print' })
    await expect(copy(page)).toBeVisible()
    await expect(page.locator('#root')).toBeHidden()
    const printed = copy(page)
    await expect(printed.getByRole('heading', { level: 1 })).toHaveText('Ideas')
    await expect(printed.getByRole('heading', { level: 2 })).toHaveText('Later')
    await expect(printed.getByText('Paint the hall.')).toBeVisible()
    await expect(printed).not.toContainText('Delete')
    await expect(printed).not.toContainText('Shopping')

    await page.emulateMedia({ media: 'screen' })
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
    await expect(copy(page)).toHaveCount(0)
  })

  test("the note's own menu prints its text as typed that moment", async ({ page }) => {
    await openMenuPage(page)
    const note = page.getByRole('textbox', { name: 'Open Note' })
    await note.getByText('Oat milk').click()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.type(' and eggs')
    await page.getByRole('button', { name: 'Note Menu' }).click()
    await page.getByRole('menuitem', { name: 'Print' }).click()
    expect(await printCalls(page)).toBe(1)
    const printed = await page.evaluate(() => (window as unknown as { printedText: string | null }).printedText)
    expect(printed).toContain('Shopping')
    expect(printed).toContain('Oat milk and eggs')
    expect(printed).not.toContain('Rename')
    expect(await atPrint(page)).toEqual({ othersOff: true, copyInBody: true, focusInCopy: false })
  })

  test('on a phone, the early afterprint is ignored: the copy stays until the next touch', async ({ page }) => {
    await openMenuPage(page, 'phone')
    await rowMenu(page, 'Shopping').click()
    await page.getByRole('menuitem', { name: 'Print' }).click()
    expect(await printCalls(page)).toBe(1)
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
    await expect(copy(page)).toHaveCount(1)
    await page.emulateMedia({ media: 'print' })
    await expect(copy(page).getByRole('heading', { level: 1 })).toHaveText('Shopping')
    await expect(page.locator('#root')).toBeHidden()
    await page.emulateMedia({ media: 'screen' })
    await page.evaluate(() => window.dispatchEvent(new Event('pointerdown')))
    await expect(copy(page)).toHaveCount(0)
  })

  // A browser that never says the dialog closed keeps the first copy up;
  // printing from elsewhere replaces it rather than printing two.
  test('one copy at a time: printing from a menu takes down the button\'s copy', async ({ page }) => {
    await openMenuPage(page)
    await page.getByRole('button', { name: 'Print Note', exact: true }).click()
    await expect(copy(page)).toHaveCount(1)
    await expect(copy(page).locator('h1')).toHaveText('Shopping')
    await rowMenu(page, 'Ideas').click()
    await page.getByRole('menuitem', { name: 'Print' }).click()
    expect(await printCalls(page)).toBe(2)
    expect(await page.evaluate(() => (window as unknown as { printedText: string | null }).printedText)).not.toContain('Oat milk')
    await expect(copy(page)).toHaveCount(1)
    await expect(copy(page).locator('h1')).toHaveText('Ideas')
  })
})
