import AxeBuilder from './axe'
import { expect, test, type Page } from '@playwright/test'

// Notes edited where they're read, on the RichTextEditor Inline
// story: `editInPlace`'s `inline` over RichTextEditor's `inline` and
// `toolbar="floating"`. Notes holds "Pack the **shared** shelves first."
// and "Then the desks."; Next steps is empty. Each save takes 300ms.
const INLINE = 'http://localhost:6180/story.html?id=app-richtexteditor--inline'

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const notes = (page: Page) => region(page, 'Notes').getByRole('textbox', { name: 'Notes' })
const floating = (page: Page) => page.getByRole('toolbar', { name: 'Format Selection' })
const menu = (page: Page) => page.getByRole('listbox', { name: 'Blocks' })

async function openInline(page: Page, theme?: 'light' | 'dark') {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(theme ? `${INLINE}&theme=${theme}` : INLINE)
  await expect(notes(page)).toBeVisible()
}

// The caret at the end of the notes. ProseMirror settles the selection a
// moment after it takes focus, so focus settles first.
async function caretAtEnd(page: Page) {
  await notes(page).locator('p').last().click()
  await expect(notes(page)).toBeFocused()
  await page.waitForTimeout(100)
  await page.keyboard.press('ControlOrMeta+End')
}

// Selects "Pack", the first word, with a double click on it.
async function pickWord(page: Page) {
  await notes(page).locator('p').first().dblclick({ position: { x: 8, y: 8 } })
  await page.waitForTimeout(100)
}

test.describe('rich text edited inline', () => {
  test('at rest the notes are the editor, drawn as the text: no box, no pencil, no fixed toolbar', async ({ page }) => {
    await openInline(page)
    await expect(page.getByRole('button', { name: 'Edit Notes' })).toHaveCount(0)
    await expect(page.getByRole('toolbar')).toHaveCount(0)
    const field = region(page, 'Notes').locator('[data-slot="rich-text-editor"]')
    const look = await field.evaluate((element) => {
      const style = getComputedStyle(element)
      const text = element.querySelector('.ProseMirror')!.parentElement!
      return { border: style.borderTopWidth, radius: style.borderTopLeftRadius, padding: getComputedStyle(text).paddingLeft }
    })
    expect(look).toEqual({ border: '0px', radius: '0px', padding: '0px' })
    // The text starts where the section's own text does.
    const heading = (await region(page, 'Notes').getByRole('heading', { name: 'Notes' }).boundingBox())!
    const text = (await notes(page).locator('p').first().boundingBox())!
    expect(Math.abs(text.x - heading.x)).toBeLessThan(1)
  })

  test('an empty one shows the placeholder, not "Not set"', async ({ page }) => {
    await openInline(page)
    const next = region(page, 'Next steps')
    await expect(next.getByRole('textbox', { name: 'Next steps' })).toHaveAttribute(
      'aria-placeholder',
      'Write something, or type / for blocks',
    )
    await expect(next.locator('p[data-placeholder="Write something, or type / for blocks"]')).toBeVisible()
    await expect(next.getByText('Not set')).toHaveCount(0)
  })

  test('typing straight into the shown text saves it, with no click to open', async ({ page }) => {
    await openInline(page)
    await caretAtEnd(page)
    await page.keyboard.type(' And chairs.')
    await expect(region(page, 'Notes').getByRole('status', { name: 'Save Status' })).toHaveText('Saved', { timeout: 5000 })
    await expect(page.getByTestId('saved-notes')).toHaveText('Pack the **shared** shelves first.\n\nThen the desks. And chairs.\n')
    await expect(page.getByTestId('saves')).toHaveText('1')
    await expect(notes(page)).toBeFocused()
  })

  test('a typed address is a link: a click puts the caret in it, Ctrl/Cmd+click opens it in a new tab', async ({ page, context }) => {
    await context.route('https://example.com/**', (route) => route.fulfill({ body: 'opened' }))
    await openInline(page)
    await caretAtEnd(page)
    await page.keyboard.type(' See https://example.com/plan here.')
    const link = notes(page).getByRole('link', { name: 'https://example.com/plan' })
    await expect(link).toHaveAttribute('href', 'https://example.com/plan')
    let popups = 0
    page.on('popup', () => popups++)
    await link.click()
    await page.waitForTimeout(300)
    expect(popups).toBe(0)
    await expect(notes(page)).toBeFocused()
    const opened = context.waitForEvent('page')
    await link.click({ modifiers: ['ControlOrMeta'] })
    const tab = await opened
    await tab.waitForLoadState()
    expect(tab.url()).toBe('https://example.com/plan')
    expect(page.url()).toBe(INLINE)
    await expect(page.getByTestId('saved-notes')).toContainText('Then the desks. See <https://example.com/plan> here.', { timeout: 5000 })
  })

  test('a selection shows the floating toolbar, which formats it; Alt+F10 reaches it', async ({ page, isMobile }) => {
    test.skip(isMobile, "a laptop's floating toolbar: a phone has the bar pinned to its keyboard (rich-text-phone.spec.ts)")
    await openInline(page)
    await expect(floating(page)).toHaveCount(0)
    await pickWord(page)
    await expect(floating(page)).toBeVisible()
    await expect(notes(page)).toHaveAttribute('aria-keyshortcuts', 'Alt+F10')
    await page.keyboard.press('Alt+F10')
    await expect(floating(page).getByRole('button', { name: 'Bold', exact: true })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('saved-notes')).toContainText('**Pack** the **shared** shelves first.', { timeout: 5000 })
    // Still no bar above the text.
    await expect(page.getByRole('toolbar', { name: 'Formatting' })).toHaveCount(0)
  })

  test('"/" at a line\'s start opens the blocks menu; a pick turns the line into one', async ({ page }) => {
    await openInline(page)
    await caretAtEnd(page)
    await page.keyboard.press('Enter')
    await page.keyboard.type('/')
    await expect(menu(page)).toBeVisible()
    await page.keyboard.type('h2')
    await page.keyboard.press('Enter')
    await expect(menu(page)).toHaveCount(0)
    await page.keyboard.type('Later')
    await expect(page.getByTestId('saved-notes')).toContainText('Then the desks.\n\n## Later', { timeout: 5000 })
  })

  // A section's card clips what overflows it (`overflow-hidden`): a menu
  // opened on the note's last line once showed only its first item, so
  // Toggle Heading 2 and 3 looked missing. Each item is the element on top
  // at its own centre, so none is cut off.
  test('on the last line of a note every item of the menu shows, none cut off by the card', async ({ page }) => {
    await openInline(page)
    await caretAtEnd(page)
    await page.keyboard.press('Enter')
    await page.keyboard.type('/toggle')
    const options = menu(page).getByRole('option')
    await expect(options).toHaveText(['Toggle Heading 1', 'Toggle Heading 2', 'Toggle Heading 3'])
    const covered = await options.evaluateAll((items) =>
      items
        .filter((item) => {
          const box = item.getBoundingClientRect()
          return !item.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
        })
        .map((item) => item.textContent),
    )
    expect(covered).toEqual([])
    await options.nth(1).click()
    await page.keyboard.type('Later')
    await expect(page.getByTestId('saved-notes')).toContainText('## Later {toggle="true"}', { timeout: 5000 })
  })

  test('leaving the page saves first and goes on, with no prompt', async ({ page }) => {
    await openInline(page)
    await caretAtEnd(page)
    await page.keyboard.type(' And chairs.')
    await page.getByRole('link', { name: 'Projects' }).click()
    await expect(page.getByText('Projects', { exact: true })).toBeVisible({ timeout: 5000 })
    await expect(page.getByRole('dialog', { name: 'Discard your changes?' })).toHaveCount(0)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`at rest, empty, and with the floating toolbar and the menu, zero axe violations (${theme})`, async ({ page, isMobile }) => {
      test.skip(isMobile, "a laptop's floating toolbar: the phone's bar is checked in rich-text-phone.spec.ts")
      await openInline(page, theme)
      const axe = () => new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect((await axe()).violations).toEqual([])
      await pickWord(page)
      await expect(floating(page)).toBeVisible()
      expect((await axe()).violations).toEqual([])
      await caretAtEnd(page)
      await page.keyboard.press('Enter')
      await page.keyboard.type('/')
      await expect(menu(page)).toBeVisible()
      expect((await axe()).violations).toEqual([])
    })
  }
})

// The tools strip a floating-toolbar field carries while it has focus:
// Full screen, and Indent and Outdent on a phone (rich-text-tools-bar.tsx).
test.describe('the tools strip', () => {
  test.skip(({ isMobile }) => isMobile, 'a laptop: a phone has the bar pinned to its keyboard (rich-text-phone.spec.ts)')
  const tools = (page: Page) => page.getByRole('toolbar', { name: 'Editor Tools' })

  // No `upload` here, so no Image (rich-text-editor.spec.ts has it).
  test('only while the field has focus: Full screen, and no Indent with a mouse', async ({ page }) => {
    await openInline(page)
    await expect(tools(page)).toHaveCount(0)
    await caretAtEnd(page)
    await expect(tools(page)).toBeVisible()
    await expect(tools(page).getByRole('button')).toHaveCount(1)
    await expect(tools(page).getByRole('button', { name: 'Full Screen' })).toBeVisible()
    await notes(page).blur()
    await page.mouse.click(5, 5)
    await expect(tools(page)).toHaveCount(0)
  })

  test('Full screen fills the window, keeps the text, and Esc leaves', async ({ page }) => {
    await openInline(page)
    await caretAtEnd(page)
    await tools(page).getByRole('button', { name: 'Full Screen' }).click()
    const field = region(page, 'Notes').locator('[data-slot=rich-text-editor]')
    await expect(field).toHaveAttribute('data-full-screen', 'true')
    await expect(notes(page)).toBeFocused()
    await page.keyboard.type(' Typed.')
    await page.keyboard.press('Escape')
    await expect(field).not.toHaveAttribute('data-full-screen')
    await expect(page.getByTestId('saved-notes')).toContainText('Typed.', { timeout: 5000 })
  })

  test('on a phone it has Indent and Outdent, which nest a list item', async ({ page }) => {
    await openInline(page)
    await page.setViewportSize({ width: 390, height: 800 })
    await caretAtEnd(page)
    await page.keyboard.press('Enter')
    await page.keyboard.type('- One')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Two')
    await tools(page).getByRole('button', { name: 'Indent' }).click()
    await expect(page.getByTestId('saved-notes')).toContainText('- One\n  - Two', { timeout: 5000 })
    await tools(page).getByRole('button', { name: 'Outdent' }).click()
    await expect(page.getByTestId('saved-notes')).toContainText('- One\n- Two', { timeout: 5000 })
    await expect(notes(page)).toBeFocused()
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`on a phone, and full screen, zero axe violations (${theme})`, async ({ page }) => {
      await openInline(page, theme)
      await page.setViewportSize({ width: 390, height: 800 })
      await caretAtEnd(page)
      await expect(tools(page).getByRole('button', { name: 'Indent' })).toBeVisible()
      const axe = () => new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect((await axe()).violations).toEqual([])
      await tools(page).getByRole('button', { name: 'Full Screen' }).click()
      expect((await axe()).violations).toEqual([])
    })
  }
})

// A long note edited inline (the EntityView LongInline story: 80
// paragraphs, a 900px window). The save's line and a refusal stay in view
// wherever the typing is, and a problem the editor reports is unsaved
// at once, so a link clicked within the pause asks.
test.describe('a long note edited inline', () => {
  const LONG = 'http://localhost:6180/story.html?id=app-entityview--long-inline'
  const longNotes = (page: Page) => region(page, 'Notes').getByRole('textbox', { name: 'Notes' })
  const status = (page: Page) => region(page, 'Notes').locator('[data-slot="editable-value-status"]')

  async function openLong(page: Page, width = 1280) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(LONG)
    await expect(longNotes(page)).toBeVisible()
  }

  async function typeInFirst(page: Page, text: string) {
    await longNotes(page).locator('p').first().click()
    await expect(longNotes(page)).toBeFocused()
    await page.waitForTimeout(100)
    await page.keyboard.press('End')
    await page.keyboard.type(text)
  }

  const inViewport = async (page: Page) => {
    const box = (await status(page).boundingBox())!
    return box.y >= 0 && box.y + box.height <= 900
  }

  for (const width of [1280, 393]) {
    test(`${width}px: a refusal typed at the top shows in view, not 80 paragraphs down, and toasts`, async ({ page }) => {
      await openLong(page, width)
      // Negative control: with nothing to say the line takes no room.
      await expect(status(page)).toBeEmpty()
      await typeInFirst(page, ' refuse')
      await expect(status(page).getByText('The server refused it, as a server would.')).toBeVisible({ timeout: 5000 })
      expect(await inViewport(page)).toBe(true)
      await expect(page.getByText("Couldn't save Notes")).toBeVisible()
      // The note's end is far below: the line is stuck to the screen's bottom.
      const last = (await longNotes(page).locator('p').last().boundingBox())!
      expect(last.y).toBeGreaterThan(900)
    })
  }

  test('the line holds still when the note ends just above the screen bottom, within a line of it', async ({ page }) => {
    await openLong(page)
    await typeInFirst(page, ' refuse')
    await expect(status(page).getByText('The server refused it, as a server would.')).toBeVisible({ timeout: 5000 })
    // Scrolled so the note ends half a line above the screen's bottom: in
    // place, the line would run past it, so it stays pinned. Judged by the
    // field without its line, it flipped between pinned and in place every frame.
    const field = region(page, 'Notes').locator('[data-slot="editable-value"]')
    await expect(status(page)).toHaveAttribute('data-pinned', '')
    const lineHeight = (await status(page).boundingBox())!.height
    const end = (await field.boundingBox())!
    await page.mouse.wheel(0, end.y + end.height - (900 - lineHeight / 2))
    await expect.poll(async () => {
      const box = (await field.boundingBox())!
      return Math.round(box.y + box.height)
    }).toBeLessThan(900)
    const tops = await status(page).evaluate(async (line) => {
      const seen: number[] = []
      for (let i = 0; i < 20; i++) {
        await new Promise((done) => requestAnimationFrame(done))
        seen.push(Math.round(line.getBoundingClientRect().top))
      }
      return seen
    })
    expect(new Set(tops.slice(2)).size, `the line's top, frame by frame: ${tops.join(' ')}`).toBe(1)
    expect(await inViewport(page)).toBe(true)
  })

  test('a problem the editor reports asks at once when a link is clicked within the pause', async ({ page }) => {
    await openLong(page)
    await typeInFirst(page, ' unsavable')
    await page.getByRole('link', { name: 'Projects' }).click()
    await expect(page.getByRole('dialog', { name: 'Discard your changes?' })).toBeVisible()
    await expect(page.getByTestId('saves')).toHaveText('0')
  })

  test('ordinary typing, a link clicked within the pause: saved on the way out, no prompt (negative control)', async ({ page }) => {
    await openLong(page)
    await typeInFirst(page, ' Fine.')
    await page.getByRole('link', { name: 'Projects' }).click()
    await expect(page.getByText('Projects', { exact: true })).toBeVisible({ timeout: 5000 })
    await expect(page.getByRole('dialog', { name: 'Discard your changes?' })).toHaveCount(0)
  })
})
