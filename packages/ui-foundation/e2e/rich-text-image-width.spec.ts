import type { Page } from '@playwright/test'
import { altF10AsItAppears } from './editor-timing'
import { expect, test } from './test'

// A picture's width (src/lib/markdown-image-widths.ts,
// rich-text-image-box.tsx), on the RichTextEditor "Image widths" story's
// "sized" editor: kept as `<!-- image width: N -->` straight after the
// picture, drawn at that width or the column's, read back by <Markdown>;
// the picture's bar sets Small, Medium, Large and Original, its right edge
// is dragged on a laptop, each one undo step; a phone uses the bar; paper
// follows. The comment's form and the merge: tests/markdown-image-widths.test.tsx.
const STORY = 'http://localhost:6180/story.html?id=app-richtexteditor--image-widths'

const editor = (page: Page) => page.getByRole('textbox', { name: 'sized', exact: true })
const saved = (page: Page) => page.getByTestId('saved-sized')
const photos = (page: Page) => editor(page).locator('img[src]')
const bar = (page: Page) => page.locator('[data-fixture="sized"] [data-slot=rich-text-image-button]')
const size = (page: Page, name: string) => bar(page).getByRole('group', { name: 'Size' }).getByRole('button', { name, exact: true })
const edge = (page: Page) => page.locator('[data-fixture="sized"] [data-slot=rich-text-image-edge]')
const width = async (page: Page, index: number) => Math.round((await photos(page).nth(index).boundingBox())!.width)

test.beforeEach(async ({ page }) => {
  await page.goto(STORY)
  await expect(photos(page)).toHaveCount(2)
  // Loaded, so its own pixels are known.
  await expect.poll(() => photos(page).nth(1).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(640)
})

test('a picture with a width comment is drawn at that width, and the comment never shows', async ({ page }) => {
  expect(await width(page, 0)).toBe(240)
  await expect(editor(page)).not.toContainText('image width')
  const read = page.locator('[data-fixture="sizedRead"] img').first()
  expect(Math.round((await read.boundingBox())!.width)).toBe(240)
  await expect(page.locator('[data-fixture="sizedRead"]')).not.toContainText('image width')
})

test('a width wider than the column fits the column', async ({ page }) => {
  const column = await page.locator('[data-fixture="narrowRead"]').boundingBox()
  const picture = await page.locator('[data-fixture="narrowRead"] img').boundingBox()
  expect(picture!.width).toBeLessThanOrEqual(column!.width)
  expect(picture!.width).toBeGreaterThan(column!.width - 2)
})

test('the bar sets a size, saved as the comment after the picture; Original takes it off; one undo each', async ({ page }) => {
  await photos(page).nth(1).click()
  await expect(size(page, 'Original')).toHaveAttribute('aria-pressed', 'true')
  // Wider than its own 640 pixels: off.
  await expect(size(page, 'Large')).toBeDisabled()
  await size(page, 'Medium').click()
  await expect(saved(page)).toContainText(`![](/sample-photo.svg)<!-- image width: 480 -->`)
  // 480, or the column's width where that's less (a phone).
  const column = Math.round(await editor(page).evaluate((element) => element.clientWidth))
  expect(await width(page, 1)).toBe(Math.min(480, column))
  await expect(size(page, 'Medium')).toHaveAttribute('aria-pressed', 'true')
  await expect(editor(page)).toBeFocused()
  await size(page, 'Small').click()
  await expect(saved(page)).toContainText(`![](/sample-photo.svg)<!-- image width: 240 -->`)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(saved(page)).toContainText(`![](/sample-photo.svg)<!-- image width: 480 -->`)
  await photos(page).nth(1).click()
  await size(page, 'Original').click()
  await expect(saved(page)).toContainText('![](/sample-photo.svg)\n')
  await expect(saved(page)).not.toContainText('![](/sample-photo.svg)<!--')
  // The other picture's comment was never touched.
  await expect(saved(page)).toContainText('![A desk by a window](/sample-photo.svg)<!-- image width: 240 -->')
})

test('Alt+F10 reaches the bar; the arrow keys move to a size, Enter sets it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a laptop: the keyboard')
  await photos(page).nth(1).click()
  await page.keyboard.press('Alt+F10')
  await expect(bar(page).getByRole('button', { name: 'Add Description' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(size(page, 'Small')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(saved(page)).toContainText(`![](/sample-photo.svg)<!-- image width: 240 -->`)
})

test('Alt+F10 reaches the bar the moment it appears', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a laptop: the keyboard')
  await altF10AsItAppears(page, (await editor(page).getAttribute('id'))!, 'rich-text-image-button')
  await photos(page).nth(1).click()
  await expect(bar(page).getByRole('button', { name: 'Add Description' })).toBeFocused()
})

test('the right edge dragged catches on Medium, shows the width, and is one undo step', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a laptop: a touch screen has the bar instead')
  await photos(page).nth(1).click()
  await expect(edge(page)).toBeVisible()
  const box = (await edge(page).boundingBox())!
  const start = await width(page, 1)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  // From 576 (the column) to about 470: within reach of Medium.
  await page.mouse.move(box.x + box.width / 2 - (start - 470), box.y + box.height / 2, { steps: 8 })
  await expect(page.locator('[data-slot=rich-text-image-size]')).toHaveText('Medium · 480 px')
  expect(await width(page, 1)).toBe(480)
  // Nothing is saved while it's dragged.
  await expect(saved(page)).not.toContainText(`![](/sample-photo.svg)<!--`)
  await page.mouse.up()
  await expect(saved(page)).toContainText(`![](/sample-photo.svg)<!-- image width: 480 -->`)
  await expect(page.locator('[data-slot=rich-text-image-size]')).toHaveCount(0)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(saved(page)).not.toContainText(`![](/sample-photo.svg)<!--`)
})

test('never dragged wider than the picture’s own pixels', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a laptop')
  await photos(page).nth(0).click()
  const box = (await edge(page).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + 2000, box.y + box.height / 2, { steps: 8 })
  // The column (576) is narrower than the picture (640): it stops there.
  const most = Math.min(640, Math.round(await editor(page).evaluate((element) => element.clientWidth)))
  await expect(page.locator('[data-slot=rich-text-image-size]')).toHaveText(`${most} px`)
  await page.mouse.up()
  await expect(saved(page)).toContainText(`![A desk by a window](/sample-photo.svg)<!-- image width: ${most} -->`)
})

test('the width shows on paper too', async ({ page }) => {
  await page.emulateMedia({ media: 'print' })
  const read = page.locator('[data-fixture="sizedRead"] img').first()
  expect(Math.round((await read.boundingBox())!.width)).toBe(240)
})

test('on a phone, a tapped picture’s bar sets its size, and there is no edge to drag', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the phone project')
  await photos(page).nth(1).tap()
  await expect(edge(page)).toBeHidden()
  await size(page, 'Small').tap()
  await expect(saved(page)).toContainText(`![](/sample-photo.svg)<!-- image width: 240 -->`)
  expect(await width(page, 1)).toBe(240)
})
