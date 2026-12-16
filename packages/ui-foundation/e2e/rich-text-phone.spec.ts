import AxeBuilder from './axe'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './test'

// The notes editor on a phone: the toolbar is a short row pinned to the keyboard, with
// Aa for every format; the small controls take a 40px tap; the slash menu
// fits above the keyboard; selected words get their formats in the row,
// not a floating bar. The phone project (Pixel 7) runs it; the laptop's
// look, unchanged, is checked on the desktop one.
const FEATURES = 'http://localhost:6180/story.html?id=app-richtexteditor--features'
const TABLES = 'http://localhost:6180/story.html?id=app-richtexteditor--tables'
const FOLDING = 'http://localhost:6180/story.html?id=app-richtexteditor--folding'
const IMAGE_UPLOADS = 'http://localhost:6180/story.html?id=app-richtexteditor--image-uploads'
const BUTTONS_LEFT_OFF = 'http://localhost:6180/story.html?id=app-richtexteditor--buttons-left-off'
const STARTING = 'http://localhost:6180/story.html?id=app-richtexteditor--starting'

const editor = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true })
const saved = (page: Page, name: string) => page.getByTestId(`saved-${name}`)
const fixture = (page: Page, name: string) => page.locator(`[data-fixture="${name}"]`)
const bar = (page: Page) => page.locator('[data-slot=rich-text-keyboard-bar]').getByRole('toolbar', { name: 'Formatting' })

// The floor for anything tapped.
const TAP = 40

// The square a tap lands in: the element's own box, or its `::before`
// (the invisible area round a small glyph), whichever is bigger.
async function tapArea(target: Locator): Promise<{ width: number; height: number }> {
  return target.evaluate((element) => {
    const own = element.getBoundingClientRect()
    const before = getComputedStyle(element, '::before')
    const width = before.content !== 'none' && before.position === 'absolute' ? parseFloat(before.width) : 0
    const height = before.content !== 'none' && before.position === 'absolute' ? parseFloat(before.height) : 0
    return { width: Math.max(own.width, width), height: Math.max(own.height, height) }
  })
}

async function expectTappable(target: Locator) {
  const area = await tapArea(target)
  expect(area.width).toBeGreaterThanOrEqual(TAP)
  expect(area.height).toBeGreaterThanOrEqual(TAP)
}

async function tapText(page: Page, name: string, which: 'first' | 'last' = 'first') {
  const line = editor(page, name).locator('p')
  await (which === 'first' ? line.first() : line.last()).click()
  await expect(editor(page, name)).toBeFocused()
}

test.describe('on a phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'the phone project only')

  test('the toolbar is a row pinned to the bottom of what is visible, shown while the field has focus', async ({ page }) => {
    await page.goto(FEATURES)
    await expect(editor(page, 'formats')).toBeVisible()
    // No rows above the text on a touch screen.
    await expect(page.locator('[data-slot=rich-text-toolbar]')).toHaveCount(0)
    await expect(bar(page)).toHaveCount(0)
    await tapText(page, 'formats')
    await expect(bar(page)).toBeVisible()
    const box = (await bar(page).boundingBox())!
    const viewport = page.viewportSize()!
    expect(Math.abs(box.y + box.height - viewport.height)).toBeLessThanOrEqual(1)
    expect(box.width).toBeCloseTo(viewport.width, 0)
    // A keyboard opening shrinks what's visible: the row follows its top.
    await page.setViewportSize({ width: viewport.width, height: 480 })
    await expect.poll(async () => Math.round((await bar(page).boundingBox())!.y + (await bar(page).boundingBox())!.height)).toBe(480)
    // Every button in it is at least 40px.
    for (const button of await bar(page).getByRole('button').all()) await expectTappable(button)
    // Hide keyboard: focus leaves the text, and the row goes.
    await bar(page).getByRole('button', { name: 'Hide Keyboard' }).click()
    await expect(editor(page, 'formats')).not.toBeFocused()
    await expect(bar(page)).toHaveCount(0)
  })

  test('on iOS 27, whose client coordinates start at the visible area, the row still sits on its bottom and the slash menu above it', async ({ page }) => {
    // Safari on iOS 27, measured on an iPhone 16 (27.2.1) with the keyboard
    // up and the page scrolled under it: visualViewport.offsetTop + height
    // is innerHeight (no keyboard to be read from them), and every client
    // rect is measured from the visible area's top, so a fixed element at
    // `top: 0` reports itself offsetTop above the screen. The row took
    // that for a transformed ancestor's offset and landed the scroll
    // below where it should, behind the keyboard or off the screen.
    const SCROLLED = 300
    await page.addInitScript((scrolled) => {
      const viewport = {
        offsetTop: scrolled,
        offsetLeft: 0,
        pageTop: scrolled,
        pageLeft: 0,
        scale: 1,
        get height() {
          return window.innerHeight - scrolled
        },
        get width() {
          return window.innerWidth
        },
        addEventListener() {},
        removeEventListener() {},
      }
      Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => viewport })
      const shift = (rect: DOMRect) => new DOMRect(rect.x, rect.y - scrolled, rect.width, rect.height)
      const elementRect = Element.prototype.getBoundingClientRect
      Element.prototype.getBoundingClientRect = function () {
        return shift(elementRect.call(this))
      }
      const elementRects = Element.prototype.getClientRects
      Element.prototype.getClientRects = function () {
        return Array.from(elementRects.call(this), shift) as unknown as DOMRectList
      }
      const rangeRect = Range.prototype.getBoundingClientRect
      Range.prototype.getBoundingClientRect = function () {
        return shift(rangeRect.call(this))
      }
      const rangeRects = Range.prototype.getClientRects
      Range.prototype.getClientRects = function () {
        return Array.from(rangeRects.call(this), shift) as unknown as DOMRectList
      }
    }, SCROLLED)
    await page.goto(FEATURES)
    await tapText(page, 'formats')
    await expect(bar(page)).toBeVisible()
    // Its bottom is the visible area's: the window's, as iOS put it.
    const height = page.viewportSize()!.height
    await expect.poll(async () => Math.round((await bar(page).boundingBox())!.y + (await bar(page).boundingBox())!.height)).toBe(height)
    // The slash menu, from Insert, ends above the row.
    await bar(page).getByRole('button', { name: 'Insert Block' }).click()
    const menu = page.getByRole('listbox', { name: 'Blocks' })
    await expect(menu).toBeVisible()
    await expect.poll(async () => {
      const list = (await menu.boundingBox())!
      const row = (await bar(page).boundingBox())!
      return list.y + list.height <= row.y + 1
    }).toBe(true)
  })

  test("the row's buttons are a finger's 44px, and the row still fits a 360px phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto(FEATURES)
    await tapText(page, 'formats')
    await expect(bar(page)).toBeVisible()
    const buttons = await bar(page).getByRole('button').all()
    expect(buttons.length).toBeGreaterThan(4)
    for (const button of buttons) {
      const box = (await button.boundingBox())!
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
    }
    const row = (await bar(page).boundingBox())!
    expect(row.width).toBeLessThanOrEqual(360)
    // Aa and Hide Keyboard, at the row's two ends, are whole on screen.
    for (const name of ['All Formats', 'Hide Keyboard']) {
      const box = (await bar(page).getByRole('button', { name }).boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(360)
      expect(box.y).toBeGreaterThanOrEqual(row.y)
      expect(box.y + box.height).toBeLessThanOrEqual(row.y + row.height)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })

  test('the row waits for the tap that focused the text to end, so the release lands where it was pressed', async ({ page }) => {
    await page.goto(FEATURES)
    // Whether the row could take a press at the moment the finger lifts.
    await page.evaluate(() => {
      document.addEventListener(
        'mouseup',
        () => {
          const row = document.querySelector('[data-slot=rich-text-keyboard-bar] [role=toolbar]')
          ;(window as unknown as { rowAtRelease: string }).rowAtRelease = row ? getComputedStyle(row).visibility : 'none'
        },
        { capture: true, once: true },
      )
    })
    await editor(page, 'formats').locator('p').first().click({ delay: 300 })
    expect(await page.evaluate(() => (window as unknown as { rowAtRelease: string }).rowAtRelease)).not.toBe('visible')
    await expect(bar(page)).toBeVisible()
  })

  test('the row has the list buttons, Insert and Undo, and a press keeps focus in the text', async ({ page }) => {
    await page.goto(FEATURES)
    await tapText(page, 'formats')
    for (const name of ['All Formats', 'Task List', 'Bulleted List', 'Outdent', 'Indent', 'Insert Block', 'Undo'])
      await expect(bar(page).getByRole('button', { name, exact: true })).toBeVisible()
    await bar(page).getByRole('button', { name: 'Bulleted List', exact: true }).click()
    await expect(saved(page, 'formats')).toContainText('- Format me here.')
    await expect(editor(page, 'formats')).toBeFocused()
    await bar(page).getByRole('button', { name: 'Undo', exact: true }).click()
    await expect(saved(page, 'formats')).not.toContainText('- Format me here.')
    await expect(editor(page, 'formats')).toBeFocused()
  })

  // `toolbar="floating"` with `upload` (forms' notes, 17.2): Image in the
  // row, 40px, the fixed toolbar's picker; none without `upload`.
  test('Image is in the row when the editor uploads: a 40px tap, the image goes in, focus stays in the text', async ({ page }) => {
    await page.goto(FEATURES)
    await tapText(page, 'formats')
    await expect(bar(page).getByRole('button', { name: 'Image', exact: true })).toHaveCount(0)

    await page.goto(IMAGE_UPLOADS)
    await tapText(page, 'floating')
    const button = bar(page).getByRole('button', { name: 'Image', exact: true })
    await expect(button).toBeVisible()
    await expectTappable(button)
    const chooser = page.waitForEvent('filechooser')
    await button.click()
    const picker = await chooser
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
    await picker.setFiles([{ name: 'phone.png', mimeType: 'image/png', buffer: png }])
    await expect(editor(page, 'floating')).toBeFocused()
    await expect(editor(page, 'floating').locator('img[src^="blob:"]')).toHaveCount(1)
    await expect(saved(page, 'floating')).toContainText('![](blob:')
    await expect(bar(page)).toBeVisible()
  })

  test('a file the row\'s Image refuses says why in a toast and changes nothing', async ({ page }) => {
    await page.goto(IMAGE_UPLOADS)
    await tapText(page, 'floating')
    const chooser = page.waitForEvent('filechooser')
    await bar(page).getByRole('button', { name: 'Image', exact: true }).click()
    const picker = await chooser
    await picker.setFiles([{ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from([37, 80, 68, 70]) }])
    await expect(page.getByText('That file is a PDF. Choose a JPEG, PNG or WebP image.')).toBeVisible()
    await expect(editor(page, 'floating')).toBeFocused()
    await expect(editor(page, 'floating').locator('[data-slot=rich-text-image-upload], img[src]')).toHaveCount(0)
  })

  test('selected words get their formats first in the row, and no floating bar', async ({ page }) => {
    await page.goto(FEATURES)
    await editor(page, 'formats').locator('p').first().dblclick({ position: { x: 8, y: 8 } })
    await expect(bar(page).getByRole('button').nth(1)).toHaveAccessibleName('Bold')
    await expect(page.getByRole('toolbar', { name: 'Format Selection' })).toHaveCount(0)
    await bar(page).getByRole('button', { name: 'Bold', exact: true }).click()
    await expect(saved(page, 'formats')).toContainText('**Format** me here.')
    await expect(bar(page).getByRole('button', { name: 'Bold', exact: true })).toHaveAttribute('aria-pressed', 'true')
  })

  test('Aa opens every format in the keyboard’s place, the caret kept; the keyboard button closes it', async ({ page }) => {
    await page.goto(FEATURES)
    await tapText(page, 'formats')
    await bar(page).getByRole('button', { name: 'All Formats' }).click()
    const panel = page.getByRole('group', { name: 'All Formats' })
    await expect(panel).toBeVisible()
    // The keyboard gives way: focus stays in the text, which asks for none.
    await expect(editor(page, 'formats')).toBeFocused()
    await expect(editor(page, 'formats')).toHaveAttribute('inputmode', 'none')
    // The row sits on the panel.
    const row = (await bar(page).boundingBox())!
    const box = (await panel.boundingBox())!
    expect(Math.abs(row.y + row.height - box.y)).toBeLessThanOrEqual(1)
    for (const button of await panel.getByRole('button').all()) await expectTappable(button)
    await panel.getByRole('button', { name: 'Heading 2', exact: true }).click()
    await expect(saved(page, 'formats')).toContainText('## Format me here.')
    await bar(page).getByRole('button', { name: 'Keyboard', exact: true }).click()
    await expect(panel).toHaveCount(0)
    await expect(editor(page, 'formats')).not.toHaveAttribute('inputmode', 'none')
    await expect(editor(page, 'formats')).toBeFocused()
  })

  test('two quick presses on the row or the panel never zoom the page: no double-tap zoom there', async ({ page }) => {
    await page.goto(FEATURES)
    await tapText(page, 'formats')
    await bar(page).getByRole('button', { name: 'All Formats' }).click()
    const panel = page.getByRole('group', { name: 'All Formats' })
    await expect(panel).toBeVisible()
    // Safari zooms on a double-tap unless `touch-action` says the place
    // only pans and pinches; a button pressed twice fast is one.
    // Set on the row and the panel, so it holds for every button in them.
    for (const place of [bar(page), panel])
      expect(await place.evaluate((element) => getComputedStyle(element).touchAction)).toBe('manipulation')
  })

  test('Insert opens the slash menu on a new line, and the menu fits above the row', async ({ page }) => {
    await page.goto(FEATURES)
    // A keyboard's worth of the window gone.
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 520 })
    await tapText(page, 'formats')
    await bar(page).getByRole('button', { name: 'Insert Block' }).click()
    const menu = page.getByRole('listbox', { name: 'Blocks' })
    await expect(menu).toBeVisible()
    await expect(saved(page, 'formats')).toContainText('Format me here.\n\n/')
    await expect.poll(async () => {
      const list = (await menu.boundingBox())!
      const row = (await bar(page).boundingBox())!
      return list.y >= 0 && list.y + list.height <= row.y
    }).toBe(true)
    // Its items are 40px, and one picked makes the block.
    await expectTappable(menu.getByRole('option').first())
    await page.keyboard.type('quote')
    await page.keyboard.press('Enter')
    await expect(saved(page, 'formats')).toContainText('Format me here.\n\n>')
  })

  test('a task box takes a tap 40px square, rows apart, and ticks', async ({ page }) => {
    await page.goto(FEATURES)
    const hit = fixture(page, 'tasks').locator('[data-slot=task-box]').first()
    await expectTappable(hit)
    // A tap 15px beside the box, inside the square, still ticks it.
    const box = (await hit.locator('input').boundingBox())!
    await page.touchscreen.tap(box.x + box.width / 2 - 15, box.y + box.height / 2)
    await expect(saved(page, 'tasks')).toContainText('- [x] Open item')
    // The two items' squares never overlap: rows are 40px apart.
    const rows = fixture(page, 'tasks').locator('li[data-item-type=task]')
    const first = (await rows.nth(0).boundingBox())!
    const second = (await rows.nth(1).boundingBox())!
    expect(first.height).toBeGreaterThanOrEqual(TAP)
    expect(second.y).toBeGreaterThanOrEqual(first.y + TAP)
  })

  test('a callout’s icon takes a 40px tap', async ({ page }) => {
    await page.goto(FEATURES)
    await expectTappable(fixture(page, 'callout').locator('[data-slot=rich-text-callout-kind]'))
  })

  test('a table’s grips take a 40px tap, and its rows are 40px', async ({ page }) => {
    await page.goto(TABLES)
    const cell = editor(page, 'compactTable').locator('tr').nth(1).locator('td').first()
    await cell.click()
    const column = fixture(page, 'compactTable').locator('[data-slot=rich-text-table-column-grip]')
    const row = fixture(page, 'compactTable').locator('[data-slot=rich-text-table-row-grip]')
    await expect(column).toBeVisible()
    await expect(row).toBeVisible()
    await expectTappable(column)
    await expectTappable(row)
    expect((await cell.boundingBox())!.height).toBeGreaterThanOrEqual(TAP)
  })

  test('a heading’s fold button takes a 40px tap', async ({ page }) => {
    await page.goto(FOLDING)
    await expectTappable(fixture(page, 'folding').locator('[data-slot=fold-button]:not(.invisible)').first())
  })

  test('Full Screen is in the Aa panel: the field fills the screen, the row stays on it, and the button leaves', async ({ page }) => {
    await page.goto(FEATURES)
    await tapText(page, 'formats')
    await bar(page).getByRole('button', { name: 'All Formats' }).click()
    await page.getByRole('group', { name: 'All Formats' }).getByRole('button', { name: 'Full Screen', exact: true }).click()
    const field = fixture(page, 'formats').locator('[data-slot=rich-text-editor]')
    await expect(field).toHaveAttribute('data-full-screen', 'true')
    await expect(page.getByRole('group', { name: 'All Formats' })).toHaveCount(0)
    await expect(editor(page, 'formats')).toBeFocused()
    await expect(bar(page)).toBeVisible()
    const box = (await bar(page).boundingBox())!
    expect(Math.abs(box.y + box.height - page.viewportSize()!.height)).toBeLessThanOrEqual(1)
    await bar(page).getByRole('button', { name: 'All Formats' }).click()
    await page.getByRole('group', { name: 'All Formats' }).getByRole('button', { name: 'Leave Full Screen', exact: true }).click()
    await expect(field).not.toHaveAttribute('data-full-screen', 'true')
  })

  // `imageButton={false}` and `fullScreenButton={false}`: neither in the row
  // nor in the Aa panel, while the editor still uploads (rich-text-editor.spec.ts
  // "buttons left off": paste, drop and "/image").
  test('with the Image and Full Screen buttons left off, neither is in the row or the Aa panel', async ({ page }) => {
    await page.goto(BUTTONS_LEFT_OFF)
    await tapText(page, 'note')
    await expect(bar(page)).toBeVisible()
    await expect(bar(page).getByRole('button', { name: 'Insert Block', exact: true })).toBeVisible()
    await expect(bar(page).getByRole('button', { name: 'Image', exact: true })).toHaveCount(0)
    await bar(page).getByRole('button', { name: 'All Formats' }).click()
    const panel = page.getByRole('group', { name: 'All Formats' })
    await expect(panel.getByRole('button', { name: 'Heading 2', exact: true })).toBeVisible()
    await expect(panel.getByRole('button', { name: 'Image', exact: true })).toHaveCount(0)
    await expect(panel.getByRole('button', { name: /Full Screen/ })).toHaveCount(0)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`the row and the panel have zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(`${FEATURES}&theme=${theme}`)
      await tapText(page, 'formats')
      await expect(bar(page)).toBeVisible()
      let results = await new AxeBuilder({ page }).include('[data-slot=rich-text-keyboard-bar]').analyze()
      expect(results.violations).toEqual([])
      await bar(page).getByRole('button', { name: 'All Formats' }).click()
      await expect(page.getByRole('group', { name: 'All Formats' })).toBeVisible()
      results = await new AxeBuilder({ page }).include('[data-slot=rich-text-keyboard-bar]').analyze()
      expect(results.violations).toEqual([])
    })
  }

  // A selected image's description (rich-text-image-box.tsx) by touch:
  // a tap selects the photo, its button is a 40px tap, Apply saves.
  test('a tapped image gets a 40px Description button; its box saves the description', async ({ page }) => {
    await page.goto(IMAGE_UPLOADS)
    const photo = editor(page, 'described').locator('img[src]').nth(1)
    await photo.tap()
    const button = fixture(page, 'described').locator('[data-slot=rich-text-image-button]').getByRole('button', { name: 'Add Description' })
    await expect(button).toBeVisible()
    await expectTappable(button)
    await button.tap()
    const box = page.getByRole('dialog', { name: 'Add Description' })
    await box.getByRole('textbox', { name: 'Image Description' }).fill('The desk from the door')
    await box.getByRole('button', { name: 'Apply' }).tap()
    await expect(box).toHaveCount(0)
    await expect(photo).toHaveAttribute('alt', 'The desk from the door')
    await expect(saved(page, 'described')).toContainText('![The desk from the door](/sample-photo.svg)')
  })
  // A record's Notes tab, the editor's code held back: a tap on the note's
  // drawn text is a tap on the note.
  test('a tap on the text drawn while the editor loads focuses the editor once it is up', async ({ page }) => {
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/milkdown-editor-*.js', async (route) => {
      await held
      await route.continue()
    })
    await page.goto(STARTING)
    await page.getByRole('button', { name: 'Open a Record' }).tap()
    await page.locator('[data-fixture="record"] [data-state=loading]').getByText('Ask about the piano.').tap()
    await expect(page.getByTestId('record-panel')).not.toBeFocused()
    release()
    // The editor itself, not the textarea that held the keys.
    await expect(fixture(page, 'record').locator('[contenteditable=true]')).toBeFocused()
  })
})

test.describe('on a laptop', () => {
  test.skip(({ isMobile }) => isMobile, 'the desktop project only')

  test('the rows above the text and the floating bar stay; no keyboard row, no tap areas', async ({ page }) => {
    await page.goto(FEATURES)
    await expect(fixture(page, 'formats').getByRole('toolbar', { name: 'Formatting' })).toBeVisible()
    await editor(page, 'formats').locator('p').first().dblclick({ position: { x: 8, y: 8 } })
    await expect(page.getByRole('toolbar', { name: 'Format Selection' })).toBeVisible()
    await expect(page.locator('[data-slot=rich-text-keyboard-bar]')).toHaveCount(0)
    // The task box as it was: 16px, its row as tall as its line.
    const hit = fixture(page, 'tasks').locator('[data-slot=task-box]').first()
    expect((await tapArea(hit)).width).toBeLessThan(TAP)
    expect((await fixture(page, 'tasks').locator('li[data-item-type=task]').first().boundingBox())!.height).toBeLessThan(TAP)
  })
})
