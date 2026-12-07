import AxeBuilder from './axe'
import { expect, test, type Locator, type Page } from '@playwright/test'

// Code blocks coloured by their language, in the real editor and in
// <Markdown> (src/lib/code-highlight.ts, rich-text-code-block.ts,
// code-block.tsx): a fence typed with its language colours as typed, the
// block's picker writes the fence's language (one step to undo), a block
// reads the same edited and read, and one with no language, or one not in
// the list, stays plain. Colours' contrast in every theme and palette:
// e2e/fixtures-visual.spec.ts (the Code stories). The unit tests:
// tests/code-languages.test.ts, code-highlight.test.ts,
// rich-text-code-block.test.ts.
const HARNESS = 'http://localhost:6180'
const CODE = `${HARNESS}/story.html?id=app-richtexteditor--code`

// RichTextEditor reports an edit a pause after typing stops (300 ms).
const afterPause = (page: Page) => page.waitForTimeout(400)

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
  await page.waitForTimeout(300)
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
    // A plain block shows no name when read.
    await expect(read.locator('[data-slot=code-block]').filter({ hasText: 'width = 120' }).locator('[data-slot=code-language]')).toHaveCount(0)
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
  await page.waitForTimeout(500)
  expect(asked).toEqual([])
  await page.goto(CODE)
  await expect(editor(page, 'Code').locator('.text-syntax-keyword').first()).toBeVisible()
  expect(asked.length).toBeGreaterThan(0)
})
