import AxeBuilder from './axe'
import type { Locator, Page } from '@playwright/test'
import { afterPause, focusSettled } from './editor-timing'
import { expect, test } from './test'

// Code blocks coloured by their language, in the real editor and in
// <Markdown> (src/lib/code-highlight.ts, rich-text-code-block.ts,
// code-block.tsx): a fence typed with its language colours as typed, the
// block's picker writes the fence's language (one step to undo), a block
// reads the same edited and read, and one with no language, or one not in
// the list, stays plain. A block whose line is wider than the text is a
// tab stop while read, and the picker is tapped on a phone (the phone
// project). Colours' contrast in every theme and palette:
// e2e/fixtures-visual.spec.ts (the Code stories). The unit tests:
// tests/code-languages.test.ts, code-highlight.test.ts,
// rich-text-code-block.test.ts, prose-table-scroll.test.ts.
const HARNESS = 'http://localhost:6180'
const CODE = `${HARNESS}/story.html?id=app-richtexteditor--code`

const editor = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true })
const saved = (page: Page, name: string) => page.getByTestId(`saved-${name}`)
// The editor's code blocks (its node view's frames), by the code they hold.
const block = (page: Page, name: string, code: string) => editor(page, name).locator('[data-slot=code-block]').filter({ hasText: code })
const picker = (frame: Locator) => frame.getByRole('combobox', { name: 'Code Language' })
// The language the picker shows.
const shown = (frame: Locator) => picker(frame).locator('[data-slot=select-value]')

// Each coloured run of a block, as its words and colour class.
async function colours(frame: Locator): Promise<[string, string][]> {
  return frame.locator('pre [class*="text-syntax-"]').evaluateAll((spans) =>
    spans.map((span) => [span.textContent ?? '', [...span.classList].find((name) => name.startsWith('text-syntax-')) ?? '']),
  )
}

async function caretAtEndOf(page: Page, frame: Locator) {
  await frame.locator('pre').click()
  await focusSettled(page)
  await page.keyboard.press('End')
}

test.describe('code blocks coloured by their language', () => {
  test.skip(({ isMobile }) => isMobile, 'a laptop: the picker by mouse and Shift+F10')

  test.beforeEach(async ({ page }) => {
    await page.goto(CODE)
    await expect(editor(page, 'Empty')).toBeVisible()
  })

  test('```python typed colours the block as it is typed, its picker naming it', async ({ page }) => {
    await editor(page, 'Empty').click()
    await page.keyboard.type('```python')
    await page.keyboard.press('Enter')
    await page.keyboard.type('def area(r):')
    await page.keyboard.press('Enter')
    await page.keyboard.type('    return 3.14 * r  # "pi"')
    // The caret stayed in the text throughout, the picker beside it.
    await expect(editor(page, 'Empty')).toBeFocused()
    const frame = block(page, 'Empty', 'def area')
    await expect(shown(frame)).toHaveText('Python')
    await expect.poll(() => colours(frame)).toEqual([
      ['def', 'text-syntax-keyword'],
      ['area', 'text-syntax-function'],
      ['return', 'text-syntax-keyword'],
      ['3.14', 'text-syntax-number'],
      ['# "pi"', 'text-syntax-comment'],
    ])
    await afterPause(page)
    await expect(saved(page, 'Empty')).toHaveText('```python\ndef area(r):\n    return 3.14 * r  # "pi"\n```\n')
  })

  test('Enter, Enter, Enter at a block’s end leaves it, the caret on a line under it, no blank lines left in the code', async ({ page }) => {
    const text = editor(page, 'Empty')
    await text.click()
    await page.keyboard.type('```sh')
    await page.keyboard.press('Enter')
    await page.keyboard.type('npm run dev')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Then open it.')
    await expect(text.locator('pre')).toHaveText('npm run dev')
    await expect(text.locator('> p')).toHaveText('Then open it.')
    await afterPause(page)
    await expect(saved(page, 'Empty')).toHaveText('```sh\nnpm run dev\n```\n\nThen open it.\n')
  })

  test('Ctrl+Z after leaving a block puts the blank lines back, the caret in the code', async ({ page }) => {
    const text = editor(page, 'Empty')
    await text.click()
    await page.keyboard.type('```sh')
    await page.keyboard.press('Enter')
    await page.keyboard.type('npm run dev')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await expect(text.locator('> p')).toHaveCount(1)
    await page.keyboard.press('ControlOrMeta+z')
    await expect(text.locator('> p')).toHaveCount(0)
    await afterPause(page)
    await expect(saved(page, 'Empty')).toHaveText('```sh\nnpm run dev\n\n\n```\n')
  })

  test('Enter twice at a block’s end is one blank line of code, the caret still in the block', async ({ page }) => {
    const text = editor(page, 'Empty')
    await text.click()
    await page.keyboard.type('```sh')
    await page.keyboard.press('Enter')
    await page.keyboard.type('ls')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.keyboard.type('pwd')
    await expect(text.locator('pre')).toHaveText('ls\n\npwd')
    await expect(text.locator('> p')).toHaveCount(0)
  })

  test('an alias typed (```ts) colours as its language and is saved as typed', async ({ page }) => {
    await editor(page, 'Empty').click()
    await page.keyboard.type('```ts ')
    await page.keyboard.type('const a = 1')
    const frame = block(page, 'Empty', 'const a')
    await expect(shown(frame)).toHaveText('TypeScript')
    await expect.poll(() => colours(frame)).toEqual([
      ['const', 'text-syntax-keyword'],
      ['1', 'text-syntax-number'],
    ])
    await afterPause(page)
    await expect(saved(page, 'Empty')).toHaveText('```ts\nconst a = 1\n```\n')
  })

  test('a language typed with capitals or symbols (```C#, ```Python) starts the block, saved as typed', async ({ page }) => {
    await editor(page, 'Empty').click()
    await page.keyboard.type('```C# ')
    await page.keyboard.type('var a = 1;')
    const sharp = block(page, 'Empty', 'var a')
    await expect(shown(sharp)).toHaveText('C#')
    await expect.poll(() => colours(sharp)).toEqual([
      ['var', 'text-syntax-keyword'],
      ['1', 'text-syntax-number'],
    ])
    // Out of the block, a second one by Enter.
    await page.keyboard.press('ArrowDown')
    await page.keyboard.type('```Python')
    await page.keyboard.press('Enter')
    await page.keyboard.type('pass')
    await expect(shown(block(page, 'Empty', 'pass'))).toHaveText('Python')
    await afterPause(page)
    await expect(saved(page, 'Empty')).toHaveText('```C#\nvar a = 1;\n```\n\n```Python\npass\n```\n')
  })

  test('the picker sets the language: the block colours, the fence says it, focus back in the text', async ({ page }) => {
    const frame = block(page, 'Code', 'width = 120')
    await expect(shown(frame)).toHaveText('Plain text')
    await expect.poll(() => colours(frame)).toEqual([])
    await picker(frame).click()
    await page.getByRole('option', { name: 'Python', exact: true }).click()
    await expect(shown(frame)).toHaveText('Python')
    await expect.poll(() => colours(frame)).toEqual([
      ['120', 'text-syntax-number'],
      ['# cm', 'text-syntax-comment'],
    ])
    await expect(editor(page, 'Code')).toBeFocused()
    await afterPause(page)
    await expect(saved(page, 'Code')).toContainText('```python\nwidth = 120  # cm\n```')
    // Plain text takes the language off again.
    await picker(frame).click()
    await page.getByRole('option', { name: 'Plain text', exact: true }).click()
    await expect.poll(() => colours(frame)).toEqual([])
    await afterPause(page)
    await expect(saved(page, 'Code')).toContainText('\n```\nwidth = 120  # cm\n```')
  })

  test('Shift+F10 in a block opens its picker; the keys pick, and the caret is where it was', async ({ page }) => {
    const frame = block(page, 'Code', 'width = 120')
    await caretAtEndOf(page, frame)
    await expect(picker(frame)).toHaveAttribute('aria-keyshortcuts', 'Shift+F10')
    await page.keyboard.press('Shift+F10')
    const list = page.getByRole('listbox')
    await expect(list).toBeVisible()
    await page.keyboard.type('YAML')
    await expect(page.getByRole('option', { name: 'YAML', exact: true })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(list).toHaveCount(0)
    await expect(shown(frame)).toHaveText('YAML')
    await expect(editor(page, 'Code')).toBeFocused()
    // Typing goes on at the caret, in the block.
    await page.keyboard.type('!')
    await afterPause(page)
    await expect(saved(page, 'Code')).toContainText('```yaml\nwidth = 120  # cm!\n```')
    // Esc closes it with nothing changed.
    await page.keyboard.press('Shift+F10')
    await expect(list).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(list).toHaveCount(0)
    await expect(shown(frame)).toHaveText('YAML')
    await expect(editor(page, 'Code')).toBeFocused()
  })

  test('undo takes a language change back, in one step', async ({ page }) => {
    const frame = block(page, 'Code', 'width = 120')
    await caretAtEndOf(page, frame)
    await page.keyboard.type('0')
    await picker(frame).click()
    await page.getByRole('option', { name: 'Python', exact: true }).click()
    await expect(editor(page, 'Code')).toBeFocused()
    await afterPause(page)
    await expect(saved(page, 'Code')).toContainText('```python\nwidth = 120  # cm0\n```')
    await page.keyboard.press('ControlOrMeta+z')
    await expect(shown(frame)).toHaveText('Plain text')
    await expect.poll(() => colours(frame)).toEqual([])
    await afterPause(page)
    // The typing before it is still there: a step of its own.
    await expect(saved(page, 'Code')).toContainText('\n```\nwidth = 120  # cm0\n```')
  })

  test('a language not in the list stays plain, its word kept and shown', async ({ page }) => {
    const frame = block(page, 'Code', '++[>+<-]')
    await expect(shown(frame)).toHaveText('brainfreeze')
    await expect.poll(() => colours(frame)).toEqual([])
    await picker(frame).click()
    await expect(page.getByRole('option', { name: 'brainfreeze', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    // Read, the same: plain, its word above it.
    const read = page.getByTestId('code-markdown').locator('[data-slot=code-block]').filter({ hasText: '++[>+<-]' })
    await expect(read.locator('[data-slot=code-language]')).toHaveText('brainfreeze')
    await expect(read.locator('[class*="text-syntax-"]')).toHaveCount(0)
    // Typed, too.
    await editor(page, 'Empty').click()
    await page.keyboard.type('```brainfreeze ')
    await page.keyboard.type('def f(): return 1')
    const typed = block(page, 'Empty', 'def f()')
    await expect(shown(typed)).toHaveText('brainfreeze')
    // eslint-disable-next-line no-restricted-properties -- checks no colours appear for an unknown language: nothing to wait on
    await page.waitForTimeout(300)
    expect(await colours(typed)).toEqual([])
  })

  test('<Markdown> and the read-only editor colour each block as the editor does', async ({ page }) => {
    const read = page.getByTestId('code-markdown')
    for (const code of ['def area', 'class Shelf', '.shelf', 'href=']) {
      await expect.poll(() => colours(block(page, 'Code', code))).not.toEqual([])
      const edited = await colours(block(page, 'Code', code))
      expect(await colours(read.locator('[data-slot=code-block]').filter({ hasText: code })), code).toEqual(edited)
      expect(await colours(block(page, 'Code, read-only', code)), code).toEqual(edited)
    }
    // Read-only, the language is a name, not a picker.
    const readOnly = block(page, 'Code, read-only', 'def area')
    await expect(picker(readOnly)).toHaveCount(0)
    await expect(readOnly.locator('[data-slot=code-language]')).toHaveText('Python')
    await expect(read.locator('[data-slot=code-block]').filter({ hasText: 'def area' }).locator('[data-slot=code-language]')).toHaveText('Python')
    // A plain block shows no name when read: its row holds the copy button alone.
    await expect(read.locator('[data-slot=code-block]').filter({ hasText: 'width = 120' }).locator('[data-slot=code-language]')).toHaveText('')
  })

  test('neither the picker nor the name is printed', async ({ page }) => {
    const frame = block(page, 'Code', 'def area')
    await expect(picker(frame)).toBeVisible()
    await page.emulateMedia({ media: 'print' })
    await expect(picker(frame)).toBeHidden()
    await expect(page.getByTestId('code-markdown').locator('[data-slot=code-language]').first()).toBeHidden()
    await expect(frame.locator('.text-syntax-keyword').first()).toBeVisible()
  })

  test('the picker is named, and the story has no axe violations', async ({ page }) => {
    await expect(block(page, 'Code', 'def area').locator('.text-syntax-keyword').first()).toBeVisible()
    const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
    expect(results.violations).toEqual([])
  })
})

// Each block's copy button (code-block.tsx CodeCopyButton): shown on hover
// or with the caret (focus) in the block, the code alone on the clipboard,
// a tick and "Copied" after; never printed, and a plain block keeps its
// height while it shows.
test.describe('a code block’s copy button', () => {
  test.skip(({ isMobile }) => isMobile, 'a laptop: hover and the keyboard')

  test.beforeEach(async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    // What the page writes, kept as it goes to the clipboard: the system's
    // clipboard is shared by every worker running at once.
    await page.addInitScript(() => {
      const write = navigator.clipboard.writeText.bind(navigator.clipboard)
      const copies: string[] = []
      ;(window as unknown as { copies: string[] }).copies = copies
      navigator.clipboard.writeText = (text: string) => write(text).then(() => void copies.push(text))
    })
    await page.goto(CODE)
    await expect(editor(page, 'Empty')).toBeVisible()
  })

  const copyButton = (frame: Locator) => frame.getByRole('button', { name: 'Copy Code' })
  const readBlock = (page: Page, code: string) => page.getByTestId('code-markdown').locator('[data-slot=code-block]').filter({ hasText: code })
  // The last text the page put on the clipboard.
  const clipboard = (page: Page) => page.evaluate(() => (window as unknown as { copies: string[] }).copies.at(-1) ?? '')

  test('read: hidden until the block is pointed at; a press copies the code alone, a tick and "Copied" after', async ({ page }) => {
    const frame = readBlock(page, 'def area')
    await expect(copyButton(frame)).toHaveCSS('opacity', '0')
    await frame.hover()
    await expect(copyButton(frame)).toHaveCSS('opacity', '1')
    await copyButton(frame).click()
    await expect(frame.getByRole('status')).toHaveText('Copied')
    await expect(copyButton(frame).locator('svg.lucide-check')).toBeVisible()
    await expect.poll(() => clipboard(page)).not.toBe('')
    const copied = await clipboard(page)
    expect(copied.startsWith('# Area of a circle\ndef area(r):')).toBe(true)
    expect(copied).not.toContain('```')
    expect(copied).not.toMatch(/^python/)
    // The tick goes back after a moment.
    await expect(frame.getByRole('status')).toHaveText('', { timeout: 4000 })
  })

  test('read: a tab stop, shown while it has focus', async ({ page }) => {
    const frame = readBlock(page, 'width = 120')
    await copyButton(frame).focus()
    await expect(copyButton(frame)).toBeFocused()
    await expect(copyButton(frame)).toHaveCSS('opacity', '1')
    await page.keyboard.press('Enter')
    await expect.poll(() => clipboard(page)).toBe('width = 120  # cm')
  })

  test('a block with no language keeps its height while the button shows', async ({ page }) => {
    const frame = readBlock(page, 'width = 120')
    const before = (await frame.boundingBox())?.height
    await frame.hover()
    await expect(copyButton(frame)).toHaveCSS('opacity', '1')
    expect((await frame.boundingBox())?.height).toBe(before)
    // And as tall as a block of one line with no button would be: the code's padding and its line.
    const pre = await frame.locator('pre').boundingBox()
    expect(pre?.height).toBe(before)
  })

  test('edited: shown with the caret in the block, out of the tab order; a press copies and keeps the caret', async ({ page }) => {
    const frame = block(page, 'Code', 'def area')
    await expect(copyButton(frame)).toHaveAttribute('tabindex', '-1')
    await caretAtEndOf(page, frame)
    await page.mouse.move(0, 0)
    await expect(copyButton(frame)).toHaveCSS('opacity', '1')
    await copyButton(frame).click()
    await expect(frame.getByRole('status')).toHaveText('Copied')
    await expect.poll(() => clipboard(page)).toMatch(/^# Area of a circle\ndef area\(r\):/)
    // The caret stayed where it was: typing goes on in the block.
    await expect(editor(page, 'Code')).toBeFocused()
    await page.keyboard.type('X')
    await expect(frame.locator('pre')).toContainText('X')
  })

  test('the read-only editor’s button is a tab stop, as <Markdown>’s is', async ({ page }) => {
    await expect(copyButton(block(page, 'Code, read-only', 'def area'))).not.toHaveAttribute('tabindex', '-1')
  })

  test('never printed', async ({ page }) => {
    const frame = readBlock(page, 'def area')
    await frame.hover()
    await expect(copyButton(frame)).toBeVisible()
    await page.emulateMedia({ media: 'print' })
    await expect(copyButton(frame)).toBeHidden()
    await expect(copyButton(block(page, 'Code', 'def area'))).toBeHidden()
  })
})

test.describe('a code block’s copy button on a phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'the phone project only')

  test('shows without hover', async ({ page }) => {
    await page.goto(CODE)
    const frame = page.getByTestId('code-markdown').locator('[data-slot=code-block]').filter({ hasText: 'def area' })
    await expect(frame.getByRole('button', { name: 'Copy Code' })).toHaveCSS('opacity', '1')
  })
})

// Text with no code, or code with no language, never loads the grammars.
test('the grammars load only for a block with a language', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (request) => {
    if (/code-highlight-grammars/.test(request.url())) asked.push(request.url())
  })
  // The Default stories: a plain fence, edited and read.
  await page.goto(`${HARNESS}/story.html?id=app-richtexteditor--default`)
  await expect(editor(page, 'Notes')).toBeVisible()
  await expect(editor(page, 'Notes').locator('[data-slot=code-block]')).toHaveCount(1)
  await page.goto(`${HARNESS}/story.html?id=app-markdown--default`)
  await expect(page.locator('[data-slot=code-block]')).toHaveCount(1)
  // eslint-disable-next-line no-restricted-properties -- checks no grammar is asked for: nothing to wait on
  await page.waitForTimeout(500)
  expect(asked).toEqual([])
  await page.goto(CODE)
  await expect(editor(page, 'Code').locator('.text-syntax-keyword').first()).toBeVisible()
  expect(asked.length).toBeGreaterThan(0)
})

// A line wider than the text: read in <Markdown>, the block scrolls
// sideways, and only while it does it's a tab stop and a region named for
// its language and first line, which the arrow keys scroll
// (code-block.tsx, prose-table-scroll.ts). A block that fits is no stop.
test.describe('a wide code block, read', () => {
  test.skip(({ isMobile }) => isMobile, 'a laptop: Tab and the arrow keys')

  const read = (page: Page) => page.getByTestId('code-markdown')
  const readBlock = (page: Page, code: string) => read(page).locator('[data-slot=code-block]').filter({ hasText: code }).locator('pre')

  test.beforeEach(async ({ page }) => {
    await page.goto(CODE)
    await expect(read(page).locator('.text-syntax-keyword').first()).toBeVisible()
  })

  test('Tab reaches the block that overflows, past the ones that fit, and the arrow keys scroll it', async ({ page }) => {
    const wide = readBlock(page, 'curl -fsSL')
    await expect(wide).toHaveAttribute('tabindex', '0')
    await expect(read(page).getByRole('region', { name: 'Bash code, scrolls sideways: curl -fsSL https://example.com/shelves/i…', exact: true })).toBeVisible()
    // The blocks that fit: no stop, no region.
    for (const code of ['def area', 'class Shelf', '.shelf', 'href=', 'width = 120', '++[>+<-]']) {
      await expect(readBlock(page, code), code).not.toHaveAttribute('tabindex')
      await expect(readBlock(page, code), code).not.toHaveAttribute('role')
    }
    // From the words above the blocks, the stops are the copy buttons, then the wide block's code after its own.
    await read(page).getByText('Code, as read').click()
    for (let stop = 0; stop < 5; stop++) {
      await page.keyboard.press('Tab')
      await expect(page.locator(':focus')).toHaveAccessibleName('Copy Code')
    }
    await page.keyboard.press('Tab')
    await expect(wide).toBeFocused()
    expect(await wide.evaluate((pre) => pre.scrollLeft)).toBe(0)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => wide.evaluate((pre) => pre.scrollLeft)).toBeGreaterThan(0)
  })

  test('read-only in the editor, the same; edited, the caret scrolls it and it is no stop', async ({ page }) => {
    const readOnly = block(page, 'Code, read-only', 'wget -qO-').locator('pre')
    await expect(readOnly).toHaveAttribute('tabindex', '0')
    await expect(readOnly).toHaveAttribute('role', 'region')
    await expect(readOnly).toHaveAttribute('aria-label', 'Bash code, scrolls sideways: wget -qO- https://example.com/shelves/in…')
    await expect(block(page, 'Code, read-only', 'def area').locator('pre')).not.toHaveAttribute('tabindex')
    await readOnly.focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => readOnly.evaluate((pre) => pre.scrollLeft)).toBeGreaterThan(0)
    // Edited: part of the text (axe reads it as reachable), no stop, no region.
    const edited = block(page, 'Code', 'curl -fsSL').locator('pre')
    await expect(edited).toHaveAttribute('contenteditable', 'true')
    await expect(edited).not.toHaveAttribute('tabindex')
    await expect(edited).not.toHaveAttribute('role')
    // The caret at the line's end scrolls it there.
    await edited.click()
    await page.keyboard.press('End')
    await expect.poll(() => edited.evaluate((pre) => pre.scrollLeft)).toBeGreaterThan(0)
  })

  test('a block made wide enough to fit takes its stop off', async ({ page }) => {
    const wide = readBlock(page, 'curl -fsSL')
    await expect(wide).toHaveAttribute('tabindex', '0')
    await read(page).evaluate((box) => {
      ;(box as HTMLElement).style.width = '2000px'
      box.closest<HTMLElement>('.grid')!.style.maxWidth = 'none'
    })
    await expect(wide).not.toHaveAttribute('tabindex')
    await expect(wide).not.toHaveAttribute('role')
    await expect(wide).not.toHaveAttribute('aria-label')
  })

  test('the wide block has no axe violations', async ({ page }) => {
    await expect(readBlock(page, 'curl -fsSL')).toHaveAttribute('tabindex', '0')
    const results = await new AxeBuilder({ page }).include('[data-testid=code-markdown]').analyze()
    expect(results.violations).toEqual([])
  })
})

// The language picker on a phone (the phone project, a touch screen): the
// picker takes a 40px tap, its list fits above the keyboard's row, its
// items take a finger, and one tapped writes the fence.
test.describe('the code language picker on a phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'the phone project only')

  // The floor for anything tapped.
  const TAP = 40
  const bar = (page: Page) => page.locator('[data-slot=rich-text-keyboard-bar]').getByRole('toolbar', { name: 'Formatting' })

  // The square a tap lands in: the element's own box, or its `::before`
  // (the invisible area round a small control), whichever is bigger.
  async function tapArea(target: Locator): Promise<{ width: number; height: number }> {
    return target.evaluate((element) => {
      const own = element.getBoundingClientRect()
      const before = getComputedStyle(element, '::before')
      const drawn = before.content !== 'none' && before.position === 'absolute'
      return { width: Math.max(own.width, drawn ? parseFloat(before.width) : 0), height: Math.max(own.height, drawn ? parseFloat(before.height) : 0) }
    })
  }

  test('```python typed, then a language tapped in its picker: the fence says it, the list on screen', async ({ page }) => {
    await page.goto(CODE)
    // A keyboard's worth of the window gone.
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 520 })
    await editor(page, 'Empty').tap()
    await expect(editor(page, 'Empty')).toBeFocused()
    await page.keyboard.type('```python ')
    await page.keyboard.type('x = 1')
    const frame = block(page, 'Empty', 'x = 1')
    await expect(shown(frame)).toHaveText('Python')
    const trigger = picker(frame)
    const area = await tapArea(trigger)
    expect(area.width).toBeGreaterThanOrEqual(TAP)
    expect(area.height).toBeGreaterThanOrEqual(TAP)

    await trigger.tap()
    const list = page.getByRole('listbox')
    await expect(list).toBeVisible()
    // The list's box (it scrolls the options) is on screen, above the
    // keyboard's row while that shows.
    const popup = page.locator('[data-slot=select-content]')
    await expect.poll(async () => {
      const box = (await popup.boundingBox())!
      const viewport = page.viewportSize()!
      const row = await bar(page).boundingBox()
      const bottom = row ? row.y : viewport.height
      return box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= bottom
    }).toBe(true)
    // Its items take a finger.
    const yaml = list.getByRole('option', { name: 'YAML', exact: true })
    await yaml.scrollIntoViewIfNeeded()
    expect((await yaml.boundingBox())!.height).toBeGreaterThanOrEqual(TAP)
    await yaml.tap()
    await expect(list).toHaveCount(0)
    await expect(shown(frame)).toHaveText('YAML')
    await afterPause(page)
    await expect(saved(page, 'Empty')).toHaveText('```yaml\nx = 1\n```\n')
  })
})
