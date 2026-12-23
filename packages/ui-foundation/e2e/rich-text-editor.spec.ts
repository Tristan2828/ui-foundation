import AxeBuilder from './axe'
import type { Locator, Page } from '@playwright/test'
import { afterPause, altF10AsItAppears, caretRead, focusSettled, newUndoStep, PAST_FOCUS_MS, pastDoubleClick, pastFocus } from './editor-timing'
import { expect, test } from './test'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { MARKDOWN_FIXTURES } from '../src/components/app/rich-text-editor.fixtures'

// The rich-text editor's promise, in a real browser on the real editor:
// Markdown in, Markdown out, nothing the person didn't touch rewritten,
// and no HTML getting in. The RoundTrip story renders one editor per
// fixture, each with the Markdown it would save beside it.
const ROUND_TRIP = 'http://localhost:6180/story.html?id=app-richtexteditor--round-trip'

const processor = unified().use(remarkParse).use(remarkGfm)
function lastBlockStart(markdown: string) {
  return processor.parse(markdown).children.at(-1)!.position!.start.offset!
}

function editor(page: Page, name: string) {
  return page.getByRole('textbox', { name, exact: true })
}

function saved(page: Page, name: string) {
  return page.getByTestId(`saved-${name}`)
}

// Puts the caret at the very end of the document: a click on its last
// block, then the end of the document. ProseMirror settles the selection
// a moment after it takes focus; a key pressed inside that moment (no
// person is that fast) can be undone by it, so focus settles first.
// Ctrl+End moves the browser's caret; the editor reads it into its own
// selection when the page's `selectionchange` task runs, which on a busy
// machine can come after the next key or paste, so those land where the
// tap was. Firing it here makes the editor read the caret now.
async function caretAtEnd(page: Page, name: string) {
  await editor(page, name).locator(':scope > *').last().click()
  await expect(editor(page, name)).toBeFocused()
  await focusSettled(page)
  await page.keyboard.press('ControlOrMeta+End')
  await editor(page, name).evaluate((element) => element.ownerDocument.dispatchEvent(new Event('selectionchange')))
}

test.describe('rich-text round trip', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ROUND_TRIP)
    await expect(editor(page, 'headings')).toBeVisible()
  })

  for (const [name, { markdown }] of Object.entries(MARKDOWN_FIXTURES)) {
    test(`${name}: typing and taking it back saves the text unchanged`, async ({ page }) => {
      await caretAtEnd(page, name)
      await page.keyboard.type('xyz')
      await expect(saved(page, name)).toContainText('xyz')
      for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace')
      await afterPause(page)
      // Polled too: on a phone (Android) ProseMirror reads a Backspace from the DOM a moment later.
      await expect.poll(() => saved(page, name).textContent()).toBe(markdown)
    })

    test(`${name}: editing the last block keeps every other block as written`, async ({ page }) => {
      await caretAtEnd(page, name)
      await page.keyboard.type(' Edited')
      await expect(saved(page, name)).toContainText('Edited')
      await afterPause(page)
      const text = (await saved(page, name).textContent())!
      const start = lastBlockStart(markdown)
      expect(text.slice(0, start)).toBe(markdown.slice(0, start))
    })
  }

  // Blocks indented by a few spaces, and footnotes: editing the paragraph
  // before them keeps each as written, its first line's indent included.
  for (const name of ['indentedList', 'indentedFence', 'indentedQuote', 'footnotes']) {
    test(`${name}: editing the first paragraph keeps the rest as written`, async ({ page }) => {
      const { markdown } = MARKDOWN_FIXTURES[name]
      // At its start: the middle of a paragraph can be a footnote's mark.
      await editor(page, name).locator('p').first().click({ position: { x: 4, y: 6 } })
      await expect(editor(page, name)).toBeFocused()
      await focusSettled(page)
      await page.keyboard.press('End')
      await page.keyboard.type(' Edited')
      await afterPause(page)
      const firstLine = markdown.slice(0, markdown.indexOf('\n'))
      await expect.poll(() => saved(page, name).textContent()).toBe(markdown.replace(firstLine, `${firstLine} Edited`))
      await expect(page.locator(`[data-fixture="${name}"]`).getByText(/can't be saved/)).toHaveCount(0)
    })
  }

  test('only ~~ strikes through: single tildes are words, read and typed', async ({ page }) => {
    const box = editor(page, 'singleTildes')
    await expect(box.locator('del, s')).toHaveText(['not 8'])
    await expect(box).toContainText('From 2~3 to 5~6 times')
    await caretAtEnd(page, 'singleTildes')
    await page.keyboard.type(' About ~5 to ~6 and ~~gone~~ now')
    await afterPause(page)
    await expect(box.locator('del, s')).toHaveText(['not 8', 'gone'])
    await expect(saved(page, 'singleTildes')).toContainText('About ~5 to ~6 and ~~gone~~ now')
  })

  test('headings render under the page outline, from <h3>', async ({ page }) => {
    const headings = page.locator('[data-fixture="headings"]')
    await expect(headings.locator('h3')).toHaveText('Title')
    await expect(headings.locator('h4')).toHaveText('Second level')
    await expect(headings.locator('h1, h2')).toHaveCount(0)
  })

  test('raw HTML in the text shows as its characters, never as markup', async ({ page }) => {
    const box = editor(page, 'rawHtml')
    await expect(box).toContainText('<b>')
    await expect(box).toContainText('<script>alert(1)</script>')
    await expect(box.locator('b, script, div > div')).toHaveCount(0)
  })

  test('pasted HTML adds no markup: an HTML chip becomes plain text', async ({ page }) => {
    await caretAtEnd(page, 'headings')
    await editor(page, 'headings').evaluate((element) => {
      const data = new DataTransfer()
      data.setData(
        'text/html',
        '<p>Pasted <b>bold</b> <span data-type="html" data-value="<img src=x onerror=alert(1)>">chip</span></p>',
      )
      element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    })
    await expect(saved(page, 'headings')).toContainText('Pasted **bold**')
    await afterPause(page)
    const text = (await saved(page, 'headings').textContent())!
    // The chip's HTML is now text, escaped so it can never parse as markup.
    expect(text).not.toMatch(/(^|[^\\])<img/)
    expect(text).toContain('\\<img')
  })

  test('an empty line is never written as HTML', async ({ page }) => {
    await caretAtEnd(page, 'headings')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.keyboard.type('After a gap')
    await expect(saved(page, 'headings')).toContainText('After a gap')
    await afterPause(page)
    expect(await saved(page, 'headings').textContent()).not.toContain('<br')
  })

  test("a task item's checkbox ticks it", async ({ page }) => {
    const box = page.locator('[data-fixture="taskList"]').getByRole('checkbox', { name: 'Done' }).first()
    await expect(box).not.toBeChecked()
    await box.click()
    await expect(box).toBeChecked()
    await expect(saved(page, 'taskList')).toContainText('- [x] Open item')
  })

  test('typing Markdown shortcuts formats as you go', async ({ page }) => {
    await caretAtEnd(page, 'headings')
    await page.keyboard.press('Enter')
    // `- ` turns the line into a list; the rest goes in the item.
    await page.keyboard.type('- ', { delay: 50 })
    await expect(editor(page, 'headings').locator('ul li')).toHaveCount(1)
    await page.keyboard.type('first item')
    await expect(editor(page, 'headings').locator('ul li')).toHaveText('first item')
    await expect(saved(page, 'headings')).toContainText('\n\n- first item\n')
  })

  test('>## at a line\'s start makes a toggle heading (># and >### likewise); ## stays plain', async ({ page }) => {
    await caretAtEnd(page, 'headings')
    await page.keyboard.press('Enter')
    await page.keyboard.type('>## ', { delay: 50 })
    await page.keyboard.type('Toggled')
    await expect(saved(page, 'headings')).toContainText('\n\n## Toggled {toggle="true"}\n')
    await page.keyboard.press('Enter')
    await page.keyboard.type('>### ', { delay: 50 })
    await page.keyboard.type('Smaller')
    await expect(saved(page, 'headings')).toContainText('\n\n### Smaller {toggle="true"}\n')
    await page.keyboard.press('Enter')
    await page.keyboard.type('## ', { delay: 50 })
    await page.keyboard.type('Plain')
    await expect(saved(page, 'headings')).toContainText('\n\n## Plain\n')
  })
})

// What the editor does beyond formatting, on the Features story: paste
// and copy as Markdown, links, ticking a task from the keyboard, the
// placeholder and the length count.
const FEATURES = 'http://localhost:6180/story.html?id=app-richtexteditor--features'

async function paste(page: Page, name: string, data: Record<string, string>) {
  await editor(page, name).evaluate((element, entries) => {
    const transfer = new DataTransfer()
    for (const [type, value] of Object.entries(entries)) transfer.setData(type, value)
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }))
  }, data)
}

// Selects the first word of the last line ("Plain"), from the keyboard.
async function selectFirstWord(page: Page, name: string) {
  await caretAtEnd(page, name)
  await page.keyboard.press('Home')
  for (let i = 0; i < 'Plain'.length; i++) await page.keyboard.press('Shift+ArrowRight')
  // ProseMirror reads a keyboard selection on the browser's next
  // selectionchange; a key pressed inside that moment sees the old one.
  await caretRead(page)
}

// The caret in "setup guide" from the keyboard (a click on the link
// opens it): the start of the first line, then into "setup".
async function putCaretInLink(page: Page) {
  await editor(page, 'links').locator('p').first().click({ position: { x: 2, y: 8 } })
  await focusSettled(page)
  await page.keyboard.press('Home')
  for (let i = 0; i < 'See the se'.length; i++) await page.keyboard.press('ArrowRight')
  await caretRead(page)
}

test.describe('editing features', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FEATURES)
    await expect(editor(page, 'links')).toBeVisible()
  })

  test('Markdown pasted as plain text arrives formatted, and still adds no HTML', async ({ page }) => {
    await caretAtEnd(page, 'links')
    await page.keyboard.press('Enter')
    await paste(page, 'links', { 'text/plain': '## Pasted\n\n**bold** and <b>tag</b>\n\n- one\n- two' })
    const box = editor(page, 'links')
    await expect(box.locator('h4')).toHaveText('Pasted')
    await expect(box.locator('strong')).toHaveText('bold')
    await expect(box.locator('ul li')).toHaveCount(2)
    await expect(box.locator('b')).toHaveCount(0)
    await afterPause(page)
    const text = (await saved(page, 'links').textContent())!
    expect(text).toContain('## Pasted\n\n**bold** and')
    expect(text).toContain('- one\n- two')
    expect(text).not.toMatch(/(^|[^\\])<b>/)
  })

  test('plain text with no Markdown in it pastes as typed, its spaces kept', async ({ page }) => {
    await caretAtEnd(page, 'links')
    await paste(page, 'links', { 'text/plain': ' and more' })
    await expect(saved(page, 'links')).toContainText('Plain words here. and more')
  })

  test('a copy is Markdown', async ({ page }) => {
    await editor(page, 'links').click()
    await page.keyboard.press('ControlOrMeta+a')
    const copied = await editor(page, 'links').evaluate((element) => {
      const transfer = new DataTransfer()
      element.dispatchEvent(new ClipboardEvent('copy', { clipboardData: transfer, bubbles: true, cancelable: true }))
      return transfer.getData('text/plain')
    })
    expect(copied).toContain('See the [setup guide](https://example.com/setup) for details.')
  })

  test("words copied from a table's cell are those words, not a table of their own", async ({ page }) => {
    const table = editor(page, 'table')
    await table.getByRole('cell', { name: 'Leg' }).getByText('Leg').dblclick()
    const copied = await table.evaluate((element) => {
      const transfer = new DataTransfer()
      element.dispatchEvent(new ClipboardEvent('copy', { clipboardData: transfer, bubbles: true, cancelable: true }))
      return transfer.getData('text/plain')
    })
    expect(copied).toBe('Leg')
  })

  test('Ctrl/Cmd+K links the selected words: Enter applies, focus comes back', async ({ page }) => {
    await selectFirstWord(page, 'links')
    await page.keyboard.press('ControlOrMeta+k')
    const box = page.getByRole('dialog', { name: 'Add Link' })
    const address = box.getByRole('textbox', { name: 'Link Address' })
    await expect(address).toBeFocused()
    await address.fill('example.com/plain')
    await page.keyboard.press('Enter')
    await expect(box).toHaveCount(0)
    await expect(editor(page, 'links')).toBeFocused()
    await expect(editor(page, 'links').getByRole('link', { name: 'Plain', exact: true })).toHaveAttribute('href', 'https://example.com/plain')
    await expect(saved(page, 'links')).toContainText('[Plain](https://example.com/plain) words here.')
  })

  test('on a link, Ctrl/Cmd+K edits it, and Remove link takes it off', async ({ page }) => {
    // A click on the link would open it, so the caret goes in from the
    // keyboard: the start of "See the setup guide", then into "setup".
    await putCaretInLink(page)
    await page.keyboard.press('ControlOrMeta+k')
    const box = page.getByRole('dialog', { name: 'Edit Link' })
    await expect(box.getByRole('textbox', { name: 'Link Address' })).toHaveValue('https://example.com/setup')
    await box.getByRole('button', { name: 'Remove Link' }).click()
    await expect(box).toHaveCount(0)
    await expect(saved(page, 'links')).toContainText('See the setup guide for details.')
  })

  test('a click on a link opens it in a new tab; the text is left as it was', async ({ page }) => {
    await page.context().route('https://example.com/**', (route) => route.fulfill({ body: 'opened' }))
    await afterPause(page)
    const before = await saved(page, 'links').textContent()
    const opened = page.waitForEvent('popup')
    await editor(page, 'links').getByRole('link', { name: 'setup guide' }).click()
    const tab = await opened
    expect(tab.url()).toBe('https://example.com/setup')
    // This page stays where it was, and nothing was typed or saved.
    expect(page.url()).toBe(FEATURES)
    // eslint-disable-next-line no-restricted-properties -- a new tab opening takes focus away: nothing typed or saved has no event to wait on
    await page.waitForTimeout(400)
    await afterPause(page)
    expect(await saved(page, 'links').textContent()).toBe(before)
  })

  test('Ctrl/Cmd+click opens a link in a new tab; the caret and the text stay as they were', async ({ page }) => {
    await page.context().route('https://example.com/**', (route) => route.fulfill({ body: 'opened' }))
    await caretAtEnd(page, 'links')
    await afterPause(page)
    const before = await saved(page, 'links').textContent()
    const opened = page.context().waitForEvent('page')
    await editor(page, 'links').getByRole('link', { name: 'setup guide' }).click({ modifiers: ['ControlOrMeta'] })
    const tab = await opened
    await tab.waitForLoadState()
    expect(tab.url()).toBe('https://example.com/setup')
    // Opened with noopener: the new tab can't reach this page.
    expect(await tab.evaluate(() => window.opener)).toBeNull()
    // This page stays where it was, the caret where it was (the block
    // wasn't selected), and nothing was typed or saved.
    expect(page.url()).toBe(FEATURES)
    await page.bringToFront()
    await page.keyboard.type('!')
    await expect(saved(page, 'links')).toContainText('Plain words here.!')
    expect((await saved(page, 'links').textContent())!.replace('Plain words here.!', 'Plain words here.')).toBe(before)
  })

  test('a link opens only on a plain or Ctrl/Cmd+click: not on Shift+click or a drag over its words', async ({ page }) => {
    let popups = 0
    page.on('popup', () => popups++)
    const link = editor(page, 'links').getByRole('link', { name: 'setup guide' })
    await editor(page, 'links').locator('p').first().click({ position: { x: 2, y: 8 } })
    await focusSettled(page)
    await link.click({ modifiers: ['Shift'] })
    await link.click({ modifiers: ['ControlOrMeta', 'Shift'] })
    const box = (await link.boundingBox())!
    await page.mouse.move(box.x + 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 5 })
    await page.mouse.up()
    // A drag with Ctrl/Cmd held either.
    await page.keyboard.down('ControlOrMeta')
    await page.mouse.move(box.x + 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 5 })
    await page.mouse.up()
    await page.keyboard.up('ControlOrMeta')
    // eslint-disable-next-line no-restricted-properties -- checks no popup opens: nothing to wait on
    await page.waitForTimeout(PAST_FOCUS_MS)
    expect(popups).toBe(0)
    await expect(link).toHaveCSS('cursor', 'pointer')
  })

  test("the link box's Open Link opens the address in a new tab, and only a web or email address", async ({ page }) => {
    await page.context().route('https://example.com/**', (route) => route.fulfill({ body: 'opened' }))
    await putCaretInLink(page)
    await page.keyboard.press('ControlOrMeta+k')
    const box = page.getByRole('dialog', { name: 'Edit Link' })
    const open = box.getByRole('button', { name: 'Open Link (opens in a new tab)' })
    const opened = page.context().waitForEvent('page')
    await open.click()
    const tab = await opened
    await tab.waitForLoadState()
    expect(tab.url()).toBe('https://example.com/setup')
    expect(await tab.evaluate(() => window.opener)).toBeNull()
    await tab.close()
    // The box stays as it was, and an address that could run code opens nothing.
    await expect(box).toBeVisible()
    let popups = 0
    page.on('popup', () => popups++)
    await box.getByRole('textbox', { name: 'Link Address' }).fill('javascript:alert(1)')
    await open.click()
    await expect(box.getByRole('alert')).toHaveText('Enter a web or email address, like https://example.com.')
    await box.getByRole('textbox', { name: 'Link Address' }).fill('')
    await expect(open).toBeDisabled()
    // eslint-disable-next-line no-restricted-properties -- checks no popup opens: nothing to wait on
    await page.waitForTimeout(PAST_FOCUS_MS)
    expect(popups).toBe(0)
    await page.keyboard.press('Escape')
    await expect(saved(page, 'links')).toContainText('See the [setup guide](https://example.com/setup) for details.')
  })

  test('a new link has no Open Link: there is nothing to open yet', async ({ page }) => {
    await selectFirstWord(page, 'links')
    await page.keyboard.press('ControlOrMeta+k')
    const box = page.getByRole('dialog', { name: 'Add Link' })
    await expect(box.getByRole('textbox', { name: 'Link Address' })).toBeFocused()
    await expect(box.getByRole('button', { name: /Open Link/ })).toHaveCount(0)
  })

  test('an address that could run code is refused; Esc closes the box', async ({ page }) => {
    await afterPause(page)
    const before = await saved(page, 'links').textContent()
    await selectFirstWord(page, 'links')
    await page.keyboard.press('ControlOrMeta+k')
    const box = page.getByRole('dialog', { name: 'Add Link' })
    await box.getByRole('textbox', { name: 'Link Address' }).fill('javascript:alert(1)')
    await page.keyboard.press('Enter')
    await expect(box.getByRole('alert')).toHaveText('Enter a web or email address, like https://example.com.')
    await expect(box.getByRole('textbox', { name: 'Link Address' })).toHaveAccessibleDescription(
      'Enter a web or email address, like https://example.com.',
    )
    // Two words are not an address either.
    await box.getByRole('textbox', { name: 'Link Address' }).fill('setup guide')
    await page.keyboard.press('Enter')
    await expect(box.getByRole('alert')).toHaveText('An address has no spaces. Remove them, or write each as %20.')
    await page.keyboard.press('Escape')
    await expect(box).toHaveCount(0)
    await expect(editor(page, 'links')).toBeFocused()
    await afterPause(page)
    expect(await saved(page, 'links').textContent()).toBe(before)
  })

  test('Ctrl/Cmd+Shift+Enter ticks the task item the caret is in', async ({ page }) => {
    await editor(page, 'tasks').getByText('Open item').click()
    await focusSettled(page)
    await page.keyboard.press('ControlOrMeta+Shift+Enter')
    await expect(saved(page, 'tasks')).toContainText('- [x] Open item')
    await expect(page.locator('[data-fixture="tasks"]').getByRole('checkbox', { name: 'Done' }).first()).toBeChecked()
    await page.keyboard.press('ControlOrMeta+Shift+Enter')
    await expect(saved(page, 'tasks')).toContainText('- [ ] Open item')
  })

  test('the placeholder shows while the document is empty', async ({ page }) => {
    const box = editor(page, 'empty')
    await expect(box).toHaveAttribute('aria-placeholder', 'Write a description')
    await expect(box.locator('p[data-placeholder="Write a description"]')).toHaveCount(1)
    await box.click()
    await page.keyboard.type('Now it has words.')
    await expect(box.locator('p[data-placeholder]')).toHaveCount(0)
  })

  test('the count shows near the limit, describes the editor, and says when it is over', async ({ page }) => {
    await expect(editor(page, 'nearLimit')).toHaveAccessibleDescription('47 of 55 characters')
    await expect(editor(page, 'overLimit')).toHaveAccessibleDescription('9 characters over the limit of 20')
    // Below 80% of the limit there's no count.
    await caretAtEnd(page, 'nearLimit')
    for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace')
    await expect(page.locator('[data-fixture="nearLimit"] [data-slot=rich-text-editor-count]')).toHaveCount(0)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`the link box has zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(`${FEATURES}&theme=${theme}`)
      await selectFirstWord(page, 'links')
      await page.keyboard.press('ControlOrMeta+k')
      const box = page.getByRole('dialog', { name: 'Add Link' })
      await box.getByRole('textbox', { name: 'Link Address' }).fill('javascript:x')
      await page.keyboard.press('Enter')
      await expect(box.getByRole('alert')).toBeVisible()
      const results = await new AxeBuilder({ page })
        .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
        .analyze()
      expect(results.violations).toEqual([])
    })
  }
})

// The fixed toolbar, on the Features story's "formats" editor.
test.describe('toolbar', () => {
  const toolbar = (page: Page, name: string) =>
    page.locator(`[data-fixture="${name}"]`).getByRole('toolbar', { name: 'Formatting' })

  // Selects the first word of the first line ("Format"), from the keyboard.
  async function selectFormat(page: Page) {
    await editor(page, 'formats').locator('p').first().click()
    await pastFocus(page)
    await page.keyboard.press('Home')
    for (let i = 0; i < 'Format'.length; i++) await page.keyboard.press('Shift+ArrowRight')
    await caretRead(page)
  }

  // The caret in the first line, for a block format.
  async function caretInFirstLine(page: Page) {
    await editor(page, 'formats').locator('p').first().click()
    await focusSettled(page)
  }

  const button = (page: Page, label: string) => toolbar(page, 'formats').getByRole('button', { name: label, exact: true })

  test.skip(({ isMobile }) => isMobile, 'a laptop: a phone has the bar pinned to its keyboard (rich-text-phone.spec.ts)')

  test.beforeEach(async ({ page }) => {
    await page.goto(FEATURES)
    await expect(editor(page, 'formats')).toBeVisible()
  })

  test('one row of named buttons, each with its shortcut, one tab stop', async ({ page }) => {
    const bar = toolbar(page, 'formats')
    const labels = [
      'Bold', 'Italic', 'Strikethrough', 'Code', 'Highlight', 'Heading 1', 'Heading 2', 'Heading 3', 'Toggle Heading',
      'Task List', 'Bulleted List', 'Numbered List', 'Quote', 'Callout', 'Code Block', 'Divider', 'Table', 'Link', 'Full Screen',
    ]
    await expect(bar.getByRole('button')).toHaveCount(labels.length)
    for (const label of labels) await expect(bar.getByRole('button', { name: label, exact: true })).toBeVisible()
    await expect(button(page, 'Bold')).toHaveAttribute('aria-keyshortcuts', /^(Control|Meta)\+B$/)
    // Notion's block keys: Ctrl+Shift and a digit, Cmd+Option on a Mac.
    await expect(button(page, 'Bulleted List')).toHaveAttribute('aria-keyshortcuts', /^(Control\+Shift|Meta\+Alt)\+5$/)
    // A task's key shown is 7 (4 also works where the browser passes it).
    await expect(button(page, 'Task List')).toHaveAttribute('aria-keyshortcuts', /^(Control\+Shift|Meta\+Alt)\+7$/)
    await expect(button(page, 'Strikethrough')).toHaveAttribute('aria-keyshortcuts', /^(Control|Meta)\+Shift\+S$/)
    await expect(bar.locator('[tabindex="0"]')).toHaveCount(1)
    await expect(bar).toHaveAttribute('aria-controls', /.+/)
  })

  test('the arrow keys, Home and End move along it; Shift+Tab from the text reaches it', async ({ page }) => {
    await caretInFirstLine(page)
    await page.keyboard.press('Shift+Tab')
    await expect(button(page, 'Bold')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(button(page, 'Italic')).toBeFocused()
    await page.keyboard.press('End')
    await expect(button(page, 'Full Screen')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(button(page, 'Bold')).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(button(page, 'Full Screen')).toBeFocused()
    await page.keyboard.press('Home')
    await expect(button(page, 'Bold')).toBeFocused()
  })

  test('a mark: on the selection, pressed while on, off again; the text keeps focus', async ({ page }) => {
    await selectFormat(page)
    // The text never loses focus during a press (on a phone, losing it
    // closes the keyboard and opens it again).
    await editor(page, 'formats').evaluate((element) => {
      ;(window as unknown as { blurs: number }).blurs = 0
      element.addEventListener('blur', () => (window as unknown as { blurs: number }).blurs++)
    })
    await button(page, 'Bold').click()
    await expect(editor(page, 'formats')).toBeFocused()
    expect(await page.evaluate(() => (window as unknown as { blurs: number }).blurs)).toBe(0)
    await expect(saved(page, 'formats')).toContainText('**Format** me here.')
    await expect(button(page, 'Bold')).toHaveAttribute('aria-pressed', 'true')
    await expect(button(page, 'Italic')).toHaveAttribute('aria-pressed', 'false')
    await button(page, 'Bold').click()
    await expect(saved(page, 'formats')).toContainText('Format me here.')
    await expect(saved(page, 'formats')).not.toContainText('**')
    await button(page, 'Strikethrough').click()
    await expect(saved(page, 'formats')).toContainText('~~Format~~ me here.')
  })

  test('from the keyboard: Enter on a button formats, and focus goes back to the text', async ({ page }) => {
    await selectFormat(page)
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('ArrowRight')
    await expect(button(page, 'Italic')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(editor(page, 'formats')).toBeFocused()
    await expect(saved(page, 'formats')).toContainText('*Format* me here.')
  })

  test('headings, a quote and a code block turn the line into one, and back', async ({ page }) => {
    const first = () => saved(page, 'formats')
    await caretInFirstLine(page)
    await button(page, 'Heading 1').click()
    await expect(first()).toContainText('# Format me here.')
    await expect(button(page, 'Heading 1')).toHaveAttribute('aria-pressed', 'true')
    await button(page, 'Heading 2').click()
    await expect(first()).toContainText('## Format me here.')
    await button(page, 'Heading 3').click()
    await expect(first()).toContainText('### Format me here.')
    await expect(button(page, 'Heading 2')).toHaveAttribute('aria-pressed', 'false')
    await button(page, 'Heading 3').click()
    await expect(first()).not.toContainText('#')
    await button(page, 'Quote').click()
    await expect(first()).toContainText('> Format me here.')
    await button(page, 'Quote').click()
    await expect(first()).not.toContainText('>')
    await button(page, 'Code Block').click()
    await expect(first()).toContainText('```\nFormat me here.\n```')
    await button(page, 'Code Block').click()
    await expect(first()).not.toContainText('```')
  })

  test('Toggle heading turns a heading into a toggle one and back, its level kept; a plain line becomes a toggle ##', async ({ page }) => {
    const first = () => saved(page, 'formats')
    await caretInFirstLine(page)
    await button(page, 'Toggle Heading').click()
    await expect(first()).toContainText('## Format me here. {toggle="true"}')
    await expect(button(page, 'Toggle Heading')).toHaveAttribute('aria-pressed', 'true')
    await expect(button(page, 'Heading 2')).toHaveAttribute('aria-pressed', 'false')
    // Heading 3 makes it a plain ###.
    await button(page, 'Heading 3').click()
    await expect(first()).toContainText('### Format me here.\n')
    await expect(first()).not.toContainText('toggle')
    await button(page, 'Toggle Heading').click()
    await expect(first()).toContainText('### Format me here. {toggle="true"}')
    await button(page, 'Toggle Heading').click()
    await expect(first()).not.toContainText('toggle')
    await expect(button(page, 'Heading 3')).toHaveAttribute('aria-pressed', 'true')
  })

  test('lists: bulleted, then numbered, then tasks, then plain again', async ({ page }) => {
    const text = () => saved(page, 'formats')
    await caretInFirstLine(page)
    await button(page, 'Bulleted List').click()
    await expect(text()).toContainText('- Format me here.')
    await expect(button(page, 'Bulleted List')).toHaveAttribute('aria-pressed', 'true')
    await button(page, 'Numbered List').click()
    await expect(text()).toContainText('1. Format me here.')
    await expect(button(page, 'Bulleted List')).toHaveAttribute('aria-pressed', 'false')
    await button(page, 'Task List').click()
    await expect(text()).toContainText('- [ ] Format me here.')
    await expect(button(page, 'Task List')).toHaveAttribute('aria-pressed', 'true')
    await button(page, 'Task List').click()
    await expect(text()).toContainText('Format me here.\n\nSecond line.')
    await expect(text()).not.toContainText('- ')
  })

  test('Link opens the link box for the selection', async ({ page }) => {
    await selectFormat(page)
    await button(page, 'Link').click()
    const box = page.getByRole('dialog', { name: 'Add Link' })
    await box.getByRole('textbox', { name: 'Link Address' }).fill('example.com')
    await page.keyboard.press('Enter')
    await expect(saved(page, 'formats')).toContainText('[Format](https://example.com) me here.')
    await expect(button(page, 'Link')).toHaveAttribute('aria-pressed', 'true')
  })

  test('read-only, every button is disabled but Full screen (reading is what it is for)', async ({ page }) => {
    const buttons = toolbar(page, 'readOnly').getByRole('button')
    await expect(buttons).toHaveCount(19)
    for (const one of await buttons.all()) {
      if ((await one.getAttribute('aria-label')) === 'Full Screen') await expect(one).toBeEnabled()
      else await expect(one).toBeDisabled()
    }
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`pressed, focused and with its tooltip open, zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(`${FEATURES}&theme=${theme}`)
      await selectFormat(page)
      await button(page, 'Bold').click()
      await button(page, 'Italic').hover()
      await expect(page.locator('[data-slot=tooltip-content][data-open]')).toHaveText(/^Italic \((⌘I|Ctrl\+I)\)$/)
      const results = await new AxeBuilder({ page })
        .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
        .analyze()
      expect(results.violations).toEqual([])
    })
  }
})

// The floating toolbar over selected words, on the Features story's
// "formats" editor ("Format me here.", "Second line.", "Third line.").
test.describe('floating toolbar', () => {
  test.skip(({ isMobile }) => isMobile, 'a laptop: on a phone the bar pinned to its keyboard has the formats for words (rich-text-phone.spec.ts)')
  const floating = (page: Page) => page.getByRole('toolbar', { name: 'Format Selection' })
  const floatingButton = (page: Page, label: string) => floating(page).getByRole('button', { name: label, exact: true })
  const fixed = (page: Page) => page.locator('[data-fixture="formats"]').getByRole('toolbar', { name: 'Formatting' })

  // Selects the first word of a line with the mouse: a double click on it
  // (a line's box is the text's full width, so not at its middle).
  async function pickWord(page: Page, line: number) {
    await editor(page, 'formats').locator('p').nth(line).dblclick({ position: { x: 8, y: 8 } })
    await focusSettled(page)
  }

  // Selects the first word of the first line ("Format"), from the keyboard.
  async function selectFormat(page: Page) {
    await editor(page, 'formats').locator('p').first().click()
    await pastFocus(page)
    await page.keyboard.press('Home')
    for (let i = 0; i < 'Format'.length; i++) await page.keyboard.press('Shift+ArrowRight')
    await caretRead(page)
  }

  test.beforeEach(async ({ page }) => {
    await page.goto(FEATURES)
    await expect(editor(page, 'formats')).toBeVisible()
  })

  test('shows over selected words with the formats for words, and goes when the selection does', async ({ page }) => {
    await expect(floating(page)).toHaveCount(0)
    await pickWord(page, 1)
    await expect(floating(page)).toBeVisible()
    const labels = ['Bold', 'Italic', 'Strikethrough', 'Code', 'Highlight', 'Link']
    await expect(floating(page).getByRole('button')).toHaveCount(labels.length)
    for (const label of labels) await expect(floatingButton(page, label)).toBeVisible()
    await expect(floating(page).locator('[tabindex="0"]')).toHaveCount(1)
    await expect(floating(page)).toHaveAttribute('aria-controls', /.+/)
    await expect(editor(page, 'formats')).toHaveAttribute('aria-keyshortcuts', 'Alt+F10')
    await page.keyboard.press('ArrowRight')
    await expect(floating(page)).toHaveCount(0)
  })

  test('above the words when there is room in the text, centred on them', async ({ page }) => {
    await pickWord(page, 2)
    const words = (await editor(page, 'formats').locator('p').nth(2).boundingBox())!
    const bar = (await floating(page).boundingBox())!
    expect(bar.y + bar.height).toBeLessThanOrEqual(words.y)
    await expect(floating(page)).toHaveAttribute('data-side', 'top')
  })

  test('on the first line it shows below the words, never over the fixed toolbar', async ({ page }) => {
    await pickWord(page, 0)
    const bar = (await floating(page).boundingBox())!
    const top = (await fixed(page).boundingBox())!
    const words = (await editor(page, 'formats').locator('p').first().boundingBox())!
    expect(bar.y).toBeGreaterThan(words.y)
    expect(bar.y).toBeGreaterThanOrEqual(top.y + top.height)
    await expect(floating(page)).toHaveAttribute('data-side', 'bottom')
  })

  test('waits for the mouse to be up before showing', async ({ page }) => {
    await editor(page, 'formats').scrollIntoViewIfNeeded()
    const line = (await editor(page, 'formats').locator('p').nth(1).boundingBox())!
    await page.mouse.move(line.x + 2, line.y + line.height / 2)
    await page.mouse.down()
    await page.mouse.move(line.x + 60, line.y + line.height / 2, { steps: 5 })
    // eslint-disable-next-line no-restricted-properties -- checks the bar stays hidden while the mouse is down: nothing to wait on
    await page.waitForTimeout(100)
    await expect(floating(page)).toHaveCount(0)
    await page.mouse.up()
    await expect(floating(page)).toBeVisible()
  })

  test('a press formats the words, shows it pressed, and keeps focus in the text', async ({ page }) => {
    await pickWord(page, 0)
    await editor(page, 'formats').evaluate((element) => {
      ;(window as unknown as { blurs: number }).blurs = 0
      element.addEventListener('blur', () => (window as unknown as { blurs: number }).blurs++)
    })
    await floatingButton(page, 'Bold').click()
    await expect(editor(page, 'formats')).toBeFocused()
    expect(await page.evaluate(() => (window as unknown as { blurs: number }).blurs)).toBe(0)
    await expect(saved(page, 'formats')).toContainText('**Format** me here.')
    await expect(floatingButton(page, 'Bold')).toHaveAttribute('aria-pressed', 'true')
    await floatingButton(page, 'Code').click()
    await expect(saved(page, 'formats')).toContainText('**`Format`**')
  })

  test('Alt+F10 reaches it; arrows move along it; Enter formats and goes back to the text', async ({ page }) => {
    await selectFormat(page)
    await page.keyboard.press('Alt+F10')
    await expect(floatingButton(page, 'Bold')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(floatingButton(page, 'Italic')).toBeFocused()
    await page.keyboard.press('End')
    await expect(floatingButton(page, 'Link')).toBeFocused()
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(editor(page, 'formats')).toBeFocused()
    await expect(saved(page, 'formats')).toContainText('*Format* me here.')
    // Still selected, so it's still there.
    await expect(floating(page)).toBeVisible()
  })

  test('Alt+F10 reaches it the moment it appears', async ({ page }) => {
    await altF10AsItAppears(page, (await editor(page, 'formats').getAttribute('id'))!, 'rich-text-floating-toolbar')
    await editor(page, 'formats').locator('p').first().click()
    await pastFocus(page)
    await page.keyboard.press('Home')
    // One press: the bar takes the focus, and any more would move along it.
    await page.keyboard.press('Shift+ArrowRight')
    await caretRead(page)
    await expect(floatingButton(page, 'Bold')).toBeFocused()
  })

  test('Esc or Tab on it goes back to the text, the words still selected', async ({ page }) => {
    await selectFormat(page)
    await page.keyboard.press('Alt+F10')
    await page.keyboard.press('Tab')
    await expect(editor(page, 'formats')).toBeFocused()
    await expect(floating(page)).toBeVisible()
    await page.keyboard.press('Alt+F10')
    // The focused button's tooltip is open: the first Esc closes it (as on
    // the fixed toolbar), the next one leaves.
    await expect(page.locator('[data-slot=tooltip-content][data-open]')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-slot=tooltip-content][data-open]')).toHaveCount(0)
    await expect(floatingButton(page, 'Bold')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(editor(page, 'formats')).toBeFocused()
    await expect(floating(page)).toHaveCount(0)
    // The words are still selected: a shortcut formats them.
    await page.keyboard.press('ControlOrMeta+b')
    await expect(saved(page, 'formats')).toContainText('**Format** me here.')
  })

  test('Esc in the text hides it until the selection changes', async ({ page }) => {
    await selectFormat(page)
    await expect(floating(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(floating(page)).toHaveCount(0)
    await page.keyboard.press('Shift+ArrowRight')
    await expect(floating(page)).toBeVisible()
  })

  test('Alt+F10 with nothing selected reaches the fixed toolbar', async ({ page }) => {
    await editor(page, 'formats').locator('p').first().click()
    await focusSettled(page)
    await page.keyboard.press('Alt+F10')
    await expect(fixed(page).getByRole('button', { name: 'Bold', exact: true })).toBeFocused()
  })

  test('Link opens the link box for the words, and it steps aside while the box is open', async ({ page }) => {
    await pickWord(page, 1)
    await floatingButton(page, 'Link').click()
    const box = page.getByRole('dialog', { name: 'Add Link' })
    await expect(box).toBeVisible()
    await expect(floating(page)).toHaveCount(0)
    await box.getByRole('textbox', { name: 'Link Address' }).fill('example.com')
    await page.keyboard.press('Enter')
    await expect(saved(page, 'formats')).toContainText('[Second](https://example.com) line.')
  })

  test('not in a code block, and not read-only', async ({ page }) => {
    await editor(page, 'formats').locator('p').first().click()
    await focusSettled(page)
    await fixed(page).getByRole('button', { name: 'Code Block', exact: true }).click()
    await editor(page, 'formats').locator('pre').dblclick({ position: { x: 16, y: 16 } })
    // eslint-disable-next-line no-restricted-properties -- checks no bar opens in a code block: nothing to wait on
    await page.waitForTimeout(100)
    await expect(floating(page)).toHaveCount(0)
    await editor(page, 'readOnly').locator('p').dblclick({ position: { x: 8, y: 8 } })
    // eslint-disable-next-line no-restricted-properties -- checks no bar opens when read-only: nothing to wait on
    await page.waitForTimeout(100)
    await expect(floating(page)).toHaveCount(0)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`pressed, focused and with its tooltip open, zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(`${FEATURES}&theme=${theme}`)
      await pickWord(page, 1)
      await floatingButton(page, 'Bold').click()
      await page.keyboard.press('Alt+F10')
      await expect(floatingButton(page, 'Bold')).toBeFocused()
      await floatingButton(page, 'Italic').hover()
      await expect(page.locator('[data-slot=tooltip-content][data-open]')).toHaveText(/^Italic \((⌘I|Ctrl\+I)\)$/)
      const results = await new AxeBuilder({ page })
        .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
        .analyze()
      expect(results.violations).toEqual([])
    })
  }
})

// The slash menu, on the Features story's "formats" editor: a "/" typed
// at the start of a new line after "Third line.".
test.describe('slash menu', () => {
  const menu = (page: Page) => page.getByRole('listbox', { name: 'Blocks' })
  const option = (page: Page, name: string) => menu(page).getByRole('option', { name, exact: true })
  const BLOCKS = [
    'Heading 1', 'Heading 2', 'Heading 3', 'Toggle Heading 1', 'Toggle Heading 2', 'Toggle Heading 3',
    'Task List', 'Bulleted List', 'Numbered List',
    'Quote', 'Callout', 'Code Block', 'Divider', 'Table',
  ]

  // A new empty line at the end, the caret on it.
  async function newLine(page: Page) {
    await caretAtEnd(page, 'formats')
    await page.keyboard.press('Enter')
  }

  test.beforeEach(async ({ page }) => {
    await page.goto(FEATURES)
    await expect(editor(page, 'formats')).toBeVisible()
  })

  test('"/" at a line\'s start lists the blocks; the text keeps focus and names the highlighted one', async ({ page }) => {
    await newLine(page)
    await page.keyboard.type('/')
    await expect(menu(page)).toBeVisible()
    await expect(menu(page).getByRole('option')).toHaveCount(BLOCKS.length)
    for (const name of BLOCKS) await expect(option(page, name)).toBeVisible()
    const text = editor(page, 'formats')
    await expect(text).toBeFocused()
    await expect(text).toHaveAttribute('aria-autocomplete', 'list')
    await expect(text).toHaveAttribute('aria-controls', (await menu(page).getAttribute('id'))!)
    await expect(option(page, 'Heading 1')).toHaveAttribute('aria-selected', 'true')
    await expect(text).toHaveAttribute('aria-activedescendant', (await option(page, 'Heading 1').getAttribute('id'))!)
  })

  test('typing filters it; Enter turns the line into the block, the "/…" gone', async ({ page }) => {
    await newLine(page)
    await page.keyboard.type('/num')
    await expect(menu(page).getByRole('option')).toHaveCount(1)
    await expect(option(page, 'Numbered List')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Enter')
    await expect(menu(page)).toHaveCount(0)
    await page.keyboard.type('Step one')
    await expect(saved(page, 'formats')).toContainText('Third line.\n\n1. Step one')
    await expect(saved(page, 'formats')).not.toContainText('/num')
  })

  test('keywords match too: "/h2" is Heading 2, "/todo" a task list', async ({ page }) => {
    await newLine(page)
    await page.keyboard.type('/h2')
    await expect(menu(page).getByRole('option')).toHaveCount(1)
    await expect(option(page, 'Heading 2')).toBeVisible()
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Backspace')
    await page.keyboard.type('todo')
    await expect(menu(page).getByRole('option')).toHaveCount(1)
    await expect(option(page, 'Task List')).toBeVisible()
  })

  test('"/toggle" lists the toggle headings; a pick makes one, written with its marker', async ({ page }) => {
    await newLine(page)
    await page.keyboard.type('/toggle')
    await expect(menu(page).getByRole('option')).toHaveText(['Toggle Heading 1', 'Toggle Heading 2', 'Toggle Heading 3'])
    await option(page, 'Toggle Heading 2').click()
    await page.keyboard.type('Folds')
    await expect(saved(page, 'formats')).toContainText('Third line.\n\n## Folds {toggle="true"}')
  })

  test('the arrow keys move the highlight, round the ends; Tab picks too', async ({ page }) => {
    await newLine(page)
    await page.keyboard.type('/')
    await page.keyboard.press('ArrowUp')
    await expect(option(page, 'Table')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expect(option(page, 'Heading 2')).toHaveAttribute('aria-selected', 'true')
    await expect(editor(page, 'formats')).toHaveAttribute('aria-activedescendant', (await option(page, 'Heading 2').getAttribute('id'))!)
    await page.keyboard.press('Tab')
    await expect(editor(page, 'formats')).toBeFocused()
    await page.keyboard.type('Notes')
    await expect(saved(page, 'formats')).toContainText('Third line.\n\n## Notes')
  })

  test('a click picks, and never takes focus from the text', async ({ page }) => {
    await newLine(page)
    await page.keyboard.type('/')
    await option(page, 'Quote').click()
    await expect(editor(page, 'formats')).toBeFocused()
    await page.keyboard.type('Wise words')
    await expect(saved(page, 'formats')).toContainText('Third line.\n\n> Wise words')
  })

  test('Esc closes it and keeps what was typed; it stays closed', async ({ page }) => {
    await newLine(page)
    await page.keyboard.type('/qu')
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    await expect(editor(page, 'formats')).toBeFocused()
    await expect(editor(page, 'formats')).not.toHaveAttribute('aria-activedescendant', /.*/)
    await page.keyboard.type('o')
    await expect(menu(page)).toHaveCount(0)
    await page.keyboard.press('Enter')
    await expect(saved(page, 'formats')).toContainText('Third line.\n\n/quo')
  })

  test('no match hides it, and Enter is a new line again', async ({ page }) => {
    await newLine(page)
    await page.keyboard.type('/usr')
    await expect(menu(page)).toHaveCount(0)
    await page.keyboard.press('Enter')
    await page.keyboard.type('next')
    await expect(saved(page, 'formats')).toContainText('/usr\n\nnext')
  })

  test('only at a line\'s start, and only when typed', async ({ page }) => {
    // Mid-line.
    await caretAtEnd(page, 'formats')
    await page.keyboard.type(' /')
    await expect(menu(page)).toHaveCount(0)
    // In a code block.
    await page.keyboard.press('Enter')
    await page.keyboard.press('Control+Shift+Digit8')
    await page.keyboard.type('/')
    await expect(menu(page)).toHaveCount(0)
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Control+Shift+Digit0')
    // A "/" already at a line's start: the caret coming to it doesn't open it.
    await page.keyboard.type('/q')
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowRight')
    await expect(menu(page)).toHaveCount(0)
  })

  test('Ctrl/Cmd+Z after a pick brings the "/…" back', async ({ page }) => {
    await newLine(page)
    await page.keyboard.type('/quo')
    await newUndoStep(page)
    await page.keyboard.press('Enter')
    await expect(saved(page, 'formats')).toContainText('Third line.\n\n>')
    await page.keyboard.press('ControlOrMeta+z')
    await expect(saved(page, 'formats')).toContainText('Third line.\n\n/quo')
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`open, highlighted and hovered, zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(`${FEATURES}&theme=${theme}`)
      await newLine(page)
      await page.keyboard.type('/')
      await page.keyboard.press('ArrowDown')
      await option(page, 'Task List').hover()
      await expect(option(page, 'Task List')).toHaveAttribute('aria-selected', 'true')
      const results = await new AxeBuilder({ page })
        .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
        .analyze()
      expect(results.violations).toEqual([])
    })
  }
})

// How written text looks, in the editor and in <Markdown>: `#` and
// `##` on tinted bands, `#`'s stronger with a 2px rule along its foot,
// `###` a small uppercase label, the rest of the text lined up with the
// words in the band, links in their own colour.
test.describe('how written text looks', () => {
  for (const [where, url] of [
    ['the editor', 'http://localhost:6180/story.html?id=app-richtexteditor--default'],
    ['<Markdown>', 'http://localhost:6180/story.html?id=app-markdown--default'],
  ] as const) {
    test(`${where}: # and ## on bands, ### a label, the text lined up with the band's words; links coloured`, async ({
      page,
    }) => {
      await page.goto(url)
      const scope = page.locator(where === 'the editor' ? '.ProseMirror' : '[data-slot=markdown]')
      await expect(scope.locator('h3').first()).toBeVisible()
      const look = (selector: string) =>
        scope
          .locator(selector)
          .first()
          .evaluate((element) => {
            const style = getComputedStyle(element)
            return {
              size: parseFloat(style.fontSize),
              band: style.backgroundColor,
              foot: parseFloat(style.borderBottomWidth),
              left: element.getBoundingClientRect().left,
              paddingLeft: parseFloat(style.paddingLeft),
              transform: style.textTransform,
            }
          })
      const [h1, h2, h3, body] = [await look('h3'), await look('h4'), await look('h5'), await look('p')]
      const transparent = 'rgba(0, 0, 0, 0)'
      expect(h1.size).toBeGreaterThan(h2.size)
      expect(h2.size).toBeGreaterThan(body.size)
      expect(h3.size).toBeLessThan(body.size)
      expect(h3.transform).toBe('uppercase')
      expect(h1.band).not.toBe(transparent)
      expect(h2.band).not.toBe(transparent)
      expect(h1.band).not.toBe(h2.band)
      expect(h3.band).toBe(transparent)
      expect([h1.foot, h2.foot]).toEqual([2, 0])
      // The text starts where the words inside the band do.
      expect(Math.abs(body.left - (h1.left + h1.paddingLeft))).toBeLessThan(1)
      expect(Math.abs(h3.left - body.left)).toBeLessThan(1)
      const color = (selector: string) => scope.locator(selector).first().evaluate((element) => getComputedStyle(element).color)
      expect(await color('a')).not.toBe(await color('p'))
      // The divider is a 2px line, not a hairline.
      expect(await scope.locator('hr').evaluate((element) => element.getBoundingClientRect().height)).toBe(2)
    })
  }
})

// Notion's keys, on the Features story's "formats" editor.
test.describe('Notion shortcuts', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FEATURES)
    await expect(editor(page, 'formats')).toBeVisible()
  })

  test('Ctrl+Shift and a digit turns the line into a block; 0 makes it text again', async ({ page }) => {
    await editor(page, 'formats').locator('p').first().click()
    await focusSettled(page)
    const text = () => saved(page, 'formats')
    const steps: [string, string][] = [
      ['1', '# Format me here.'],
      ['0', 'Format me here.'],
      ['2', '## Format me here.'],
      ['0', 'Format me here.'],
      ['3', '### Format me here.'],
      ['0', 'Format me here.'],
      ['7', '- [ ] Format me here.'],
      ['7', 'Format me here.'],
      ['4', '- [ ] Format me here.'],
      ['5', '- Format me here.'],
      ['6', '1. Format me here.'],
      ['0', 'Format me here.'],
      ['8', '```\nFormat me here.\n```'],
      ['0', 'Format me here.'],
    ]
    for (const [digit, starts] of steps) {
      await page.keyboard.press(`Control+Shift+Digit${digit}`)
      await expect.poll(async () => (await text().textContent())!.startsWith(`${starts}\n`), { message: `after ${digit}` }).toBe(true)
    }
    await expect(editor(page, 'formats')).toBeFocused()
  })

  test('Ctrl/Cmd+Shift+S strikes the selected words through', async ({ page }) => {
    await editor(page, 'formats').locator('p').first().click()
    await pastFocus(page)
    await page.keyboard.press('Home')
    for (let i = 0; i < 'Format'.length; i++) await page.keyboard.press('Shift+ArrowRight')
    // ProseMirror reads a keyboard selection a moment after it changes.
    await caretRead(page)
    await page.keyboard.press('ControlOrMeta+Shift+S')
    await expect(saved(page, 'formats')).toContainText('~~Format~~ me here.')
  })
})

// Callouts (`> [!NOTE]`), on the Features story's "callout" editor and,
// for making one, its "formats" editor.
test.describe('callouts', () => {
  const kindButton = (page: Page, kind: string) =>
    page.locator('[data-fixture="callout"]').getByRole('button', { name: `${kind} callout: change its kind` })

  test.beforeEach(async ({ page }) => {
    await page.goto(FEATURES)
    await expect(editor(page, 'callout').locator('[data-callout=note]')).toBeVisible()
  })

  test('drawn as its kind; typing in one writes it back as a callout', async ({ page }) => {
    await editor(page, 'callout').getByText('Measure twice.').click()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.type(' Then cut.')
    await expect(saved(page, 'callout')).toContainText('> [!NOTE]\n> Measure twice. Then cut.\n\nAfter the callout.')
  })

  test('typed: `> [!tip]`, then Enter, makes a callout of that kind, its marker as typed', async ({ page }) => {
    await caretAtEnd(page, 'formats')
    await page.keyboard.press('Enter')
    await page.keyboard.type('> [!tip]')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Heads up')
    await expect(editor(page, 'formats').locator('[data-callout=tip]')).toContainText('Heads up')
    await expect.poll(() => saved(page, 'formats').textContent()).toBe('Format me here.\n\nSecond line.\n\nThird line.\n\n> [!tip]\n> Heads up\n')
  })

  test('typed with words after it on its line, the marker stays a quote\'s words', async ({ page }) => {
    await caretAtEnd(page, 'formats')
    await page.keyboard.press('Enter')
    await page.keyboard.type('> [!NOTE] and more')
    await page.keyboard.press('Enter')
    await expect(editor(page, 'formats').locator('blockquote')).toHaveCount(1)
    await expect(editor(page, 'formats').locator('[data-callout]')).toHaveCount(0)
  })

  test('pasted as Markdown text, a callout comes in as one, with no break after its marker', async ({ page }) => {
    await caretAtEnd(page, 'formats')
    await page.keyboard.press('Enter')
    await paste(page, 'formats', { 'text/plain': '> [!NOTE]\n> Pasted words.\n' })
    await expect(editor(page, 'formats').locator('[data-callout=note]')).toContainText('Pasted words.')
    await expect.poll(() => saved(page, 'formats').textContent()).toBe('Format me here.\n\nSecond line.\n\nThird line.\n\n> [!NOTE]\n> Pasted words.\n')
  })

  test('"/callout" makes one; "/" at a line\'s start in one changes its kind', async ({ page }) => {
    await caretAtEnd(page, 'formats')
    await page.keyboard.press('Enter')
    await page.keyboard.type('/callout')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Heads up')
    await expect(saved(page, 'formats')).toContainText('Third line.\n\n> [!NOTE]\n> Heads up')
    await page.keyboard.press('Enter')
    await page.keyboard.type('/warn')
    await expect(page.getByRole('option', { name: 'Warning callout', exact: true })).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(saved(page, 'formats')).toContainText('Third line.\n\n> [!WARNING]\n> Heads up')
  })

  test('its icon is a menu of kinds, and Remove callout keeps the text', async ({ page }) => {
    await kindButton(page, 'Note').click()
    await page.getByRole('menuitemradio', { name: 'Tip' }).click()
    await expect(saved(page, 'callout')).toContainText('> [!TIP]\n> Measure twice.')
    await expect(editor(page, 'callout')).toBeFocused()
    await kindButton(page, 'Tip').click()
    await page.getByRole('menuitem', { name: 'Remove Callout' }).click()
    await expect(saved(page, 'callout')).toContainText('Measure twice.\n\nAfter the callout.')
    await expect(saved(page, 'callout')).not.toContainText('[!')
  })

  test("the toolbar's Callout puts the line in one, and takes it out again", async ({ page, isMobile }) => {
    test.skip(isMobile, "a laptop's toolbar: a phone has the bar pinned to its keyboard (rich-text-phone.spec.ts)")
    await editor(page, 'formats').locator('p').first().click()
    await focusSettled(page)
    const button = page.locator('[data-fixture="formats"]').getByRole('button', { name: 'Callout', exact: true })
    await button.click()
    await expect(saved(page, 'formats')).toContainText('> [!NOTE]\n> Format me here.')
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await button.click()
    await expect(saved(page, 'formats')).not.toContainText('[!NOTE]')
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`its menu open, zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(`${FEATURES}&theme=${theme}`)
      await kindButton(page, 'Note').click()
      await expect(page.getByRole('menu')).toBeVisible()
      const results = await new AxeBuilder({ page })
        .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
        .analyze()
      expect(results.violations).toEqual([])
    })
  }
})

// Tables, on the Features story's "table" editor (Part/Count, Top 1,
// Leg 4) and, for making one, its "formats" editor.
test.describe('tables', () => {
  const table = (page: Page) => editor(page, 'table').locator('table')
  const rows = (page: Page) => table(page).locator('tr')
  const cell = (page: Page, row: number, column: number) => rows(page).nth(row).locator('th, td').nth(column)
  const tableButton = (page: Page) =>
    page.locator('[data-fixture="table"]').getByRole('toolbar', { name: 'Formatting' }).getByRole('button', { name: 'Table', exact: true })
  // The caret's cell menu (Shift+F10), and an item in it.
  const pick = async (page: Page, name: string) => {
    await page.keyboard.press('Shift+F10')
    await page.getByRole('menu').getByRole(/^(Left|Center|Right)$/.test(name) ? 'menuitemradio' : 'menuitem', { name, exact: true }).click()
    await expect(page.getByRole('menu')).toHaveCount(0)
  }

  async function caretIn(page: Page, row: number, column: number) {
    await cell(page, row, column).click()
    await focusSettled(page)
    await page.keyboard.press('End')
  }

  test.beforeEach(async ({ page }) => {
    await page.goto(FEATURES)
    await expect(table(page)).toBeVisible()
  })

  test('"/table" puts one in, the caret in its first cell; Tab moves along, and adds a row from the last cell', async ({ page }) => {
    await caretAtEnd(page, 'formats')
    await page.keyboard.press('Enter')
    await page.keyboard.type('/table')
    await page.keyboard.press('Enter')
    const made = editor(page, 'formats').locator('table')
    await expect(made.locator('tr')).toHaveCount(3)
    for (const [index, word] of ['A', 'B', 'C', 'a1', 'b1', 'c1', 'a2', 'b2', 'c2'].entries()) {
      if (index > 0) await page.keyboard.press('Tab')
      await page.keyboard.type(word)
    }
    await page.keyboard.press('Tab')
    await expect(made.locator('tr')).toHaveCount(4)
    await page.keyboard.type('a3')
    await expect(saved(page, 'formats')).toContainText(/\| A +\| B +\| C +\|\n\| -+ \| -+ \| -+ \|\n\| a1 +\| b1 +\| c1 +\|/)
    await expect(saved(page, 'formats')).toContainText(/\| a3 +\| +\| +\|/)
  })

  test('Enter goes down the column, and out of the table from its last row; Shift+Enter adds nothing', async ({ page }) => {
    await caretIn(page, 1, 0)
    await page.keyboard.press('Shift+Enter')
    await page.keyboard.press('Enter')
    await page.keyboard.type('X')
    await expect(saved(page, 'table')).toContainText(/\| XLeg +\| 4/)
    await page.keyboard.press('Enter')
    await page.keyboard.type('Y')
    await expect(saved(page, 'table')).toContainText('YAfter the table.')
    await expect(saved(page, 'table')).toContainText(/\| Top +\| 1/)
  })

  test("a cell's menu adds rows and columns, aligns a column, and deletes", async ({ page }) => {
    await caretIn(page, 1, 0)
    await pick(page, 'Insert Row Below')
    await expect(rows(page)).toHaveCount(4)
    await expect(editor(page, 'table')).toBeFocused()
    await pick(page, 'Insert Column Right')
    await expect(rows(page).first().locator('th')).toHaveCount(3)
    await pick(page, 'Center')
    await expect(saved(page, 'table')).toContainText(/\n\| :-+: \| -+ \| -+ \|\n/)
    await pick(page, 'Delete Column')
    await expect(rows(page).first().locator('th')).toHaveCount(2)
    await pick(page, 'Delete Row')
    await expect(rows(page)).toHaveCount(3)
    await pick(page, 'Delete Table')
    await expect(table(page)).toHaveCount(0)
    await expect(saved(page, 'table')).not.toContainText('|')
  })

  test("in the header row, the row can't be deleted, moved or have one put above it; the toolbar's Table only puts one in outside a table", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a laptop's toolbar: a phone has the bar pinned to its keyboard (rich-text-phone.spec.ts)")
    await caretIn(page, 0, 0)
    await expect(tableButton(page)).toBeDisabled()
    await page.keyboard.press('Shift+F10')
    const menu = page.getByRole('menu')
    await expect(menu.getByRole('menuitem', { name: 'Delete Row' })).toHaveAttribute('aria-disabled', 'true')
    await expect(menu.getByRole('menuitem', { name: 'Insert Row Above' })).toHaveAttribute('aria-disabled', 'true')
    await expect(menu.getByRole('menuitem', { name: 'Move Row Down' })).toHaveAttribute('aria-disabled', 'true')
    await expect(menu.getByRole('menuitem', { name: 'Insert Row Below' })).not.toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(editor(page, 'table')).toBeFocused()
    await editor(page, 'table').getByText('After the table.').click()
    await focusSettled(page)
    await expect(tableButton(page)).toBeEnabled()
    await tableButton(page).click()
    await expect(editor(page, 'table').locator('table')).toHaveCount(2)
  })

  test('the bars add a row at the end and a column at the right', async ({ page }) => {
    const fixture = page.locator('[data-fixture="table"]')
    await table(page).hover()
    await fixture.getByRole('button', { name: 'Add a Row' }).click()
    await expect(rows(page)).toHaveCount(4)
    await page.keyboard.type('Foot')
    await expect(saved(page, 'table')).toContainText(/\| Foot +\| +\|/)
    await fixture.getByRole('button', { name: 'Add a Column' }).click()
    await expect(rows(page).first().locator('th')).toHaveCount(3)
    await page.keyboard.type('Note')
    await expect(saved(page, 'table')).toContainText(/\| Part +\| Count +\| Note +\|/)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`the caret in a table and its cell menu open, zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(`${FEATURES}&theme=${theme}`)
      await caretIn(page, 1, 0)
      await page.keyboard.press('Shift+F10')
      await expect(page.getByRole('menu')).toBeVisible()
      const results = await new AxeBuilder({ page })
        .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
        .analyze()
      expect(results.violations).toEqual([])
    })
  }
})

test('"/divider" puts in a divider and a line under it', async ({ page }) => {
  await page.goto(FEATURES)
  await caretAtEnd(page, 'formats')
  await page.keyboard.press('Enter')
  await page.keyboard.type('/divider')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Below')
  await expect(saved(page, 'formats')).toContainText('Third line.\n\n---\n\nBelow')
})

// Images uploaded into the text, on the ImageUploads story: each editor
// has a fake upload (1.2s to store, one that always fails, one that takes
// up to 1 MB, one on the floating toolbar), and one has none.
const IMAGE_UPLOADS = 'http://localhost:6180/story.html?id=app-richtexteditor--image-uploads'

// A PNG's bytes (a 1×1 pixel), padded to `size` bytes, as an array the
// page can make a File from.
function pngBytes(size = 68) {
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  )
  return [...Buffer.concat([pixel, Buffer.alloc(Math.max(0, size - pixel.length))])]
}

type FileSpec = { name: string; type: string; bytes: number[] }
const photo = (name = 'photo.png', size?: number): FileSpec => ({ name, type: 'image/png', bytes: pngBytes(size) })

// A paste of files (and any text/html with them), as a screenshot or a
// copied image arrives.
// The paste goes in at the editor's own selection: as in caretAtEnd, the
// paste first has the editor read the browser's caret, in the same task,
// so a caret a key just moved isn't left behind ("h![](…)ere").
async function pasteFiles(page: Page, name: string, files: FileSpec[], data: Record<string, string> = {}) {
  await editor(page, name).evaluate(
    (element, { files, data }) => {
      element.ownerDocument.dispatchEvent(new Event('selectionchange'))
      const transfer = new DataTransfer()
      for (const file of files) transfer.items.add(new File([new Uint8Array(file.bytes)], file.name, { type: file.type }))
      for (const [type, value] of Object.entries(data)) transfer.setData(type, value)
      element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }))
    },
    { files, data },
  )
}

// A drop of files from outside onto the start of the text's first block.
async function dropFiles(page: Page, name: string, files: FileSpec[]) {
  await editor(page, name).evaluate((element, files) => {
    const transfer = new DataTransfer()
    for (const file of files) transfer.items.add(new File([new Uint8Array(file.bytes)], file.name, { type: file.type }))
    const block = element.firstElementChild!.getBoundingClientRect()
    const at = { clientX: block.left + 1, clientY: block.top + block.height / 2 }
    element.dispatchEvent(new DragEvent('dragover', { dataTransfer: transfer, bubbles: true, cancelable: true, ...at }))
    element.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true, ...at }))
  }, files)
}

test.describe('image upload', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(IMAGE_UPLOADS)
    await expect(editor(page, 'uploads')).toBeVisible()
  })

  test('a pasted image shows a placeholder, nothing saved for it, then goes in as ![](url)', async ({ page }) => {
    // The live region is there, named and empty, before anything uploads,
    // so the first upload is heard.
    await expect(page.locator('[data-fixture="uploads"]').getByRole('status', { name: 'Uploads' })).toBeEmpty()
    await caretAtEnd(page, 'uploads')
    await pasteFiles(page, 'uploads', [photo('screenshot.png')])
    const placeholder = editor(page, 'uploads').locator('[data-slot=rich-text-image-upload]')
    await expect(placeholder).toHaveText('Uploading screenshot.png…')
    await expect(page.locator('[data-fixture="uploads"]').getByRole('status', { name: 'Uploads' })).toHaveText('Uploading an image…')
    // The placeholder isn't in the document: the Markdown is as it was.
    await afterPause(page)
    expect(await saved(page, 'uploads').textContent()).toBe('Paste or drop a photo here.\n')

    await expect(placeholder).toHaveCount(0)
    await expect(editor(page, 'uploads').locator('img[src^="blob:"]')).toHaveCount(1)
    await expect(saved(page, 'uploads')).toHaveText(/^Paste or drop a photo here\.!\[\]\(blob:[^)]+\)\n$/)
  })

  test('words typed once a pasted image is in go on a line of their own under it', async ({ page }) => {
    await caretAtEnd(page, 'uploads')
    // A tap's caret can settle after the first key: the end again, past it.
    await pastFocus(page)
    await page.keyboard.press('ControlOrMeta+End')
    await page.keyboard.press('Enter')
    await pasteFiles(page, 'uploads', [photo('screenshot.png')])
    await expect(editor(page, 'uploads').locator('img[src^="blob:"]')).toHaveCount(1)
    await page.keyboard.type('after the picture')
    await expect(saved(page, 'uploads')).toHaveText(/^Paste or drop a photo here\.\n\n!\[\]\(blob:[^)]+\)\n\nafter the picture\n$/)
    await expect(editor(page, 'uploads').locator('p').filter({ hasText: 'after the picture' }).locator('img')).toHaveCount(0)
  })

  test('a dropped image goes in where it was dropped', async ({ page }) => {
    await dropFiles(page, 'uploads', [photo('dropped.png')])
    await expect(editor(page, 'uploads').locator('[data-slot=rich-text-image-upload]')).toHaveText('Uploading dropped.png…')
    await expect(saved(page, 'uploads')).toHaveText(/^!\[\]\(blob:[^)]+\)Paste or drop a photo here\.\n$/)
  })

  test("the toolbar's Image button picks files, which upload in order", async ({ page, isMobile }) => {
    test.skip(isMobile, "a laptop's toolbar: a phone has the bar pinned to its keyboard (rich-text-phone.spec.ts)")
    await caretAtEnd(page, 'uploads')
    const button = page.locator('[data-fixture="uploads"]').getByRole('button', { name: 'Image', exact: true })
    const chooser = page.waitForEvent('filechooser')
    await button.click()
    const picker = await chooser
    expect(picker.isMultiple()).toBe(true)
    await picker.setFiles([
      { name: 'one.png', mimeType: 'image/png', buffer: Buffer.from(pngBytes()) },
      { name: 'two.png', mimeType: 'image/png', buffer: Buffer.from(pngBytes()) },
    ])
    await expect(editor(page, 'uploads').locator('[data-slot=rich-text-image-upload]')).toHaveText(['Uploading one.png…', 'Uploading two.png…'])
    await expect(page.locator('[data-fixture="uploads"]').getByRole('status', { name: 'Uploads' })).toHaveText('Uploading 2 images…')
    await expect(editor(page, 'uploads')).toBeFocused()
    await expect(editor(page, 'uploads').locator('img[src^="blob:"]')).toHaveCount(2)
    await expect(saved(page, 'uploads')).toHaveText(/!\[\]\(blob:[\s\S]*!\[\]\(blob:/)
    expect((await saved(page, 'uploads').textContent())!.match(/!\[\]\(blob:/g)).toHaveLength(2)
  })

  test('typing goes on while it uploads, and the image lands after the words typed before it', async ({ page }) => {
    await caretAtEnd(page, 'uploads')
    await pasteFiles(page, 'uploads', [photo()])
    await page.keyboard.type(' typed')
    await expect(saved(page, 'uploads')).toHaveText(/^Paste or drop a photo here\.!\[\]\(blob:[^)]+\) typed\n$/)
  })

  test('a failed upload takes the placeholder away and says why in a toast', async ({ page }) => {
    await caretAtEnd(page, 'failing')
    await pasteFiles(page, 'failing', [photo()])
    await expect(editor(page, 'failing').locator('[data-slot=rich-text-image-upload]')).toHaveCount(1)
    await expect(page.getByText('Storage is full. Free some space and try again.')).toBeVisible()
    await expect(editor(page, 'failing').locator('[data-slot=rich-text-image-upload], img[src]')).toHaveCount(0)
    await afterPause(page)
    expect(await saved(page, 'failing').textContent()).toBe('Every upload fails here.\n')
  })

  test('an image over the size limit, or a file that is not one, is refused before it is sent', async ({ page }) => {
    await caretAtEnd(page, 'sizeLimit')
    await pasteFiles(page, 'sizeLimit', [photo('huge.png', 2 * 1024 * 1024)])
    await expect(page.getByText('That image is 2 MB. The limit is 1 MB.')).toBeVisible()
    await dropFiles(page, 'sizeLimit', [{ name: 'notes.pdf', type: 'application/pdf', bytes: [37, 80, 68, 70] }])
    await expect(page.getByText('That file is a PDF. Choose a JPEG, PNG or WebP image.')).toBeVisible()
    await expect(editor(page, 'sizeLimit').locator('[data-slot=rich-text-image-upload], img[src]')).toHaveCount(0)
    await afterPause(page)
    expect(await saved(page, 'sizeLimit').textContent()).toBe('Images up to 1 MB.\n')
  })

  test("an office app's copy, words with a picture of them, pastes the words", async ({ page }) => {
    await caretAtEnd(page, 'uploads')
    await pasteFiles(page, 'uploads', [photo('image.png')], { 'text/html': '<p>Quarterly <b>numbers</b></p>', 'text/plain': 'Quarterly numbers' })
    await expect(saved(page, 'uploads')).toContainText('Quarterly **numbers**')
    await expect(editor(page, 'uploads').locator('[data-slot=rich-text-image-upload], img[src]')).toHaveCount(0)
  })

  test('with only the floating toolbar, paste still uploads, and no bar shows until the field has focus', async ({ page }) => {
    const field = page.locator('[data-fixture="floating"]')
    await expect(field.getByRole('toolbar')).toHaveCount(0)
    await caretAtEnd(page, 'floating')
    await pasteFiles(page, 'floating', [photo()])
    await expect(editor(page, 'floating').locator('img[src^="blob:"]')).toHaveCount(1)
  })

  // `toolbar="floating"` (forms' notes, 17.2): the Image button is on the
  // "Editor Tools" strip while the field has focus, the fixed toolbar's
  // button exactly: its file picker, types, upload and `![](url)`.
  test.describe('the floating toolbar\'s Image button', () => {
    test.skip(({ isMobile }) => isMobile, 'a laptop: a phone has it in the row pinned to its keyboard (rich-text-phone.spec.ts)')
    const tools = (page: Page) => page.locator('[data-fixture="floating"]').getByRole('toolbar', { name: 'Editor Tools' })

    test('picks images as the fixed toolbar does, they go in as ![](url), and focus stays in the text', async ({ page }) => {
      await caretAtEnd(page, 'floating')
      const button = tools(page).getByRole('button', { name: 'Image', exact: true })
      await expect(button).toBeVisible()
      // The same picker as the fixed toolbar's: the same types, several at once.
      const fixedAccept = await page.locator('[data-fixture="uploads"] input[type=file]').getAttribute('accept')
      expect(await page.locator('[data-fixture="floating"] input[type=file]').getAttribute('accept')).toBe(fixedAccept)
      const chooser = page.waitForEvent('filechooser')
      await button.click()
      const picker = await chooser
      expect(picker.isMultiple()).toBe(true)
      await picker.setFiles([{ name: 'note.png', mimeType: 'image/png', buffer: Buffer.from(pngBytes()) }])
      await expect(editor(page, 'floating').locator('[data-slot=rich-text-image-upload]')).toHaveText('Uploading note.png…')
      await expect(editor(page, 'floating')).toBeFocused()
      await expect(editor(page, 'floating').locator('img[src^="blob:"]')).toHaveCount(1)
      await afterPause(page)
      // No alt text, as the fixed toolbar's inserts it.
      await expect(saved(page, 'floating')).toHaveText(/^No bar above: paste, drop or the Image button upload\.!\[\]\(blob:[^)]+\)\n$/)
      await expect(editor(page, 'floating')).toBeFocused()
    })

    // Reached, not pressed: Chromium opens a file chooser for a keyboard
    // press only some of the time under Playwright (docs/DEFERRED.md, the
    // ImageField keyboard flake); the click it makes is the mouse's.
    test('the keyboard reaches it (Alt+F10), and Esc goes back to the text', async ({ page }) => {
      await caretAtEnd(page, 'floating')
      await page.keyboard.press('Alt+F10')
      await expect(tools(page).getByRole('button', { name: 'Image', exact: true })).toBeFocused()
      // Reached by the keyboard, so its tooltip is open: the first Esc
      // closes it (as on the toolbars), the next one goes back to the text.
      // Before prosemirror-view 1.43 the button wasn't :focus-visible after
      // a click in the text, no tooltip opened, and one Esc did both.
      await expect(page.locator('[data-slot=tooltip-content][data-open]')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.locator('[data-slot=tooltip-content][data-open]')).toHaveCount(0)
      await expect(tools(page).getByRole('button', { name: 'Image', exact: true })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(editor(page, 'floating')).toBeFocused()
    })

    test('a file it refuses says why in a toast and changes nothing', async ({ page }) => {
      await caretAtEnd(page, 'floating')
      const chooser = page.waitForEvent('filechooser')
      await tools(page).getByRole('button', { name: 'Image', exact: true }).click()
      const picker = await chooser
      await picker.setFiles([{ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from([37, 80, 68, 70]) }])
      await expect(page.getByText('That file is a PDF. Choose a JPEG, PNG or WebP image.')).toBeVisible()
      await expect(editor(page, 'floating')).toBeFocused()
      // eslint-disable-next-line no-restricted-properties -- checks no image goes in: nothing to wait on
      await page.waitForTimeout(PAST_FOCUS_MS)
      await expect(editor(page, 'floating').locator('[data-slot=rich-text-image-upload], img[src]')).toHaveCount(0)
      await afterPause(page)
      expect(await saved(page, 'floating').textContent()).toBe('No bar above: paste, drop or the Image button upload.\n')
    })
  })

  test("without `upload`: no button, and a pasted or dropped image changes nothing and says it can't go in", async ({ page }) => {
    const field = page.locator('[data-fixture="noUpload"]')
    await expect(field.getByRole('button', { name: 'Image', exact: true })).toHaveCount(0)
    await expect(field.locator('input[type=file]')).toHaveCount(0)
    await caretAtEnd(page, 'noUpload')
    await pasteFiles(page, 'noUpload', [photo()])
    await expect(page.getByText("Images can't be added here.")).toHaveCount(1)
    await dropFiles(page, 'noUpload', [photo()])
    await expect(page.getByText("Images can't be added here.")).toHaveCount(2)
    // eslint-disable-next-line no-restricted-properties -- checks no image goes in: nothing to wait on
    await page.waitForTimeout(PAST_FOCUS_MS)
    await expect(editor(page, 'noUpload').locator('[data-slot=rich-text-image-upload], img[src]')).toHaveCount(0)
    await afterPause(page)
    expect(await saved(page, 'noUpload').textContent()).toBe('No upload: files are ignored.\n')
  })

  // An image a web page copies as `data:` in its HTML: never saved as
  // that, but uploaded where the field takes images.
  const DATA_PNG = `data:image/png;base64,${Buffer.from(pngBytes()).toString('base64')}`
  const pastedPicture = { 'text/html': `<p>A picture: <img src="${DATA_PNG}" alt=""></p>`, 'text/plain': 'A picture:' }

  test('a `data:` image in pasted HTML is uploaded, never saved as data', async ({ page }) => {
    await caretAtEnd(page, 'uploads')
    await page.keyboard.press('Enter')
    await pasteFiles(page, 'uploads', [], pastedPicture)
    await expect(editor(page, 'uploads').locator('img[src^="blob:"]')).toHaveCount(1)
    // The save follows a pause after the edit: wait for the image in it.
    await expect(saved(page, 'uploads')).toHaveText(/A picture:[\s\S]*!\[\]\(blob:/)
    expect(await saved(page, 'uploads').textContent()).not.toContain('data:')
  })

  test('without `upload`, a `data:` image in pasted HTML is left out and said so; its words paste', async ({ page }) => {
    await caretAtEnd(page, 'noUpload')
    await page.keyboard.press('Enter')
    await pasteFiles(page, 'noUpload', [], pastedPicture)
    await expect(page.getByText("Images can't be added here.")).toBeVisible()
    await expect(saved(page, 'noUpload')).toContainText('A picture:')
    expect(await saved(page, 'noUpload').textContent()).not.toContain('data:')
    // Negative control: an image at a web address is kept as written.
    await pasteFiles(page, 'noUpload', [], { 'text/html': '<p><img src="https://example.com/a.png" alt="web"></p>' })
    await expect(saved(page, 'noUpload')).toContainText('![web](https://example.com/a.png')
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`the button and the placeholder are accessible (${theme})`, async ({ page }) => {
      await page.goto(`${IMAGE_UPLOADS}&theme=${theme}`)
      if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      await caretAtEnd(page, 'uploads')
      await pasteFiles(page, 'uploads', [photo()])
      await expect(editor(page, 'uploads').locator('[data-slot=rich-text-image-upload]')).toBeVisible()
      const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect(results.violations).toEqual([])
    })
  }
})

// A selected image's description (rich-text-image-box.tsx), on the
// ImageUploads story's "described" editor: two saved photos, the first
// described ("A desk by a window"), the second not.
test.describe('image descriptions', () => {
  const DESCRIBED = 'A desk by a window'
  const photos = (page: Page) => editor(page, 'described').locator('img[src]')
  const button = (page: Page) => page.locator('[data-fixture="described"] [data-slot=rich-text-image-button]').getByRole('button', { name: /Description$/ })

  test.beforeEach(async ({ page }) => {
    await page.goto(IMAGE_UPLOADS)
    await expect(photos(page)).toHaveCount(2)
  })

  test('an image is read by its description; an undescribed one is decorative', async ({ page }) => {
    await expect(editor(page, 'described').getByRole('img', { name: DESCRIBED })).toBeVisible()
    await expect(photos(page).nth(1)).toHaveAttribute('alt', '')
    await expect(button(page)).toHaveCount(0)
  })

  test('a click selects the image and shows its button; the box saves the description as ![description](url)', async ({ page }) => {
    await photos(page).nth(1).click()
    await expect(button(page)).toHaveText('Add Description')
    await button(page).click()
    const box = page.getByRole('dialog', { name: 'Add Description' })
    const field = box.getByRole('textbox', { name: 'Image Description' })
    await expect(field).toBeFocused()
    await expect(field).toHaveValue('')
    await expect(field).toHaveAccessibleDescription('Read aloud in place of the picture. Leave it empty if the picture only decorates.')
    await field.fill('The same desk, from the door')
    await page.keyboard.press('Enter')
    await expect(box).toHaveCount(0)
    await expect(editor(page, 'described')).toBeFocused()
    await expect(photos(page).nth(1)).toHaveAttribute('alt', 'The same desk, from the door')
    // The image stays selected, and its button now edits.
    await expect(button(page)).toHaveText('Edit Description')
    await expect(saved(page, 'described')).toHaveText(
      `Two photos:\n\n![${DESCRIBED}](/sample-photo.svg)\n\n![The same desk, from the door](/sample-photo.svg)\n\nAfter the photos.\n`,
    )
  })

  test('from the keyboard: the arrows select the image, Enter opens its box with the description kept, Esc closes it unchanged', async ({ page }) => {
    await afterPause(page)
    const before = await saved(page, 'described').textContent()
    // The caret at the start of the first photo's line, then onto the photo.
    await editor(page, 'described').locator('p').first().click()
    await pastFocus(page)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowRight')
    await expect(button(page)).toHaveText('Edit Description')
    await page.keyboard.press('Enter')
    const box = page.getByRole('dialog', { name: 'Edit Description' })
    await expect(box.getByRole('textbox', { name: 'Image Description' })).toHaveValue(DESCRIBED)
    await expect(box.getByRole('textbox', { name: 'Image Description' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(box).toHaveCount(0)
    await expect(editor(page, 'described')).toBeFocused()
    // Enter opened the box: it didn't replace the image with a new line.
    await expect(photos(page)).toHaveCount(2)
    await afterPause(page)
    expect(await saved(page, 'described').textContent()).toBe(before)
  })

  test('Alt+F10 on a selected image reaches its button; Esc goes back to the text', async ({ page }) => {
    await photos(page).first().click()
    // The key once the button shows, as a person presses it. On a phone a
    // tap selects the image at its click and the button is drawn just after:
    // a key 10ms after the tap found no button yet, and with no toolbar to
    // fall back to, focus stayed in the text.
    await expect(button(page)).toBeVisible()
    await page.keyboard.press('Alt+F10')
    await expect(button(page)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(editor(page, 'described')).toBeFocused()
    await expect(button(page)).toBeVisible()
    await page.keyboard.press('Alt+F10')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Edit Description' })).toBeVisible()
  })

  test('an emptied description saves as ![](url), and one undo takes the change back', async ({ page }) => {
    await photos(page).first().click()
    await page.keyboard.press('Enter')
    const field = page.getByRole('dialog', { name: 'Edit Description' }).getByRole('textbox', { name: 'Image Description' })
    await field.fill('   ')
    await page.keyboard.press('Enter')
    await expect(photos(page).first()).toHaveAttribute('alt', '')
    await expect(saved(page, 'described')).toHaveText('Two photos:\n\n![](/sample-photo.svg)\n\n![](/sample-photo.svg)\n\nAfter the photos.\n')
    await page.keyboard.press('ControlOrMeta+z')
    await expect(photos(page).first()).toHaveAttribute('alt', DESCRIBED)
    await expect(saved(page, 'described')).toHaveText(
      `Two photos:\n\n![${DESCRIBED}](/sample-photo.svg)\n\n![](/sample-photo.svg)\n\nAfter the photos.\n`,
    )
  })

  test("a described image's title and the blocks around it are saved as written", async ({ page }) => {
    // The round trip's images are at example.com: served as a photo here.
    await page.context().route('https://example.com/**', (route) =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#cfe3f5"/></svg>',
      }),
    )
    await page.goto(ROUND_TRIP)
    const { markdown } = MARKDOWN_FIXTURES.images
    await editor(page, 'images').getByRole('img', { name: 'Titled' }).click()
    await page.keyboard.press('Enter')
    const field = page.getByRole('dialog', { name: 'Edit Description' }).getByRole('textbox', { name: 'Image Description' })
    await expect(field).toHaveValue('Titled')
    await field.fill('Retitled')
    await page.keyboard.press('Enter')
    await expect(saved(page, 'images')).toHaveText(markdown.replace('![Titled](', '![Retitled]('))
    expect(markdown).toContain('![Titled](https://example.com/t.png "A title")')
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`the button and the box have zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(`${IMAGE_UPLOADS}&theme=${theme}`)
      if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      await photos(page).first().click()
      await expect(button(page)).toBeVisible()
      let results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect(results.violations).toEqual([])
      await button(page).click()
      await expect(page.getByRole('dialog', { name: 'Edit Description' })).toBeVisible()
      results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect(results.violations).toEqual([])
    })
  }
})

// Headings sit where the text does in the page's outline (`headingLevel`,
// prose-look.ts): the HeadingLevels stories put one note under a page's
// title (`#` an <h2>), under a section's <h2> (the default, from <h3>),
// and deeper (from <h5>, capped at <h6>).
const LEVELS = {
  editor: 'http://localhost:6180/story.html?id=app-richtexteditor--heading-levels',
  markdown: 'http://localhost:6180/story.html?id=app-markdown--heading-levels',
}

// Each heading in the text, as its element and its words.
function headingsIn(scope: Locator) {
  return scope
    .locator('h1, h2, h3, h4, h5, h6')
    .evaluateAll((elements) => elements.map((element) => `${element.tagName.toLowerCase()} ${element.textContent}`))
}

test.describe('heading levels', () => {
  const expected: Record<string, string[]> = {
    underPage: ['h2 Overview', 'h3 Details', 'h4 Small print'],
    underSection: ['h3 Overview', 'h4 Details', 'h5 Small print'],
    capped: ['h5 Overview', 'h6 Details', 'h6 Small print'],
    // headingFrom="text": the text's own highest heading takes headingLevel.
    fromText: ['h2 Imported details', 'h3 Imported small print'],
    fromTextDeep: ['h2 Deep small print'],
  }

  for (const where of ['editor', 'markdown'] as const) {
    const scope = (page: Page, name: string) => (where === 'editor' ? editor(page, name) : page.getByTestId(name))

    test(`${where}: # renders at headingLevel, each level one below it, never past <h6>; <h3> by default`, async ({ page }) => {
      await page.goto(LEVELS[where])
      for (const [name, headings] of Object.entries(expected)) {
        await expect.poll(() => headingsIn(scope(page, name)), { message: name }).toEqual(headings)
      }
    })

    test(`${where}: each level looks the same wherever it sits`, async ({ page }) => {
      await page.goto(LEVELS[where])
      await expect(scope(page, 'capped').locator('h5')).toBeVisible()
      const look = (name: string, index: number) =>
        scope(page, name)
          .locator('h1, h2, h3, h4, h5, h6')
          .nth(index)
          .evaluate((element) => {
            const style = getComputedStyle(element)
            return { size: style.fontSize, band: style.backgroundColor, transform: style.textTransform }
          })
      for (const index of [0, 1, 2]) {
        const first = await look('underSection', index)
        expect(await look('underPage', index)).toEqual(first)
        expect(await look('capped', index)).toEqual(first)
      }
      // The text beside a band is still lined up with the band's words.
      const start = (selector: string) =>
        scope(page, 'capped')
          .locator(selector)
          .first()
          .evaluate((element) => element.getBoundingClientRect().left + parseFloat(getComputedStyle(element).paddingLeft))
      expect(Math.abs((await start('p')) - (await start('h5')))).toBeLessThan(1)
    })

    for (const theme of ['light', 'dark'] as const) {
      test(`${where}: the page's outline never skips a level, zero axe violations (${theme})`, async ({ page }) => {
        await page.goto(`${LEVELS[where]}&theme=${theme}`)
        await expect(scope(page, 'capped').locator('h5')).toBeVisible()
        const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'region']).analyze()
        expect(results.violations).toEqual([])
      })
    }
  }

  test('the editor saves the Markdown it opened with: the level moves the element, never the `#`', async ({ page }) => {
    await page.goto(LEVELS.editor)
    for (const name of ['underPage', 'capped', 'fromText']) {
      await afterPause(page)
      const opened = (await saved(page, name).textContent())!
      expect(opened.startsWith(name === 'fromText' ? '## Imported details\n' : '# Overview\n')).toBe(true)
      await caretAtEnd(page, name)
      await page.keyboard.type('xyz')
      await expect(saved(page, name)).toContainText('xyz')
      for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace')
      await afterPause(page)
      // Polled too: on a phone (Android) ProseMirror reads a Backspace from the DOM a moment later.
      await expect.poll(() => saved(page, name).textContent()).toBe(opened)
    }
    // A line made a Heading 1 under the page's title is an <h2>, saved as `#`.
    await editor(page, 'underPage').getByText('The last words.').click()
    await focusSettled(page)
    await page.keyboard.press('Control+Shift+Digit1')
    await expect(saved(page, 'underPage')).toContainText('\n# The last words.\n')
    await expect(editor(page, 'underPage').locator('h2')).toHaveCount(2)
  })
})

// A table wider than the text scrolls sideways; while it does, its box is
// a tab stop, a region named for its columns, that the arrow keys scroll
// (prose-table-scroll.ts). The WideTable stories hold one that overflows
// and one that fits.
const TABLES = {
  editor: 'http://localhost:6180/story.html?id=app-richtexteditor--wide-table',
  markdown: 'http://localhost:6180/story.html?id=app-markdown--wide-table',
}

// The editor's table box: the first child of its node view.
function editorTableBox(page: Page, name: string) {
  return editor(page, name).locator('[data-slot=rich-text-table] > :first-child')
}

test.describe('table scroll', () => {
  for (const where of ['editor', 'markdown'] as const) {
    const box = (page: Page, name: string) =>
      where === 'editor' ? editorTableBox(page, name) : page.getByTestId(name).locator('[data-slot=table-container]')
    const scrollLeft = (page: Page) => box(page, 'wideTable').evaluate((element) => element.scrollLeft)

    test(`${where}: a table wider than the text is a named tab stop the arrow keys scroll; one that fits is neither`, async ({
      page,
    }) => {
      await page.goto(TABLES[where])
      const wide = box(page, 'wideTable')
      await expect(wide).toHaveAttribute('tabindex', '0')
      await expect(wide).toHaveAttribute('role', 'region')
      await expect(page.getByRole('region', { name: 'Table, scrolls sideways: Item, Size, Colour, …', exact: true })).toBeVisible()
      const narrow = box(page, 'narrowTable')
      await expect(narrow).toBeVisible()
      await expect(narrow).not.toHaveAttribute('tabindex')
      await expect(narrow).not.toHaveAttribute('role')
      await expect(narrow).not.toHaveAttribute('aria-label')

      await wide.focus()
      await expect(wide).toBeFocused()
      expect(await scrollLeft(page)).toBe(0)
      await page.keyboard.press('ArrowRight')
      await expect.poll(() => scrollLeft(page)).toBeGreaterThan(0)
      // Its focus ring shows.
      expect(await wide.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe('none')
    })

    for (const theme of ['light', 'dark'] as const) {
      test(`${where}: zero axe violations, the wide table's box included (${theme})`, async ({ page }) => {
        await page.goto(`${TABLES[where]}&theme=${theme}`)
        await expect(box(page, 'wideTable')).toHaveAttribute('role', 'region')
        const results = await new AxeBuilder({ page })
          .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
          .analyze()
        expect(results.violations).toEqual([])
      })
    }
  }

  test('editor: Tab from the text reaches the box; End and Home scroll it; typing there adds nothing', async ({ page }) => {
    await page.goto(TABLES.editor)
    const wide = editorTableBox(page, 'wideTable')
    await expect(wide).toHaveAttribute('tabindex', '0')
    await afterPause(page)
    const opened = (await saved(page, 'wideTable').textContent())!
    await editor(page, 'wideTable').getByText('After the wide table.').click()
    await focusSettled(page)
    await page.keyboard.press('Tab')
    await expect(wide).toBeFocused()
    const position = () => wide.evaluate((element) => [element.scrollLeft, element.scrollWidth - element.clientWidth])
    await page.keyboard.press('End')
    await expect
      .poll(async () => {
        const [left, max] = await position()
        return max > 0 && Math.abs(left - max) < 1
      })
      .toBe(true)
    await page.keyboard.press('Home')
    await expect.poll(async () => (await position())[0]).toBe(0)
    await page.keyboard.type('q')
    await page.keyboard.press('Enter')
    // eslint-disable-next-line no-restricted-properties -- checks the keys typed change nothing: nothing to wait on
    await page.waitForTimeout(200)
    await afterPause(page)
    expect(await saved(page, 'wideTable').textContent()).toBe(opened)
  })

  test('editor: a click in a cell puts the caret there, never on the box', async ({ page }) => {
    await page.goto(TABLES.editor)
    const wide = editorTableBox(page, 'wideTable')
    await expect(wide).toHaveAttribute('tabindex', '0')
    await wide.getByText('Shelf', { exact: true }).click()
    await expect(editor(page, 'wideTable')).toBeFocused()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.type('Z')
    await expect(saved(page, 'wideTable')).toContainText(/\| ShelfZ +\|/)
  })

  test('editor: a table that grows past the field becomes a tab stop, and stops being one when it fits again', async ({
    page,
  }) => {
    await page.goto(TABLES.editor)
    const fixture = page.locator('[data-fixture="narrowTable"]')
    const narrow = editorTableBox(page, 'narrowTable')
    await expect(narrow).toBeVisible()
    await expect(narrow).not.toHaveAttribute('tabindex')
    // Empty columns are narrow (columns fit their words): nine of them.
    for (let i = 0; i < 9; i++) {
      await narrow.hover()
      await fixture.getByRole('button', { name: 'Add a Column' }).click()
    }
    await expect(narrow).toHaveAttribute('tabindex', '0')
    await expect(narrow).toHaveAttribute('role', 'region')
    await expect(narrow).toHaveAttribute('aria-label', 'Table, scrolls sideways: Item, Count')
    for (let i = 0; i < 9; i++) await page.keyboard.press('ControlOrMeta+z')
    await expect(fixture.locator('tr').first().locator('th')).toHaveCount(2)
    await expect(narrow).not.toHaveAttribute('tabindex')
    await expect(narrow).not.toHaveAttribute('role')
  })
})

// An edit form's field: the form holds the value and passes it back as
// `defaultValue`; the record loads after the editor has mounted (the
// editor's chunk already cached, as on a second Edit).
test.describe('a value that arrives later', () => {
  const LATE = 'http://localhost:6180/story.html?id=app-richtexteditor--late-value'

  test('a value loaded after it mounts shows; its own edits keep the caret; a reset clears it', async ({ page }) => {
    await page.goto(LATE)
    const box = editor(page, 'lateValue')
    await expect(box).toBeVisible()
    await expect(box).toHaveText('')
    await page.getByRole('button', { name: 'Load' }).click()
    await expect(box.locator('strong')).toHaveText('notes')
    await expect(saved(page, 'lateValue')).toHaveText('Loaded **notes**.')

    // Typing goes back as the value without reopening the editor: focus
    // and the caret stay, so every key lands in order where it's typed.
    await box.getByText('Loaded').click()
    await expect(box).toBeFocused()
    await pastFocus(page)
    await page.keyboard.press('Home')
    await page.keyboard.type('Freshly ')
    await expect(box).toBeFocused()
    await expect(saved(page, 'lateValue')).toHaveText('Freshly Loaded **notes**.')

    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(box).toHaveText('')
    await expect(saved(page, 'lateValue')).toHaveText('')
  })
})

// An edit the merge refuses, on an editor with no onProblem (a form that
// passes none): it says so in the field and is marked invalid, and
// nothing new is saved.
test.describe('a refused edit', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FEATURES)
    await expect(editor(page, 'refused')).toBeVisible()
  })

  const problem = (page: Page) => page.locator('[data-fixture="refused"] [data-slot=rich-text-editor-problem]')

  // "1. " typed at the start of the line between the note's two numbered
  // lists makes it a third, with no marker of its own left.
  async function startOfLine(page: Page, name: string) {
    await editor(page, name).getByText('Para one.').click()
    await pastFocus(page)
    await page.keyboard.press('Home')
    await caretRead(page)
  }

  test('with no onProblem, the field says why and is invalid; undoing the edit takes it back', async ({ page }) => {
    const box = editor(page, 'refused')
    // Negative control: an edit the merge takes says nothing.
    await caretAtEnd(page, 'refused')
    await page.keyboard.type(' Kept')
    await expect(saved(page, 'refused')).toContainText('Tail paragraph. Kept')
    await expect(problem(page)).toHaveCount(0)
    await expect(box).not.toHaveAttribute('aria-invalid', 'true')

    await startOfLine(page, 'refused')
    await page.keyboard.type('1. ')
    await expect(box.locator('ol')).toHaveCount(3)
    await expect(problem(page)).toBeVisible()
    await expect(problem(page)).toHaveText(/can't be saved/)
    await expect(problem(page)).not.toHaveText(/in the form/)
    await expect(box).toHaveAttribute('aria-invalid', 'true')
    const problemId = (await problem(page).getAttribute('id'))!
    expect((await box.getAttribute('aria-describedby'))!.split(' ')).toContain(problemId)
    // What would be saved is the last text that could be.
    await afterPause(page)
    expect(await saved(page, 'refused').textContent()).toBe('1) a\n2) b\n\nPara one.\n\n10. ten\n11. eleven\n\nTail paragraph. Kept\n')

    await page.keyboard.press('ControlOrMeta+z')
    await expect(box.locator('ol')).toHaveCount(2)
    await expect(problem(page)).toHaveCount(0)
    await expect(box).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('while a refused edit stands, a later edit elsewhere waits with it; undoing it saves the later one', async ({ page }) => {
    const box = editor(page, 'refused')
    await startOfLine(page, 'refused')
    await page.keyboard.type('1. ')
    await expect(problem(page)).toBeVisible()
    // An edit the merge could take on its own is held too: the document
    // as a whole is what's saved.
    await caretAtEnd(page, 'refused')
    await page.keyboard.type(' Later')
    await afterPause(page)
    await expect(problem(page)).toBeVisible()
    expect(await saved(page, 'refused').textContent()).toBe('1) a\n2) b\n\nPara one.\n\n10. ten\n11. eleven\n\nTail paragraph.\n')
    await startOfLine(page, 'refused')
    await page.keyboard.press('Backspace')
    await expect(box.locator('ol')).toHaveCount(2)
    await expect(problem(page)).toHaveCount(0)
    await expect.poll(() => saved(page, 'refused').textContent()).toBe('1) a\n2) b\n\nPara one.\n\n10. ten\n11. eleven\n\nTail paragraph. Later\n')
  })

  test('two lists told apart by `)` and `.` alone: an edit to the first saves, each keeping its own', async ({ page }) => {
    await editor(page, 'twoLists').locator('li').first().click()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.type(' EDIT')
    await expect.poll(() => saved(page, 'twoLists').textContent()).toBe('1) a EDIT\n2) b\n\n10. ten\n11. eleven\n\nTail paragraph.\n')
    await expect(page.locator('[data-fixture="twoLists"] [data-slot=rich-text-editor-problem]')).toHaveCount(0)
  })

  for (const [name, typed, written] of [
    ['lineAboveDashes', '- ', '* Para one.\n\n-   b\n-   c\n\nTail.\n'],
    ['lineAboveStars', '* ', '- Para one.\n\n*   b\n*   c\n\nTail.\n'],
    ['lineAboveNumbers', '1. ', '1) Para one.\n\n1. b\n1. c\n\nTail.\n'],
  ]) {
    test(`${name}: "${typed}" on the line above saves, the list under it as written`, async ({ page }) => {
      await startOfLine(page, name)
      await page.keyboard.type(typed)
      await expect(editor(page, name).locator('ul, ol')).toHaveCount(2)
      await expect.poll(() => saved(page, name).textContent()).toBe(written)
      await expect(page.locator(`[data-fixture="${name}"] [data-slot=rich-text-editor-problem]`)).toHaveCount(0)
    })
  }
})

// Paste and typed addresses.
test.describe('paste and addresses', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FEATURES)
    await expect(editor(page, 'links')).toBeVisible()
  })

  const text = async (page: Page, name: string) => {
    await afterPause(page)
    return (await saved(page, name).textContent())!
  }

  test('a typed address becomes a link on a space or Enter, saved unescaped', async ({ page }) => {
    const box = editor(page, 'links')
    await caretAtEnd(page, 'links')
    // Negative control: a word that isn't an address stays a word.
    await page.keyboard.type(' See example now ')
    await expect(box.locator('a')).toHaveCount(1)
    await page.keyboard.type('https://example.com/a_b now and www.site.org.')
    await page.keyboard.press('Enter')
    await page.keyboard.type('mail me@example.com ')
    await expect(box.locator('a[href="https://example.com/a_b"]')).toHaveText('https://example.com/a_b')
    await expect(box.locator('a[href="https://www.site.org"]')).toHaveText('www.site.org')
    await expect(box.locator('a[href="mailto:me@example.com"]')).toHaveText('me@example.com')
    const markdown = await text(page, 'links')
    expect(markdown).not.toContain('\\:')
    expect(markdown).not.toContain('www\\.')
    expect(markdown).toContain('https://example.com/a_b')
    expect(markdown).toContain('[www.site.org](https://www.site.org).')
  })

  test('an address in a code span stays text', async ({ page }) => {
    const box = editor(page, 'links')
    await caretAtEnd(page, 'links')
    await page.keyboard.type(' `https://example.com` ')
    await expect(box.locator('code')).toHaveText('https://example.com')
    await expect(box.locator('code a, a code')).toHaveCount(0)
  })

  test('an address pasted as plain text is a link; pasted over words, it links them', async ({ page, isMobile }) => {
    test.skip(isMobile, "a laptop's line: on a phone the pasted address wraps, and Home goes to the start of its second line")
    const box = editor(page, 'links')
    await caretAtEnd(page, 'links')
    await paste(page, 'links', { 'text/plain': ' ' })
    await paste(page, 'links', { 'text/plain': 'https://example.com/a_b?x=1&y=2' })
    await expect(box.locator('a[href="https://example.com/a_b?x=1&y=2"]')).toHaveText('https://example.com/a_b?x=1&y=2')
    let markdown = await text(page, 'links')
    expect(markdown).not.toContain('\\:')
    expect(markdown).not.toContain('\\&')

    // Negative control: words that aren't an address replace the selection.
    await selectFirstWord(page, 'links')
    await paste(page, 'links', { 'text/plain': 'Simple' })
    await expect(box).toContainText('Simple words here.')
    await page.keyboard.press('Home')
    for (let i = 0; i < 'Simple'.length; i++) await page.keyboard.press('Shift+ArrowRight')
    await caretRead(page)
    await paste(page, 'links', { 'text/plain': 'https://example.com/guide', 'text/html': '<a href="https://example.com/guide">https://example.com/guide</a>' })
    await expect(box.locator('a[href="https://example.com/guide"]')).toHaveText('Simple')
    markdown = await text(page, 'links')
    expect(markdown).toContain('[Simple](https://example.com/guide) words here.')
  })

  test('pasted HTML keeps a web link and drops one that runs code, keeping its words', async ({ page }) => {
    await caretAtEnd(page, 'links')
    await page.keyboard.press('Enter')
    await paste(page, 'links', {
      'text/html': '<p><a href="javascript:alert(1)">evil link</a> and <a href="https://ok.example/">good link</a></p>',
      'text/plain': 'evil link and good link',
    })
    await expect(editor(page, 'links').getByText('evil link')).toBeVisible()
    const markdown = await text(page, 'links')
    expect(markdown).not.toContain('javascript')
    expect(markdown).toContain('evil link and [good link](https://ok.example/)')
  })

  test('pasted HTML stores the address linkHref makes of a link, never the one pasted', async ({ page }) => {
    await caretAtEnd(page, 'links')
    await page.keyboard.press('Enter')
    await paste(page, 'links', {
      // A scheme then a digit reads as a host and port: saved as https://.
      'text/html': '<p><a href="javascript:0;alert(1)">digit link</a> and <a href="example.com/guide">bare link</a></p>',
      'text/plain': 'digit link and bare link',
    })
    await expect(editor(page, 'links').getByText('bare link')).toBeVisible()
    const markdown = await text(page, 'links')
    expect(markdown).not.toMatch(/\]\(javascript:/)
    expect(markdown).toMatch(/\[digit link\]\(<?https:\/\/javascript:0;alert/)
    expect(markdown).toContain('[bare link](https://example.com/guide)')
  })

  test('plain lines stay lines: single line breaks are hard breaks', async ({ page }) => {
    const box = editor(page, 'links')
    await caretAtEnd(page, 'links')
    await page.keyboard.press('Enter')
    await paste(page, 'links', { 'text/plain': '12 Harbour Road\nFlat 3\nOslo 0150' })
    await expect(box.locator('p').filter({ hasText: 'Harbour' }).locator('br:not(.ProseMirror-trailingBreak)')).toHaveCount(2)
    expect(await text(page, 'links')).toMatch(/12 Harbour Road(\\| {2,})\nFlat 3(\\| {2,})\nOslo 0150/)
    // Negative control: a blank line between them still makes two paragraphs.
    await page.keyboard.press('Enter')
    await paste(page, 'links', { 'text/plain': 'First one\n\nSecond one' })
    expect(await text(page, 'links')).toContain('First one\n\nSecond one')
  })

  test("Notion's to-dos are task items, and code keeps its language", async ({ page }) => {
    await caretAtEnd(page, 'links')
    await page.keyboard.press('Enter')
    await paste(page, 'links', {
      'text/html':
        '<ul class="to-do-list"><li><div class="checkbox checkbox-on"></div> <span class="to-do-children-checked">Bought milk</span></li>' +
        '<li><div class="checkbox checkbox-off"></div> <span class="to-do-children-unchecked">Call the plumber</span></li></ul>' +
        '<pre><code class="language-JavaScript">let a = 1</code></pre>' +
        '<ul><li>A plain bullet</li></ul>',
      'text/plain': 'Bought milk\nCall the plumber\nlet a = 1\nA plain bullet',
    })
    const box = editor(page, 'links')
    await expect(box.locator('li[data-item-type=task]')).toHaveCount(2)
    const markdown = await text(page, 'links')
    expect(markdown).toMatch(/[-*] \[x\] Bought milk\n[-*] \[ \] Call the plumber/)
    expect(markdown).toContain('```javascript\nlet a = 1\n```')
    // Negative control: a plain list item is no task.
    expect(markdown).toMatch(/[-*] A plain bullet/)
    expect(markdown).not.toMatch(/\[.\] A plain bullet/)
  })

  test("Word's list paragraphs are list items, without their marker", async ({ page }) => {
    await caretAtEnd(page, 'links')
    await page.keyboard.press('Enter')
    const item = (level: number, marker: string, words: string) =>
      `<p class=MsoListParagraphCxSpMiddle style='margin-left:.5in;mso-list:l0 level${level} lfo1'><![if !supportLists]><span style='mso-list:Ignore'>${marker}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; </span></span><![endif]>${words}</p>`
    await paste(page, 'links', {
      'text/html': `<p class=MsoNormal>Before</p>${item(1, '·', 'First')}${item(2, 'o', 'Under first')}${item(1, '·', 'Second')}<p class=MsoNormal>After</p>${item(1, '1.', 'Numbered')}`,
      'text/plain': 'Before\nFirst\nUnder first\nSecond\nAfter\nNumbered',
    })
    const box = editor(page, 'links')
    await expect(box.locator('ul li')).toHaveCount(3)
    await expect(box.locator('ol > li')).toHaveCount(1)
    const markdown = await text(page, 'links')
    expect(markdown).not.toContain('·')
    expect(markdown).toMatch(/[-*] First\n\s+[-*] Under first\n[-*] Second/)
    expect(markdown).toMatch(/1\. Numbered/)
    // Negative control: Word's plain paragraphs stay paragraphs.
    expect(markdown).toMatch(/\n\nBefore\n\n/)
  })

  test('lines pasted into a table cell join with spaces: no new column', async ({ page }) => {
    const table = editor(page, 'table').locator('table')
    await table.locator('td').first().click()
    await focusSettled(page)
    await page.keyboard.press('End')
    await paste(page, 'table', { 'text/plain': ' one\ntwo\nthree' })
    await paste(page, 'table', { 'text/html': '<p>four</p><ul><li>five</li></ul>', 'text/plain': 'four\nfive' })
    await expect(table.locator('tr').first().locator('th')).toHaveCount(2)
    await expect(table.locator('tr')).toHaveCount(3)
    const markdown = await text(page, 'table')
    expect(markdown).toMatch(/\| Top one two three ?four five +\| 1 +\|/)
    // Negative control: the row not pasted into is as it was.
    expect(markdown).toMatch(/\| Leg +\| 4 +\|/)
  })
})

// Full screen holds focus.
test.describe('full screen', () => {
  test.skip(({ isMobile }) => isMobile, "a laptop's toolbar button: on a phone it's in the keyboard bar's Aa panel (rich-text-phone.spec.ts)")
  test.beforeEach(async ({ page }) => {
    await page.goto(FEATURES)
    await expect(editor(page, 'links')).toBeVisible()
  })

  const field = (page: Page) => page.locator('[data-fixture="links"] [data-slot=rich-text-editor]')
  const focusInField = (page: Page) => field(page).evaluate((element) => element.contains(document.activeElement))

  test('is a dialog; Tab stays in it; Esc gives the page back', async ({ page }) => {
    await field(page).getByRole('button', { name: 'Full Screen' }).click()
    await expect(field(page)).toHaveAttribute('data-full-screen', 'true')
    await expect(page.getByRole('dialog', { name: 'links' })).toHaveAttribute('aria-modal', 'true')
    await editor(page, 'links').click()
    await focusSettled(page)
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab')
      expect(await focusInField(page)).toBe(true)
    }
    await expect(page.locator('[data-fixture="tasks"]')).toHaveJSProperty('inert', true)
    // A second click on the same spot within half a second is a double
    // click to ProseMirror (1.43 handles the mouse itself), which selects
    // a word and opens the floating toolbar, and the first Esc is then the
    // toolbar's. Each click here is a single one.
    await pastDoubleClick(page)
    await editor(page, 'links').click()
    await page.keyboard.press('Escape')
    await expect(field(page)).not.toHaveAttribute('data-full-screen', 'true')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    // Negative control: out of full screen, Tab leaves the field.
    await expect(page.locator('[data-fixture="tasks"]')).toHaveJSProperty('inert', false)
    await pastDoubleClick(page)
    await editor(page, 'links').click()
    await focusSettled(page)
    let left = false
    for (let i = 0; i < 8 && !left; i++) {
      await page.keyboard.press('Tab')
      left = !(await focusInField(page))
    }
    expect(left).toBe(true)
  })

  test('the link box opened in full screen still takes typing', async ({ page }) => {
    await field(page).getByRole('button', { name: 'Full Screen' }).click()
    await selectFirstWord(page, 'links')
    await page.keyboard.press('ControlOrMeta+k')
    const address = page.getByRole('textbox', { name: 'Link Address' })
    await expect(address).toBeFocused()
    await address.fill('example.org')
    await page.keyboard.press('Enter')
    await expect(editor(page, 'links').locator('a[href="https://example.org"]')).toHaveText('Plain')
  })
})

// How it behaves as you type (the typing
// behaviours), on the RichTextEditor Typing story: each editor's Markdown
// beside it, as on the others.
test.describe('typing', () => {
  const TYPING = 'http://localhost:6180/story.html?id=app-richtexteditor-typing--typing'

  // The caret at the start of the document.
  async function caretAtStart(page: Page, name: string) {
    await editor(page, name).locator(':scope > *').first().click()
    await expect(editor(page, name)).toBeFocused()
    await pastFocus(page)
    await page.keyboard.press('ControlOrMeta+Home')
  }

  // The caret at the end of the line holding `text`, past the focus window:
  // a test may take it home from there, to the document's start.
  async function caretAfter(page: Page, name: string, text: string) {
    await editor(page, name).getByText(text, { exact: true }).click()
    await expect(editor(page, name)).toBeFocused()
    await pastFocus(page)
    await page.keyboard.press('End')
    await caretRead(page)
  }

  // A key that moves the caret, then the moment ProseMirror takes to read
  // where it went.
  async function move(page: Page, key: string) {
    await page.keyboard.press(key)
    await caretRead(page)
  }

  // A click `dy` from the bottom of an editor's text, scrolled into view first.
  async function clickNearBottom(page: Page, name: string, dy = 3) {
    await editor(page, name).scrollIntoViewIfNeeded()
    const box = (await editor(page, name).boundingBox())!
    await page.mouse.click(box.x + 40, box.y + box.height - dy)
  }

  test.beforeEach(async ({ page }) => {
    await page.goto(TYPING)
    await expect(editor(page, 'writing')).toBeVisible()
  })

  test('a list typed with Tab and Shift+Tab stays tight, as written by hand', async ({ page }) => {
    await page.goto(FEATURES)
    await editor(page, 'empty').click()
    await expect(editor(page, 'empty')).toBeFocused()
    await page.keyboard.type('- a')
    await page.keyboard.press('Enter')
    await page.keyboard.type('b')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await page.keyboard.type('c')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.type('d')
    await expect.poll(() => saved(page, 'empty').textContent()).toBe('- a\n- b\n  - c\n- d\n')
  })

  test('tight lists pasted as Markdown text stay tight, a nested item and all', async ({ page }) => {
    await page.goto(FEATURES)
    await caretAtEnd(page, 'formats')
    await page.keyboard.press('Enter')
    const lists = '- one\n- two\n  - nested\n- three\n\n1. first\n2. second\n   - inside\n3. third\n'
    await paste(page, 'formats', { 'text/plain': lists })
    await expect.poll(() => saved(page, 'formats').textContent()).toBe(`Format me here.\n\nSecond line.\n\nThird line.\n\n${lists}`)
  })

  test('a loose list stays loose, its new items too', async ({ page }) => {
    await page.goto(FEATURES)
    await caretAtEnd(page, 'formats')
    await page.keyboard.press('Enter')
    await paste(page, 'formats', { 'text/plain': '- one\n\n- two\n' })
    await page.keyboard.press('Enter')
    await page.keyboard.type('three')
    await expect.poll(() => saved(page, 'formats').textContent()).toBe('Format me here.\n\nSecond line.\n\nThird line.\n\n- one\n\n- two\n\n- three\n')
  })

  test('ArrowDown at the end of a last code block puts a line under it; a last paragraph gets none', async ({ page }) => {
    await caretAtEnd(page, 'onlyCode')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.type('after')
    await expect(saved(page, 'onlyCode')).toHaveText('```\nlast line\n```\n\nafter\n')
    // Negative control: past a paragraph there's nothing to leave.
    await caretAtEnd(page, 'plainLast')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.type('!')
    await expect(saved(page, 'plainLast')).toHaveText('Only a line.!\n')
  })

  test('ArrowUp at the start of a first code block or table puts a line above it; ArrowDown in a last table leaves it', async ({ page }) => {
    await caretAtStart(page, 'codeFirst')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.type('before')
    await expect(saved(page, 'codeFirst')).toHaveText('before\n\n```\nfirst line\n```\n\nAfter the code.\n')

    await editor(page, 'onlyTable').getByText('Part', { exact: true }).click()
    await focusSettled(page)
    await move(page, 'Home')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.type('above')
    await expect(saved(page, 'onlyTable')).toHaveText('above\n\n| Part | Count |\n| --- | --- |\n| Top | 1 |\n')
    await editor(page, 'onlyTable').getByText('Top', { exact: true }).click()
    await focusSettled(page)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.type('below')
    await expect(saved(page, 'onlyTable')).toContainText('| Top | 1 |\n\nbelow\n')
  })

  test('ArrowDown at the end of a last quote leaves it', async ({ page }) => {
    await caretAtEnd(page, 'quoteLast')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.type('Out')
    await expect(saved(page, 'quoteLast')).toHaveText('Before.\n\n> Quoted words.\n\nOut\n')
  })

  test('a click under a last code block puts the caret on a new line; under a paragraph, at its end', async ({ page }) => {
    await clickNearBottom(page, 'onlyCode')
    await expect(editor(page, 'onlyCode')).toBeFocused()
    await page.keyboard.type('below')
    await expect(saved(page, 'onlyCode')).toHaveText('```\nlast line\n```\n\nbelow\n')
    // Out of the field first: on a phone its keyboard bar would be over the next one.
    await editor(page, 'onlyCode').blur()
    await clickNearBottom(page, 'plainLast')
    await page.keyboard.type('!')
    await expect(saved(page, 'plainLast')).toHaveText('Only a line.!\n')
  })

  test('typed --- is a divider with a line under it, the caret there', async ({ page }) => {
    await caretAtEnd(page, 'writing')
    await page.keyboard.press('Enter')
    await page.keyboard.type('---', { delay: 50 })
    await expect(editor(page, 'writing').locator('hr')).toHaveCount(1)
    await page.keyboard.type('next')
    await expect(saved(page, 'writing')).toHaveText('Start here.\n\n---\n\nnext\n')
  })

  test('spaced stars stay as typed; *words*, **words** and ==words== format as typed', async ({ page }) => {
    const box = editor(page, 'writing')
    await caretAtEnd(page, 'writing')
    await page.keyboard.type(' Cost is 5 * 3 * 2 and 2 ** 3 ** 4.', { delay: 20 })
    await expect(box.locator('em, strong')).toHaveCount(0)
    await expect(saved(page, 'writing')).toContainText('Cost is 5 \\* 3 \\* 2 and 2 \\*\\* 3 \\*\\* 4.')
    await page.keyboard.type(' *one* **two** ==three== =={green}four== ', { delay: 20 })
    await expect(box.locator('em')).toHaveText('one')
    await expect(box.locator('strong')).toHaveText('two')
    await expect(box.locator('mark[data-color=amber]')).toHaveText('three')
    await expect(box.locator('mark[data-color=green]')).toHaveText('four')
    await expect(saved(page, 'writing')).toContainText('*one* **two** ==three== =={green}four==')
  })

  test("a paragraph's space at its end isn't saved (Markdown would drop it on reading)", async ({ page }) => {
    await caretAtEnd(page, 'writing')
    await page.keyboard.type(' more ')
    // Exactly: toHaveText would fold the space away.
    await expect.poll(() => saved(page, 'writing').textContent()).toBe('Start here. more\n')
  })

  test("Backspace at an item's start lifts it out of the list; a second joins it to the line above", async ({ page }) => {
    await caretAfter(page, 'list', 'two')
    await move(page, 'Home')
    await page.keyboard.press('Backspace')
    await expect(saved(page, 'list')).toHaveText('Above.\n\n- one\n\ntwo\n')
    await page.keyboard.press('Backspace')
    await expect(saved(page, 'list')).toHaveText('Above.\n\n- onetwo\n')
    // Mid-line, Backspace deletes a character as ever.
    await page.keyboard.press('Backspace')
    await expect(saved(page, 'list')).toHaveText('Above.\n\n- ontwo\n')
    // A nested item goes up a level, a list item still (it was fused into
    // the item above as a second paragraph).
    await caretAfter(page, 'nested', 'two')
    await move(page, 'Home')
    await page.keyboard.press('Backspace')
    await expect(saved(page, 'nested')).toHaveText('- one\n- two\n')
  })

  // Tab and Shift+Tab.
  test('Tab and Shift+Tab move a list item and stay in the text; in code they indent', async ({ page }) => {
    await caretAfter(page, 'nested', 'one')
    await page.keyboard.press('Tab')
    await expect(editor(page, 'nested')).toBeFocused()
    await expect(saved(page, 'nested')).toHaveText('- one\n  - two\n')
    await caretAfter(page, 'nested', 'two')
    await page.keyboard.press('Shift+Tab')
    await expect(saved(page, 'nested')).toHaveText('- one\n- two\n')
    await page.keyboard.press('Tab')
    await expect(saved(page, 'nested')).toHaveText('- one\n  - two\n')

    await caretAtStart(page, 'onlyCode')
    await page.keyboard.press('Tab')
    await expect(editor(page, 'onlyCode')).toBeFocused()
    await expect(saved(page, 'onlyCode')).toHaveText('```\n  last line\n```\n')
    await page.keyboard.press('Shift+Tab')
    await expect(saved(page, 'onlyCode')).toHaveText('```\nlast line\n```\n')
  })

  test('Backspace on an emptied item between two others takes it out: the list stays one, the caret at the end of the item above', async ({ page }) => {
    await caretAfter(page, 'threeItems', 'two')
    await page.keyboard.press('Shift+Home')
    await page.keyboard.press('Backspace')
    await expect(saved(page, 'threeItems')).toHaveText('- one\n-\n- three\n')
    await page.keyboard.press('Backspace')
    await expect(saved(page, 'threeItems')).toHaveText('- one\n- three\n')
    await expect(editor(page, 'threeItems').locator('ul')).toHaveCount(1)
    await page.keyboard.type('!')
    await expect(saved(page, 'threeItems')).toHaveText('- one!\n- three\n')
  })

  test('a middle item selected whole and deleted leaves one list, after a second Backspace too', async ({ page }) => {
    const item = editor(page, 'threeItems').locator('li', { hasText: 'two' })
    await item.click({ clickCount: 3 })
    await focusSettled(page)
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Backspace')
    await expect(editor(page, 'threeItems').locator('ul')).toHaveCount(1)
    await expect(saved(page, 'threeItems')).not.toContainText('two')
    await expect(saved(page, 'threeItems')).toContainText('three')
    expect(await editor(page, 'threeItems').locator('li').count()).toBeLessThanOrEqual(3)
  })

  test('an empty first or last item is still lifted out: it splits nothing', async ({ page }) => {
    await caretAfter(page, 'threeItems', 'three')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Backspace')
    await page.keyboard.type('After')
    await expect(saved(page, 'threeItems')).toHaveText('- one\n- two\n- three\n\nAfter\n')
  })

  test('a > and a space at the start of a heading make it a toggle heading, not a quote', async ({ page }) => {
    await caretAfter(page, 'laterToggle', 'Plan')
    await move(page, 'Home')
    await page.keyboard.type('> ', { delay: 50 })
    await expect(saved(page, 'laterToggle')).toHaveText('## Plan {toggle="true"}\n\nUnder it.\n')
    await expect(editor(page, 'laterToggle').locator('blockquote')).toHaveCount(0)
    // Undo gives the plain heading back.
    await page.keyboard.press('ControlOrMeta+z')
    await expect(saved(page, 'laterToggle')).toHaveText('## Plan\n\nUnder it.\n')
    // Mid-heading, a ">" is only a character.
    await caretAfter(page, 'laterToggle', 'Under it.')
    await page.keyboard.press('Enter')
    await page.keyboard.type('## A > B', { delay: 30 })
    await expect(saved(page, 'laterToggle')).toContainText('## A > B\n')
  })

  test.describe('snippets', () => {
    const menu = (page: Page) => page.getByRole('listbox', { name: 'Blocks' })
    const option = (page: Page, name: string) => menu(page).getByRole('option', { name, exact: true })

    test('"/" lists Snippets; a pick lists them, and Enter puts the one picked in place of the line', async ({ page }) => {
      await caretAfter(page, 'snippets', 'Start.')
      await page.keyboard.press('Enter')
      await page.keyboard.type('/')
      await expect(option(page, 'Snippets')).toBeVisible()
      await option(page, 'Snippets').click()
      await expect(menu(page).getByRole('option')).toHaveText(['Meeting notes', 'Packing list', 'Sign-off'])
      await expect(editor(page, 'snippets')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(menu(page)).toHaveCount(0)
      await expect(saved(page, 'snippets')).toHaveText('Start.\n\n## Meeting\n\n- Who:\n- Decided:\n\n| Part | Count |\n| --- | --- |\n| Top | 1 |\n')
      // The caret after it.
      await page.keyboard.type(' Ana')
      await expect(saved(page, 'snippets')).toContainText('- Decided: Ana\n')
    })

    test('"/" and part of a name finds a snippet among the blocks; "/snippets" and words narrow them', async ({ page }) => {
      await caretAfter(page, 'snippets', 'Start.')
      await page.keyboard.press('Enter')
      await page.keyboard.type('/pack')
      await expect(option(page, 'Packing list')).toBeVisible()
      await page.keyboard.press('Escape')
      for (let i = 0; i < '/pack'.length; i++) await page.keyboard.press('Backspace')
      await page.keyboard.type('/snippets sign')
      await expect(menu(page).getByRole('option')).toHaveText(['Sign-off'])
      await page.keyboard.press('Enter')
      await expect(saved(page, 'snippets')).toContainText('Start.\n\nThanks, **Sam**\n')
      // One undo step gives back what was typed.
      await page.keyboard.press('ControlOrMeta+z')
      await expect(saved(page, 'snippets')).toContainText('Start.\n\n/snippets sign\n')
    })

    test('beside words, a one-line snippet goes in on the line; in a table cell, no snippets', async ({ page }) => {
      await caretAfter(page, 'snippets', 'Start.')
      await page.keyboard.press('Enter')
      await page.keyboard.type('/sign-off')
      await page.keyboard.press('Enter')
      await expect(saved(page, 'snippets')).toContainText('Start.\n\nThanks, **Sam**\n')
      await editor(page, 'snippets').getByRole('cell', { name: 'Top' }).click()
      await page.keyboard.press('End')
      await page.keyboard.press('Shift+Home')
      await page.keyboard.press('Backspace')
      await page.keyboard.type('/')
      await expect(menu(page)).toBeVisible()
      await expect(option(page, 'Snippets')).toHaveCount(0)
      await page.keyboard.type('pack')
      await expect(option(page, 'Packing list')).toHaveCount(0)
    })
  })

  test('the slash menu opens in a list item, and a pick applies there; in a cell it lists only what fits', async ({ page }) => {
    const menu = page.getByRole('listbox', { name: 'Blocks' })
    await caretAfter(page, 'list', 'two')
    await page.keyboard.press('Enter')
    await page.keyboard.type('/')
    await expect(menu).toBeVisible()
    await page.keyboard.type('h1')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Heading')
    await expect(saved(page, 'list')).toHaveText('Above.\n\n- one\n- two\n\n# Heading\n')

    await editor(page, 'cells').getByText('Top', { exact: true }).click()
    await focusSettled(page)
    await move(page, 'Home')
    await page.keyboard.type('/')
    await expect(menu).toBeVisible()
    await expect(menu.getByRole('option', { name: 'Heading 1', exact: true })).toHaveCount(0)
    await expect(menu.getByRole('option', { name: 'Table', exact: true })).toHaveCount(0)
    await expect(menu.getByRole('option', { name: 'Green highlight', exact: true })).toBeVisible()
  })

  test('redo after undoing through a slash pick brings back every word, and one too many does nothing', async ({ page }) => {
    await caretAtEnd(page, 'writing')
    await page.keyboard.press('Enter')
    await page.keyboard.type('/quo')
    await page.keyboard.press('Enter')
    await page.keyboard.type('quoted')
    await newUndoStep(page)
    await page.keyboard.type(' more')
    await expect(saved(page, 'writing')).toHaveText('Start here.\n\n> quoted more\n')
    for (let i = 0; i < 12; i++) await page.keyboard.press('ControlOrMeta+z')
    await expect(saved(page, 'writing')).toHaveText('Start here.\n')
    // More presses than there are steps: the extra ones do nothing (with
    // nothing to redo, ProseMirror's keymap ran Mod+Z for them, an undo).
    for (let i = 0; i < 12; i++) await page.keyboard.press('ControlOrMeta+Shift+z')
    await expect(saved(page, 'writing')).toHaveText('Start here.\n\n> quoted more\n')
    await page.keyboard.press('ControlOrMeta+Shift+z')
    // eslint-disable-next-line no-restricted-properties -- checks a redo past the last step changes nothing: nothing to wait on
    await page.waitForTimeout(200)
    await expect(saved(page, 'writing')).toHaveText('Start here.\n\n> quoted more\n')
  })

  test('the block keys turn a heading into a list and an item into a heading; Ctrl/Cmd+Shift+H highlights', async ({ page }) => {
    await caretAfter(page, 'heading', 'Title')
    await page.keyboard.press('Control+Shift+Digit5')
    // Into the list under it: two lists side by side are one in Markdown.
    await expect(saved(page, 'heading')).toHaveText('- Title\n- item\n')
    await caretAfter(page, 'heading', 'item')
    await page.keyboard.press('Control+Shift+Digit1')
    await expect(saved(page, 'heading')).toHaveText('- Title\n\n# item\n')
    await move(page, 'Home')
    for (let i = 0; i < 'item'.length; i++) await page.keyboard.press('Shift+ArrowRight')
    await caretRead(page)
    await page.keyboard.press('ControlOrMeta+Shift+H')
    await expect(saved(page, 'heading')).toContainText('# ==item==\n')
    await page.keyboard.press('ControlOrMeta+Shift+H')
    await expect(saved(page, 'heading')).toContainText('# item\n')
  })

  test("ticking a task's box keeps focus in the text, so Ctrl/Cmd+Z takes the tick back", async ({ page }) => {
    const box = page.locator('[data-fixture="tasks"]').getByRole('checkbox', { name: 'Done' }).first()
    await box.click()
    await expect(saved(page, 'tasks')).toContainText('- [x] Open item')
    await expect(editor(page, 'tasks')).toBeFocused()
    await page.keyboard.press('ControlOrMeta+z')
    await expect(saved(page, 'tasks')).toContainText('- [ ] Open item')
  })
})

// Starting to type before the editor is up (app/RichTextEditor Starting):
// the editor's code held back by the network, keys typed meanwhile are
// kept and saved once it arrives; a load that failed is tried again by
// the next editor; and the note keeps its height while the editor takes
// the place of the text.
const STARTING = 'http://localhost:6180/story.html?id=app-richtexteditor--starting'
const EDITOR_CHUNK = '**/milkdown-editor-*.js'

// Holds the editor's code until `release()`.
async function holdEditor(page: Page) {
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(EDITOR_CHUNK, async (route) => {
    await held
    await route.continue()
  })
  return release
}

test.describe('starting', () => {
  test('keys typed while the editor loads are kept, read as typed, and saved', async ({ page }) => {
    const release = await holdEditor(page)
    await page.goto(STARTING)
    await expect(page.locator('[data-fixture="inlineNote"] [data-state=loading]')).toBeVisible()
    await page.getByRole('button', { name: 'Write a Note' }).click()
    // Something holds the keys, named as the field is.
    await expect(page.getByRole('textbox', { name: 'jot' })).toBeFocused()
    await page.keyboard.type('# Plan')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Milk and eggs')
    release()
    const box = editor(page, 'jot')
    await expect(box.locator('h3')).toHaveText('Plan')
    await expect(box).toBeFocused()
    // Saved, not taken for the text it opened with.
    await expect.poll(() => saved(page, 'jot').textContent()).toBe('# Plan\n\nMilk and eggs\n')
    // Typing goes on where the replay ended.
    await page.keyboard.type('.')
    await expect.poll(() => saved(page, 'jot').textContent()).toBe('# Plan\n\nMilk and eggs.\n')
  })

  // A record's Notes tab: the note drawn as text in a focusable tab panel
  // while the editor loads. A click on that text is a click on the note.
  test('a click on the text drawn while the editor loads focuses the editor once it is up', async ({ page }) => {
    const release = await holdEditor(page)
    await page.goto(STARTING)
    await page.getByRole('button', { name: 'Open a Record' }).click()
    await expect(page.getByRole('textbox', { name: 'record' })).toBeFocused()
    await page.locator('[data-fixture="record"] [data-state=loading]').getByText('Ask about the piano.').click()
    await expect(page.getByTestId('record-panel')).not.toBeFocused()
    // eslint-disable-next-line no-restricted-properties -- the editor's code held loading a while after the click
    await page.waitForTimeout(600)
    release()
    // The editor itself, not the textarea that held the keys.
    const box = page.locator('[data-fixture="record"] [contenteditable=true]')
    await expect(box).toBeFocused()
    await page.keyboard.type('Hello ')
    await expect.poll(() => saved(page, 'record').textContent()).toContain('Hello ')
  })

  test('a click outside the editor while it loads keeps focus where it went', async ({ page }) => {
    const release = await holdEditor(page)
    await page.goto(STARTING)
    await page.getByRole('button', { name: 'Open a Record' }).click()
    await expect(page.getByRole('textbox', { name: 'record' })).toBeFocused()
    await page.getByText("The record's notes.").click()
    const panel = page.getByTestId('record-panel')
    await expect(panel).toBeFocused()
    release()
    await expect(page.locator('[data-fixture="record"] [contenteditable=true]')).toBeVisible()
    await afterPause(page)
    await expect(panel).toBeFocused()
    await expect(saved(page, 'record')).toHaveText('Call the movers on Monday.\n\nAsk about the piano.\n')
  })

  test('once the code is here, a new editor takes the first key', async ({ page }) => {
    await page.goto(STARTING)
    await expect(editor(page, 'inlineNote')).toBeVisible()
    await page.getByRole('button', { name: 'Write a Note' }).click()
    await page.keyboard.type('Quick words')
    await expect.poll(() => saved(page, 'jot').textContent()).toBe('Quick words\n')
  })

  // The editor's chunk is refused on purpose: the browser logs the failed import.
  test.describe(() => {
    test.use({ pageErrors: { allow: [/Failed to fetch dynamically imported module/] } })

    test('a load that failed is tried again by the next editor', async ({ page }) => {
      let fail = true
      await page.route(EDITOR_CHUNK, (route) => (fail ? route.abort() : route.continue()))
      await page.goto(STARTING)
      await expect(page.locator('[data-load-failed="inlineNote"]')).toBeVisible()
      await page.getByRole('button', { name: 'Write a Note' }).click()
      await expect(page.locator('[data-load-failed="jot"]')).toBeVisible()
      fail = false
      await page.locator('[data-load-failed="jot"]').getByRole('button', { name: 'Try Again' }).click()
      // The editor itself (not the textarea that holds keys while it loads).
      await expect(page.locator('[data-fixture="jot"] [contenteditable=true]')).toBeVisible()
      await expect(page.locator('[data-fixture="jot"] [contenteditable=true]')).toBeFocused()
      await expect(page.locator('[data-load-failed]')).toHaveCount(1)
    })
  })

  test('the note keeps its height while the editor takes the place of the text', async ({ page }) => {
    await page.addInitScript(() => {
      const heights: number[] = []
      ;(window as unknown as { heights: number[] }).heights = heights
      const tick = () => {
        const field = document.querySelector('[data-fixture="inlineNote"] [data-slot=rich-text-editor]')
        if (field) heights.push(field.getBoundingClientRect().height)
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    const release = await holdEditor(page)
    await page.goto(STARTING)
    await expect(page.locator('[data-fixture="inlineNote"] [data-state=loading]')).toBeVisible()
    release()
    await expect(editor(page, 'inlineNote')).toBeVisible()
    // eslint-disable-next-line no-restricted-properties -- frames drawn after the mount, so the last height recorded is the one that stays
    await page.waitForTimeout(300)
    const heights = await page.evaluate(() => (window as unknown as { heights: number[] }).heights)
    const final = heights.at(-1)!
    expect(final).toBeGreaterThan(20)
    // Every frame drawn: never the empty field between the two.
    expect(Math.min(...heights)).toBeGreaterThan(final * 0.8)
  })
})

// `holdKeysForNextEditor()` (app/RichTextEditor NextEditor): keys typed
// after New Note, before its editor exists, are typed into it once it's up.
const NEXT_EDITOR = 'http://localhost:6180/story.html?id=app-richtexteditor--next-editor'

test.describe('keys before the editor', () => {
  const held = (page: Page) => page.locator('[data-slot=rich-text-editor-held]')

  for (const loaded of [true, false]) {
    test(`keys typed before the editor mounts land in it, in order, once, and not on the page (code ${loaded ? 'loaded' : 'still loading'})`, async ({ page }) => {
      const release = loaded ? () => {} : await holdEditor(page)
      await page.goto(NEXT_EDITOR)
      await page.getByRole('button', { name: 'New Note', exact: true }).click()
      await page.keyboard.type('# Plan')
      await page.keyboard.press('Enter')
      await page.keyboard.type('Milk and eggs')
      // No editor yet: the keys are held, and Enter didn't press New Note again.
      await expect(editor(page, 'next')).toHaveCount(0)
      // eslint-disable-next-line no-restricted-properties -- the editor's code held loading a while, with keys typed meanwhile
      await page.waitForTimeout(700)
      release()
      const box = editor(page, 'next')
      await expect(box.locator('h3')).toHaveText('Plan')
      await expect(box).toBeFocused()
      await expect.poll(() => saved(page, 'next').textContent()).toBe('# Plan\n\nMilk and eggs\n')
      await page.keyboard.type('.')
      await expect.poll(() => saved(page, 'next').textContent()).toBe('# Plan\n\nMilk and eggs.\n')
      await expect(page.getByTestId('presses')).toHaveText('1')
      await expect(page.getByTestId('page-keys')).toHaveText('0')
      await expect(held(page)).toHaveCount(0)
    })
  }

  test('a composition open as the editor arrives is typed in once it ends', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'composition through the DevTools protocol')
    await page.goto(NEXT_EDITOR)
    await page.getByRole('button', { name: 'New Note', exact: true }).click()
    await page.keyboard.type('Say ')
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.imeSetComposition', { text: 'にほ', selectionStart: 2, selectionEnd: 2 })
    // The editor mounts mid-composition; the hand-over waits for its end.
    await expect(editor(page, 'next')).toBeVisible()
    // eslint-disable-next-line no-restricted-properties -- a composition held open a while as the editor arrives
    await page.waitForTimeout(200)
    await cdp.send('Input.insertText', { text: '日本' })
    await expect.poll(() => saved(page, 'next').textContent()).toBe('Say 日本\n')
    await expect(editor(page, 'next')).toBeFocused()
  })

  test('a click on another control lets go: what it takes is its own, and nothing held reaches the editor', async ({ page }) => {
    await page.goto(NEXT_EDITOR)
    await page.getByRole('button', { name: 'New Note', exact: true }).click()
    await page.keyboard.type('ab')
    const search = page.getByRole('textbox', { name: 'Search notes' })
    await search.click()
    await page.keyboard.type('xy')
    await expect(search).toHaveValue('xy')
    await expect(held(page)).toHaveCount(0)
    await expect(editor(page, 'next')).toBeVisible()
    await afterPause(page)
    await expect(saved(page, 'next')).toHaveText('')
  })

  test('called with focus in an input, it takes nothing from it', async ({ page }) => {
    await page.goto(NEXT_EDITOR)
    const search = page.getByRole('textbox', { name: 'Search notes' })
    await search.click()
    // New Note pressed from the keyboard elsewhere would move focus; here
    // the hold is asked for while the input has it.
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((each) => each.textContent === 'New Note')!
      button.click()
    })
    await page.keyboard.type('find me')
    await expect(search).toHaveValue('find me')
    await expect(held(page)).toHaveCount(0)
  })

  // From inside a note (`fromText`): Alt+N with the caret in the note in
  // front, the create taking 600 ms, keys typed at once.
  test('Alt+N in a note: nothing typed after it lands in that note, all of it in the new one', async ({ page }) => {
    await page.goto(NEXT_EDITOR)
    const current = editor(page, 'current')
    await current.click()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.press('Alt+n')
    await page.keyboard.type('Fresh start')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Second line')
    await expect(editor(page, 'next')).toHaveCount(0)
    const box = editor(page, 'next')
    await expect(box).toBeFocused()
    await expect.poll(() => saved(page, 'next').textContent()).toBe('Fresh start\n\nSecond line\n')
    // The note in front is as it was, and reported no change.
    await expect(current).toHaveText('The note in front.')
    await expect(saved(page, 'current')).toHaveText('The note in front.\n')
    await expect(page.getByTestId('changes-current')).toHaveText('0')
    await expect(held(page)).toHaveCount(0)
  })

  test('Alt+N in a note whose create fails: the keys are let go, focus is back in the note, which is as it was', async ({ page }) => {
    await page.goto(NEXT_EDITOR)
    const current = editor(page, 'current')
    await current.click()
    await focusSettled(page)
    await page.keyboard.press('End')
    await page.keyboard.press('Alt+Shift+n')
    await page.keyboard.type('lost')
    await expect(held(page)).toHaveCount(0)
    await expect(current).toBeFocused()
    await expect(editor(page, 'next')).toHaveCount(0)
    await expect(current).toHaveText('The note in front.')
    await expect(page.getByTestId('changes-current')).toHaveText('0')
    // Typing goes on in the note, where the caret was.
    await page.keyboard.type('!')
    await expect.poll(() => saved(page, 'current').textContent()).toBe('The note in front.!\n')
  })

  test('with no editor by the timeout it lets go, focus goes back to the button, and what was held is dropped', async ({ page }) => {
    await page.goto(NEXT_EDITOR)
    const button = page.getByRole('button', { name: 'New Note, Short Wait' })
    await button.click()
    await page.keyboard.type('zz')
    await expect(held(page)).toHaveCount(0)
    await expect(button).toBeFocused()
    await expect(editor(page, 'next')).toBeVisible()
    await afterPause(page)
    await expect(saved(page, 'next')).toHaveText('')
    await expect(page.getByTestId('presses')).toHaveText('1')
  })

  // The story is all in a <main>: content outside the page's landmarks is
  // axe's `region`.
  const axeClean = async (page: Page, rules?: string[]) => {
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme })
      const builder = new AxeBuilder({ page })
      const results = await (rules ? builder.withRules(rules) : builder.disableRules(['page-has-heading-one'])).analyze()
      expect(results.violations, scheme).toEqual([])
    }
    await page.emulateMedia({ colorScheme: 'light' })
  }
  // Focus events on a held textarea, as the page hears them.
  const countFocusEvents = (page: Page) =>
    page.addInitScript(() => {
      const events: string[] = []
      ;(window as unknown as { focusEvents: string[] }).focusEvents = events
      for (const type of ['focus', 'blur', 'focusin', 'focusout']) {
        document.addEventListener(type, (event) => {
          if (event.target instanceof Element && event.target.matches('[data-slot=rich-text-editor-held]')) events.push(type)
        }, true)
      }
    })
  const focusEvents = (page: Page) => page.evaluate(() => (window as unknown as { focusEvents: string[] }).focusEvents.splice(0))

  for (const inPlace of [true, false]) {
    test(`the held textarea is in the page's <main>, then in the editor's field once it takes the keys over: focus, caret and keys kept, no focus event (${inPlace ? 'moved in place' : 'moved and focused again'})`, async ({ page }) => {
      // Where the browser can't move an element in place, the textarea is
      // moved and focused again.
      if (!inPlace) {
        await page.addInitScript(() => {
          for (const proto of [Element.prototype, Document.prototype, DocumentFragment.prototype]) delete (proto as { moveBefore?: unknown }).moveBefore
        })
      }
      await countFocusEvents(page)
      const release = await holdEditor(page)
      await page.goto(NEXT_EDITOR)
      await page.getByRole('button', { name: 'New Note', exact: true }).click()
      await page.keyboard.type('Hi ')
      // From here on the textarea only moves.
      await focusEvents(page)
      await expect(page.locator('main > [data-slot=rich-text-editor-held]')).toBeFocused()
      await axeClean(page, ['region'])
      // The editor mounts, its code still loading: it has the hold's
      // textarea, in its own field.
      await expect(page.locator('[data-fixture="next"] [data-state=loading]')).toBeVisible()
      const area = page.locator('[data-fixture="next"] [data-slot=rich-text-editor-held]')
      await expect(area).toBeFocused()
      await expect(held(page)).toHaveCount(1)
      expect(await focusEvents(page)).toEqual([])
      await page.keyboard.type('there')
      await expect(area).toHaveValue('Hi there')
      await axeClean(page)
      release()
      await expect(editor(page, 'next')).toBeFocused()
      await expect.poll(() => saved(page, 'next').textContent()).toBe('Hi there\n')
      await expect(held(page)).toHaveCount(0)
    })
  }

  test("held as the app starts, before its <main> exists: the textarea goes into <main> once it renders, keys kept", async ({ page }) => {
    const release = await holdEditor(page)
    await page.goto(`${NEXT_EDITOR}&start`)
    await page.keyboard.type('Early ')
    await expect(page.locator('main > [data-slot=rich-text-editor-held]')).toBeFocused()
    await axeClean(page, ['region'])
    await expect(page.locator('[data-fixture="next"] [data-slot=rich-text-editor-held]')).toBeFocused()
    await page.keyboard.type('words')
    release()
    await expect(editor(page, 'next')).toBeFocused()
    await expect.poll(() => saved(page, 'next').textContent()).toBe('Early words\n')
    await expect(page.getByTestId('page-keys')).toHaveText('0')
  })

  test("the editor's own held textarea, with no hold before it, is in its field and passes axe", async ({ page }) => {
    const release = await holdEditor(page)
    await page.goto(NEXT_EDITOR)
    await page.getByRole('button', { name: 'Open Note' }).click()
    const area = page.locator('[data-fixture="next"] [data-slot=rich-text-editor-held]')
    await expect(area).toBeFocused()
    await page.keyboard.type('Own')
    await axeClean(page)
    release()
    await expect.poll(() => saved(page, 'next').textContent()).toBe('Own\n')
  })

  // A paste as the keyboard's would arrive: a paste event on what has focus.
  const paste = (page: Page, text: string, html?: string) =>
    page.evaluate(
      ([text, html]) => {
        const data = new DataTransfer()
        data.setData('text/plain', text)
        if (html) data.setData('text/html', html)
        document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
      },
      [text, html] as const,
    )

  for (const open of ['New Note', 'Open Note']) {
    test(`a paste while the editor's code loads goes in once it's up, as a paste, in order with the keys (${open})`, async ({ page }) => {
      const release = await holdEditor(page)
      await page.goto(NEXT_EDITOR)
      await page.getByRole('button', { name: open, exact: true }).click()
      if (open === 'Open Note') await expect(page.locator('[data-fixture="next"] [data-slot=rich-text-editor-held]')).toBeFocused()
      await page.keyboard.type('A ')
      // Plain text is read as Markdown, as a paste into the editor is.
      await paste(page, '**plain** text')
      await page.keyboard.type(' B ')
      // HTML by the editor's rules: its markup kept, its script not.
      await paste(page, 'web words', '<b>web</b> <span onclick="alert(1)">words</span><script>alert(2)</script>')
      await page.keyboard.type(' C')
      // eslint-disable-next-line no-restricted-properties -- the editor's code held loading a while, with keys typed meanwhile
      await page.waitForTimeout(700)
      release()
      const box = editor(page, 'next')
      await expect(box).toBeFocused()
      await expect.poll(() => saved(page, 'next').textContent()).toBe('A **plain** text B **web** words C\n')
      await expect(box.locator('[onclick], script')).toHaveCount(0)
      await expect(page.getByTestId('page-keys')).toHaveText('0')
    })
  }

  test('a held paste deleted before the editor is up is dropped', async ({ page }) => {
    const release = await holdEditor(page)
    await page.goto(NEXT_EDITOR)
    await page.getByRole('button', { name: 'New Note', exact: true }).click()
    await page.keyboard.type('Keep ')
    await paste(page, 'gone')
    await page.keyboard.press('Backspace')
    await page.keyboard.type('this')
    // eslint-disable-next-line no-restricted-properties -- the editor's code held loading a while, with keys typed meanwhile
    await page.waitForTimeout(700)
    release()
    await expect.poll(() => saved(page, 'next').textContent()).toBe('Keep this\n')
  })
})

// `autoFocus="end"` (app/RichTextEditor AutoFocusEnd, AutoFocusFoldedEnd).
test.describe('caret at the end', () => {
  test('the caret goes after the last words, in view, though a divider ends the note; opening saves nothing', async ({ page }) => {
    await page.goto('http://localhost:6180/story.html?id=app-richtexteditor--auto-focus-end')
    const box = editor(page, 'ending')
    await expect(box).toBeFocused()
    await expect(box.locator('p').filter({ hasText: 'Last words.' })).toBeInViewport()
    await afterPause(page)
    await expect(page.getByTestId('changes-ending')).toHaveText('0')
    await page.keyboard.type(' More')
    await expect.poll(() => saved(page, 'ending').textContent()).toMatch(/Paragraph 40 of the note\.\n\nLast words\. More\n\n---\n$/)
  })

  test('a note ending in a folded section: the caret at the end of its heading, the section left folded as it opens', async ({ page }) => {
    await page.goto('http://localhost:6180/story.html?id=app-richtexteditor--auto-focus-folded-end')
    const box = editor(page, 'foldedEnding')
    await expect(box).toBeFocused()
    await expect(box.getByText('Folded words.')).toBeHidden()
    await afterPause(page)
    await expect(page.getByTestId('changes-foldedEnding')).toHaveText('0')
    await page.keyboard.type(' soon')
    // Typed into the heading, which, renamed, is a heading not yet folded.
    await expect.poll(() => saved(page, 'foldedEnding').textContent()).toBe('Intro words.\n\n## Later soon {toggle="true"}\n\nFolded words.\n')
  })
})

// `tabStaysInText` (app/RichTextEditor TabStays): a laptop's keys.
test.describe('Tab stays in the text', () => {
  test.skip(({ isMobile }) => isMobile, "a laptop's Tab key")
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6180/story.html?id=app-richtexteditor--tab-stays')
    await expect(editor(page, 'page')).toBeVisible()
  })
  const hint = (page: Page) => page.locator('[data-fixture="page"] [data-slot=rich-text-editor-tab-hint]')

  test('Tab on a plain line changes nothing and stays; the way out is told, then shown', async ({ page }) => {
    const box = editor(page, 'page')
    // Told before any Tab: through the field's description.
    await expect(hint(page)).toHaveText(/Esc, then Tab/)
    const hintId = (await hint(page).getAttribute('id'))!
    expect((await box.getAttribute('aria-describedby'))!.split(' ')).toContain(hintId)
    await expect(hint(page)).toHaveClass(/sr-only/)
    await box.locator('p').first().click()
    await pastFocus(page)
    await page.keyboard.press('End')
    await page.keyboard.press('Tab')
    await expect(box).toBeFocused()
    await expect(hint(page)).not.toHaveClass(/sr-only/)
    await expect(hint(page)).toBeVisible()
    // The words shown pass axe (contrast included), in both themes.
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme })
      const results = await new AxeBuilder({ page }).include('[data-fixture="page"]').analyze()
      expect(results.violations).toEqual([])
    }
    await page.emulateMedia({ colorScheme: 'light' })
    await page.keyboard.press('Shift+Tab')
    await expect(box).toBeFocused()
    await page.keyboard.type('!')
    await expect.poll(() => saved(page, 'page').textContent()).toBe('First line.!\n\n- An item\n- Another\n')
  })

  test('in a list, Tab still indents', async ({ page }) => {
    const box = editor(page, 'page')
    await box.locator('li').nth(1).click()
    await page.keyboard.press('Tab')
    await expect(box).toBeFocused()
    await expect.poll(() => saved(page, 'page').textContent()).toBe('First line.\n\n- An item\n  - Another\n')
  })

  test('Esc, then Tab, moves on; Esc, then Shift+Tab, back; another key between keeps Tab in the text', async ({ page }) => {
    const box = editor(page, 'page')
    await box.locator('p').first().click()
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Tab')
    await expect(box).toBeFocused()

    await page.keyboard.press('Escape')
    await page.keyboard.press('Tab')
    await expect(box).not.toBeFocused()

    // Clicked again apart from a double-click, which would select a word.
    await pastDoubleClick(page)
    await box.locator('p').first().click()
    await page.keyboard.press('End')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByRole('button', { name: 'Before' })).toBeFocused()
  })

  test('Alt+F10 still reaches the tools', async ({ page }) => {
    const box = editor(page, 'page')
    await box.locator('p').first().click()
    await page.keyboard.press('Alt+F10')
    await expect(box).not.toBeFocused()
    await expect(page.locator('[data-fixture="page"] button:focus')).toHaveCount(1)
  })
})

// Spaces at a line's start (app/RichTextEditor Spaces): Markdown holds no
// indent, so they're left out of what's saved, never written as `&#x20;`.
test.describe('spaces', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6180/story.html?id=app-richtexteditor--spaces')
    await expect(editor(page, 'escaped')).toBeVisible()
  })

  test("a paragraph's leading spaces are left out, and a line's after a break", async ({ page }) => {
    await caretAtEnd(page, 'paragraph')
    await page.keyboard.press('Enter')
    await page.keyboard.type('  indented')
    await expect.poll(() => saved(page, 'paragraph').textContent()).toBe('First words.\n\nindented\n')
    await page.keyboard.press('Shift+Enter')
    await page.keyboard.type('  after a break')
    await expect.poll(() => saved(page, 'paragraph').textContent()).toBe('First words.\n\nindented\\\nafter a break\n')
  })

  test("a heading's spaces at either end are left out", async ({ page }) => {
    const box = editor(page, 'heading')
    await box.locator('h3').click()
    await pastFocus(page)
    await page.keyboard.press('End')
    await page.keyboard.type('s  ')
    await page.keyboard.press('Home')
    await page.keyboard.type('  ')
    await expect.poll(() => saved(page, 'heading').textContent()).toBe('## Titles\n\nUnder it.\n')
  })

  test('inline code keeps its own spaces', async ({ page }) => {
    await caretAtEnd(page, 'code')
    await page.keyboard.type(' Edited')
    await expect.poll(() => saved(page, 'code').textContent()).toBe('`  spaced` code first. Edited\n')
  })

  test('a note that already holds an escaped space still saves, keeping it where it is untouched', async ({ page }) => {
    await caretAtEnd(page, 'escaped')
    await page.keyboard.type(' Edited')
    await expect.poll(() => saved(page, 'escaped').textContent()).toBe('&#x20; escaped start.\n\nSecond. Edited\n')
    const box = editor(page, 'escaped')
    await box.locator('p').first().click()
    await pastFocus(page)
    await page.keyboard.press('End')
    await page.keyboard.type(' Too')
    await expect.poll(() => saved(page, 'escaped').textContent()).toBe('escaped start. Too\n\nSecond. Edited\n')
  })
})

// `focusKey` (app/RichTextEditor FocusAgain): a note kept mounted behind
// another tab comes back to the front and is focused again, the caret
// where it was as focus arrives.
test.describe('focus again', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6180/story.html?id=app-richtexteditor--focus-again')
    await expect(editor(page, 'tabNote')).toBeVisible()
  })

  // The caret left at the end of the first line, then the note sent behind.
  async function leaveCaret(page: Page) {
    const box = editor(page, 'tabNote')
    await box.locator('p').first().click()
    await pastFocus(page)
    await page.keyboard.press('End')
    await page.getByRole('button', { name: 'Show Other' }).click()
    await expect(box).toBeHidden()
    // Typing in the other tab takes the page's selection with it.
    await page.getByRole('textbox', { name: 'Other field' }).fill('Elsewhere')
  }

  // Where the selection is as a click on `button` is done with, React's
  // render included and before any timer: the editor puts its own caret
  // back from a timer, a millisecond or so after the page's focus.
  const caretAfter = (page: Page, button: string) =>
    page.evaluate(async (name) => {
      const target = [...document.querySelectorAll('button')].find((one) => one.textContent === name)!
      target.click()
      await Promise.resolve()
      const selection = window.getSelection()!
      return { text: selection.anchorNode?.textContent ?? '', offset: selection.anchorOffset, focused: document.activeElement?.getAttribute('contenteditable') }
    }, button)

  test('a key typed at once lands where the caret was', async ({ page }) => {
    await leaveCaret(page)
    await page.getByRole('button', { name: 'Show Note', exact: true }).click()
    await page.keyboard.type(' X')
    await expect.poll(() => saved(page, 'tabNote').textContent()).toBe('First line here. X\n\nSecond line.\n')
  })

  test('the caret is back in the same task; focusing the element itself leaves it at the start a moment', async ({ page }) => {
    await leaveCaret(page)
    expect(await caretAfter(page, 'Show Note')).toEqual({ text: 'First line here.', offset: 'First line here.'.length, focused: 'true' })
    // Negative control: the page's own focus, the caret not yet put back.
    await page.getByRole('button', { name: 'Show Other' }).click()
    await page.getByRole('textbox', { name: 'Other field' }).click()
    const pageFocus = await caretAfter(page, 'Show Note, Page Focus')
    expect(pageFocus.focused).toBe('true')
    expect(pageFocus.offset).not.toBe('First line here.'.length)
  })
})

// The Image and Full Screen buttons left off (`imageButton={false}`,
// `fullScreenButton={false}`), on the ButtonsLeftOff story: no button for
// either on any toolbar, while `upload` still takes a paste, a drop and
// "/image". "note" is a notes app's page (inline, floating toolbar only).
const BUTTONS_LEFT_OFF = 'http://localhost:6180/story.html?id=app-richtexteditor--buttons-left-off'

test.describe('buttons left off', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BUTTONS_LEFT_OFF)
    await expect(editor(page, 'note')).toBeVisible()
  })
  const note = (page: Page) => page.locator('[data-fixture="note"]')

  test('a paste and a drop still upload', async ({ page }) => {
    await caretAtEnd(page, 'note')
    await pasteFiles(page, 'note', [photo('pasted.png')])
    await expect(editor(page, 'note').locator('img[src^="blob:"]')).toHaveCount(1)
    await dropFiles(page, 'note', [photo('dropped.png')])
    await expect(editor(page, 'note').locator('img[src^="blob:"]')).toHaveCount(2)
    await afterPause(page)
    expect((await saved(page, 'note').textContent())!.match(/!\[\]\(blob:/g)).toHaveLength(2)
  })

  test('"/image" still picks pictures, which go in where the "/" was', async ({ page }) => {
    // Playwright turns on catching the file picker when the first
    // 'filechooser' listener is added, without waiting for the browser to
    // agree; a key pressed straight after can open the real picker
    // instead, which never reports. Listening a few awaits early is enough.
    const chooser = page.waitForEvent('filechooser')
    await editor(page, 'note').getByText('A note: paste, drop or /image.').click()
    await expect(editor(page, 'note')).toBeFocused()
    await pastFocus(page)
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    await page.keyboard.type('/image')
    await expect(page.getByRole('option', { name: 'Image' })).toBeVisible()
    await page.keyboard.press('Enter')
    const picker = await chooser
    await picker.setFiles([{ name: 'slash.png', mimeType: 'image/png', buffer: Buffer.from(pngBytes()) }])
    await expect(editor(page, 'note').locator('img[src^="blob:"]')).toHaveCount(1)
    await afterPause(page)
    await expect(saved(page, 'note')).toHaveText(/^A note: paste, drop or \/image\.\n\n!\[\]\(blob:[^)]+\)\n\n- An item\n- Another\n$/)
  })

  test.describe('on a laptop', () => {
    test.skip(({ isMobile }) => isMobile, "a laptop's toolbars: a phone's row is rich-text-phone.spec.ts")

    test('the note has no "Editor Tools" strip at all, and Alt+F10 leaves the caret in the text', async ({ page }) => {
      await caretAtEnd(page, 'note')
      await pastFocus(page)
      await expect(note(page).getByRole('toolbar')).toHaveCount(0)
      await expect(note(page).getByRole('button', { name: 'Image', exact: true })).toHaveCount(0)
      await expect(note(page).getByRole('button', { name: 'Full Screen', exact: true })).toHaveCount(0)
      await page.keyboard.press('Alt+F10')
      await expect(editor(page, 'note')).toBeFocused()
      await page.keyboard.type(' typed')
      await expect(saved(page, 'note')).toContainText('- Another typed')
    })

    test('on a narrow screen the strip keeps Outdent and Indent, and they work', async ({ page }) => {
      await page.setViewportSize({ width: 700, height: 800 })
      await page.goto(BUTTONS_LEFT_OFF)
      await editor(page, 'note').getByText('Another').click()
      const tools = note(page).getByRole('toolbar', { name: 'Editor Tools' })
      await expect(tools).toBeVisible()
      await expect(tools.getByRole('button')).toHaveCount(2)
      await tools.getByRole('button', { name: 'Indent', exact: true }).click()
      await expect(saved(page, 'note')).toContainText('- An item\n  - Another')
      await tools.getByRole('button', { name: 'Outdent', exact: true }).click()
      await expect(saved(page, 'note')).toContainText('- An item\n- Another')
      await expect(editor(page, 'note')).toBeFocused()
    })

    test('the fixed toolbar has neither button', async ({ page }) => {
      const toolbar = page.locator('[data-fixture="fixed"] [data-slot=rich-text-toolbar]')
      await expect(toolbar.getByRole('button', { name: 'Bold', exact: true })).toBeVisible()
      await expect(toolbar.getByRole('button', { name: 'Image', exact: true })).toHaveCount(0)
      await expect(toolbar.getByRole('button', { name: 'Full Screen', exact: true })).toHaveCount(0)
    })

    test('Full Screen alone on the strip, with no divider before it', async ({ page }) => {
      await caretAtEnd(page, 'noImage')
      const tools = page.locator('[data-fixture="noImage"]').getByRole('toolbar', { name: 'Editor Tools' })
      await expect(tools.getByRole('button')).toHaveCount(1)
      await expect(tools.getByRole('button', { name: 'Full Screen', exact: true })).toBeVisible()
      await expect(tools.locator('[data-slot=separator]')).toHaveCount(0)
    })
  })
})
