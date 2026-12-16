import type { BrowserContext, Page } from '@playwright/test'
import { focusSettled } from './editor-timing'
import { expect, test } from './test'

// A copy out of the rich-text editor carries its pictures
// (rich-text-copy.ts), and a paste puts each where it was, stored by the
// field that takes it, or keeps its address on the site it came from
// (rich-text-paste.ts, rich-text-image-upload.ts). On the RichTextEditor
// "Copy pictures" story, at this site (localhost:6180) and at another
// (elsewhere.test, routed to the same server): copy and paste are
// dispatched ClipboardEvents, as in rich-text-editor.spec.ts, and one
// test presses the real keys.
const STORY = 'http://localhost:6180/story.html?id=app-richtexteditor--copy-pictures'
const ELSEWHERE = 'http://elsewhere.test'
const STORY_ELSEWHERE = STORY.replace('http://localhost:6180', ELSEWHERE)

const editor = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true })
const saved = (page: Page, name: string) => page.getByTestId(`saved-${name}`)
// `img[src]`: ProseMirror draws a hidden `img` of its own at a line's end.
const pictures = (page: Page, name: string) => editor(page, name).locator('img[src]')

// How many pictures a copy's HTML carries as `data:`.
const carried = (html: string) => (html.match(/src="data:image\//g) ?? []).length

type Copied = { html: string; text: string }

// Shown: each picture in the editor has loaded.
async function picturesShown(page: Page, name: string, count: number) {
  await expect(pictures(page, name)).toHaveCount(count)
  await expect.poll(() => pictures(page, name).evaluateAll((images) => images.every((image) => (image as HTMLImageElement).complete))).toBe(true)
}

async function selectAll(page: Page, name: string) {
  await editor(page, name).click()
  await expect(editor(page, name)).toBeFocused()
  await focusSettled(page)
  await page.keyboard.press('ControlOrMeta+a')
}

// A copy (or cut) of the editor's selection, as the browser would send it:
// what it put on the clipboard.
function copy(page: Page, name: string, kind: 'copy' | 'cut' = 'copy'): Promise<Copied> {
  return editor(page, name).evaluate((element, kind) => {
    const transfer = new DataTransfer()
    element.dispatchEvent(new ClipboardEvent(kind, { clipboardData: transfer, bubbles: true, cancelable: true }))
    return { html: transfer.getData('text/html'), text: transfer.getData('text/plain') }
  }, kind)
}

// The selection copied once the pictures read ahead are in (they're read
// as they load, a moment after they show).
async function copyCarrying(page: Page, name: string, count: number): Promise<Copied> {
  let copied: Copied = { html: '', text: '' }
  await expect
    .poll(async () => {
      copied = await copy(page, name)
      return carried(copied.html)
    })
    .toBe(count)
  return copied
}

// The caret at the end of the editor's text, then `data` pasted there.
async function pasteAtEnd(page: Page, name: string, data: Record<string, string>) {
  await editor(page, name).locator(':scope > *').last().click()
  await expect(editor(page, name)).toBeFocused()
  await focusSettled(page)
  await page.keyboard.press('ControlOrMeta+End')
  await editor(page, name).evaluate((element, entries) => {
    element.ownerDocument.dispatchEvent(new Event('selectionchange'))
    const transfer = new DataTransfer()
    for (const [type, value] of Object.entries(entries)) transfer.setData(type, value)
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }))
  }, data)
}

const asPasted = ({ html, text }: Copied) => ({ 'text/html': html, 'text/plain': text })

// The same story at another site: elsewhere.test, answered by this server.
async function openElsewhere(context: BrowserContext): Promise<Page> {
  await context.route(`${ELSEWHERE}/**`, async (route) => {
    const response = await route.fetch({ url: route.request().url().replace(ELSEWHERE, 'http://localhost:6180') })
    await route.fulfill({ response })
  })
  const other = await context.newPage()
  await other.goto(STORY_ELSEWHERE)
  await expect(editor(other, 'target')).toBeVisible()
  return other
}

test.describe('a copy carries its pictures', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(STORY)
    await picturesShown(page, 'source', 3)
  })

  test('pasted on another site, each picture is stored there, where it was, its description and width kept', async ({ page, context }) => {
    await selectAll(page, 'source')
    const copied = await copyCarrying(page, 'source', 3)
    // Each marked with its full address; the text stays the Markdown, its addresses as written.
    expect(copied.html).toContain('data-copied-from="http://localhost:6180/copy-photo.png"')
    expect(copied.text).toContain('![A desk by a window](/copy-photo.png)<!-- image width: 240 -->')

    const other = await openElsewhere(context)
    await pasteAtEnd(other, 'target', asPasted(copied))
    await expect(pictures(other, 'target').locator('xpath=self::img[starts-with(@src, "blob:")]')).toHaveCount(3)
    await expect(saved(other, 'target')).toContainText(/\| Lamp +\| !\[A lamp\]\(blob:/)
    const text = (await saved(other, 'target').textContent())!
    expect(text).toMatch(/Words before\.\n\n!\[A desk by a window\]\(blob:[^)]+\)<!-- image width: 240 -->\n\nBetween !\[\]\(blob:[^)]+\) the words\./)
    expect(text).not.toContain('data:')
    expect(text).not.toContain('copy-photo')
  })

  test('pasted back on the same site, a picture keeps its address and nothing is uploaded', async ({ page }) => {
    await selectAll(page, 'source')
    const copied = await copyCarrying(page, 'source', 3)
    await pasteAtEnd(page, 'target', asPasted(copied))
    await expect(saved(page, 'target')).toContainText('![A desk by a window](/copy-photo.png)<!-- image width: 240 -->')
    await expect(saved(page, 'target')).toContainText('![A lamp](/copy-photo-2.png?cell)')
    await expect(page.locator('[data-fixture=target] [data-slot=rich-text-image-upload]')).toHaveCount(0)
    expect(await saved(page, 'target').textContent()).not.toContain('blob:')
  })

  test("pasted where no picture can go, the words paste and it says images can't be added; no address of the other site is saved", async ({ page, context }) => {
    await selectAll(page, 'source')
    const copied = await copyCarrying(page, 'source', 3)
    const other = await openElsewhere(context)
    await pasteAtEnd(other, 'noUpload', asPasted(copied))
    await expect(other.getByText("Images can't be added here.")).toBeVisible()
    await expect(saved(other, 'noUpload')).toContainText('Words before.')
    const text = (await saved(other, 'noUpload').textContent())!
    expect(text).not.toContain('copy-photo')
    expect(text).not.toContain('data:')
  })

  test('a cut carries its pictures too, and takes the words away', async ({ page }) => {
    await selectAll(page, 'source')
    await copyCarrying(page, 'source', 3)
    const cut = await copy(page, 'source', 'cut')
    expect(carried(cut.html)).toBe(3)
    await expect(pictures(page, 'source')).toHaveCount(0)
    await expect(saved(page, 'source')).not.toContainText('Words before.')
  })

  test('a picture dragged within the text keeps its address, and nothing is uploaded', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a laptop: a phone drags no picture')
    // Loaded, and the whole editor in view: a drag lands only where the
    // window shows.
    await picturesShown(page, 'source', 3)
    const after = editor(page, 'source').getByText('Words after.')
    await after.scrollIntoViewIfNeeded()
    const desk = pictures(page, 'source').first()
    await expect(desk).toBeInViewport()
    // Selected first: ProseMirror drags the node selected.
    await desk.click()
    await expect(desk).toHaveClass(/ProseMirror-selectednode/)
    // Moved in steps, as a hand moves: ProseMirror starts the drag on the way.
    const from = (await desk.boundingBox())!
    const to = (await after.boundingBox())!
    await page.mouse.move(from.x + 20, from.y + 20)
    await page.mouse.down()
    await page.mouse.move(from.x + 40, from.y + 40, { steps: 5 })
    await page.mouse.move(to.x + 30, to.y + to.height / 2, { steps: 10 })
    await page.mouse.up()
    await expect
      .poll(async () => {
        const text = (await saved(page, 'source').textContent())!
        return text.indexOf('![A desk by a window](/copy-photo.png)') > text.indexOf('| Lamp |')
      })
      .toBe(true)
    await expect(pictures(page, 'source')).toHaveCount(3)
    await expect(page.locator('[data-fixture=source] [data-slot=rich-text-image-upload]')).toHaveCount(0)
    expect(await saved(page, 'source').textContent()).not.toContain('blob:')
  })

  test('a picture pasted into a table cell is stored in the cell', async ({ page, context }) => {
    await selectAll(page, 'source')
    const copied = await copyCarrying(page, 'source', 3)
    const desk = copied.html.match(/<img[^>]*alt="A desk by a window"[^>]*>/)![0]
    const other = await openElsewhere(context)
    const lamp = editor(other, 'source').getByRole('cell', { name: 'Lamp', exact: true })
    await lamp.click()
    await focusSettled(other)
    await other.keyboard.press('End')
    await editor(other, 'source').evaluate((element, html) => {
      element.ownerDocument.dispatchEvent(new Event('selectionchange'))
      const transfer = new DataTransfer()
      transfer.setData('text/html', `<p> and ${html}</p>`)
      transfer.setData('text/plain', ' and ')
      element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }))
    }, desk)
    await expect(saved(other, 'source')).toContainText(/\| Lamp ?and !\[A desk by a window\]\(blob:[^)]+\)/)
  })
})

test.describe('what a paste can tell of a picture', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(STORY)
    await expect(editor(page, 'target')).toBeVisible()
  })

  test('a picture at a bare path (an older release, another app) is left out, and the paste says so', async ({ page }) => {
    await pasteAtEnd(page, 'target', { 'text/html': '<p>Old <img src="/api/files/1/content" alt="x"> words</p>', 'text/plain': 'Old words' })
    await expect(page.getByText("1 picture didn't come with the copy. Copy it from where it is and paste it here.")).toBeVisible()
    await expect(saved(page, 'target')).toContainText('Old')
    expect(await saved(page, 'target').textContent()).not.toContain('/api/files')
  })

  test("a full address on this site (a browser's own copy of a read view) keeps its path", async ({ page }) => {
    await pasteAtEnd(page, 'target', { 'text/html': '<p><img src="http://localhost:6180/copy-photo.png" alt="Read"></p>', 'text/plain': '' })
    await expect(saved(page, 'target')).toContainText('![Read](/copy-photo.png')
  })

  test('a picture on another site is kept as written', async ({ page }) => {
    await pasteAtEnd(page, 'target', { 'text/html': '<p><img src="https://cdn.example/a.png" alt="Web"></p>', 'text/plain': '' })
    await expect(saved(page, 'target')).toContainText('![Web](https://cdn.example/a.png')
  })
})

test.describe('a picture that cannot be carried', () => {
  test.use({ pageErrors: { allow: [/Failed to load resource/] } })

  test('a picture that could not be read: the words still copy, the copy says so, and a paste elsewhere counts it', async ({ page, context }) => {
    await page.route('**/copy-photo.png?unread', (route) => route.fulfill({ status: 404, body: '' }))
    await page.goto(STORY)
    await expect(pictures(page, 'unread')).toHaveCount(1)
    await selectAll(page, 'unread')
    const copied = await copy(page, 'unread')
    await expect(page.getByText("1 picture couldn't be copied. It'll paste only in this app.")).toBeVisible()
    expect(carried(copied.html)).toBe(0)
    expect(copied.html).toContain('src="http://localhost:6180/copy-photo.png?unread"')
    expect(copied.text).toContain('Before')

    const other = await openElsewhere(context)
    await pasteAtEnd(other, 'target', asPasted(copied))
    await expect(other.getByText("1 picture didn't come with the copy. Copy it from where it is and paste it here.")).toBeVisible()
    await expect(saved(other, 'target')).toContainText('Before')
    expect(await saved(other, 'target').textContent()).not.toContain('copy-photo')

    // Back in this app, it pastes: its address.
    await pasteAtEnd(page, 'target', asPasted(copied))
    await expect(saved(page, 'target')).toContainText('![](/copy-photo.png?unread)')
  })

  test('a picture past the limit (20 MB; on a phone, its much smaller one) is left out and the copy says so; a smaller one after it still goes', async ({ page, isMobile }) => {
    // The picture, then enough bytes after its end to pass the limit (a
    // browser shows a PNG and ignores what follows it).
    const photo = await (await page.request.get('http://localhost:6180/copy-photo.png')).body()
    const body = Buffer.concat([photo, Buffer.alloc(isMobile ? 260_000 : 21 * 1024 * 1024)])
    await page.route('**/copy-photo.png?huge', (route) => route.fulfill({ status: 200, contentType: 'image/png', body }))
    await page.goto(STORY)
    await picturesShown(page, 'huge', 2)
    await selectAll(page, 'huge')
    const copied = await copyCarrying(page, 'huge', 1)
    await expect(page.getByText("1 picture couldn't be copied. It'll paste only in this app.").first()).toBeVisible()
    expect(copied.html).toContain('src="http://localhost:6180/copy-photo.png?huge"')
    expect(copied.html).toMatch(/src="data:image\/png[^"]*" [^>]*data-copied-from="http:\/\/localhost:6180\/copy-photo-2\.png\?small"|data-copied-from="http:\/\/localhost:6180\/copy-photo-2\.png\?small"[^>]*src="data:image\/png/)
  })
})

test.describe('with the real keys', () => {
  test.skip(({ isMobile }) => isMobile, 'a laptop: Ctrl+A and Ctrl+C')

  test('Ctrl+A then Ctrl+C straight after, on a note with ten pictures, carries all ten', async ({ page }) => {
    // What the copy event put on the clipboard, read as it goes (the
    // system's clipboard is shared by every worker running at once).
    await page.addInitScript(() => {
      window.addEventListener('copy', (event) => {
        ;(window as unknown as { copied: string }).copied = event.clipboardData?.getData('text/html') ?? ''
      })
    })
    await page.goto(STORY)
    await picturesShown(page, 'ten', 10)
    await selectAll(page, 'ten')
    await page.keyboard.press('ControlOrMeta+c')
    const html = await page.evaluate(() => (window as unknown as { copied?: string }).copied ?? '')
    expect(carried(html)).toBe(10)
    await expect(page.getByText("couldn't be copied")).toHaveCount(0)
  })
})

test.describe('Copy Table', () => {
  test.skip(({ isMobile }) => isMobile, 'a laptop: a phone shows none of the table menus')

  test("reads its table's pictures and carries them", async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.addInitScript(() => {
      const write = navigator.clipboard.write.bind(navigator.clipboard)
      const holder = window as unknown as { copied: Record<string, string> | null }
      holder.copied = null
      navigator.clipboard.write = async (items: ClipboardItem[]) => {
        await write(items)
        const copied: Record<string, string> = {}
        for (const type of items[0].types) copied[type] = await (await items[0].getType(type)).text()
        holder.copied = copied
      }
    })
    await page.goto(STORY)
    await picturesShown(page, 'source', 3)
    await editor(page, 'source').getByRole('cell', { name: 'Lamp', exact: true }).hover()
    await page.locator('[data-fixture=source] [data-slot=rich-text-table-row-grip]').click()
    await page.getByRole('menu').getByRole('menuitem', { name: 'Copy Table', exact: true }).click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { copied: Record<string, string> | null }).copied)).not.toBeNull()
    const copied = (await page.evaluate(() => (window as unknown as { copied: Record<string, string> }).copied))!
    expect(carried(copied['text/html'])).toBe(1)
    expect(copied['text/html']).toContain('data-copied-from="http://localhost:6180/copy-photo-2.png?cell"')
    expect(copied['text/plain']).toContain('![A lamp](/copy-photo-2.png?cell)')
  })
})
