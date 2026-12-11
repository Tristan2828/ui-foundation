import type { Locator } from '@playwright/test'
import { expect, test } from './test'

// Several items in one fact, on the harness's FactList "Links box":
// a Related row of long linked titles with kind icons, a For row with a
// bullet, and a Tasks box drawn with FactList. Each item is marked, the
// marks sit on the item's first line, a wrapped line starts where the
// first line's words do (a hanging indent), and the items have room
// between them.
const URL = 'http://localhost:6180/story.html?id=app-factlist--links-box&theme=light'

const rect = (locator: Locator) => locator.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)

test('each linked record is its own item, led by its kind icon', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 })
  await page.goto(URL)
  const related = page.locator('[data-slot=fact-list]').first()
  const items = related.locator('[data-slot=fact-list-item]')
  await expect(items).toHaveCount(3)
  await expect(related.getByRole('link', { name: /Ask the landlord/ })).toHaveAttribute('href', '/discussions/3')
  await expect(related.getByRole('link', { name: /floor plan.*opens in a new tab/ })).toHaveAttribute('target', '_blank')
  // Every item has an icon, hidden from screen readers.
  for (const item of await items.all()) {
    await expect(item.locator('[data-slot=fact-list-mark] svg')).toHaveCount(1)
    await expect(item.locator('[data-slot=fact-list-mark]')).toHaveAttribute('aria-hidden', 'true')
  }
  // The long title wraps, and its second line starts where its first does, after the mark.
  const first = items.first()
  const link = first.getByRole('link')
  const lines = await link.evaluate((node) => [...node.getClientRects()].map((r) => ({ left: r.left, top: r.top })))
  expect(lines.length).toBeGreaterThan(1)
  expect(new Set(lines.map((line) => Math.round(line.left))).size).toBe(1)
  const mark = await rect(first.locator('[data-slot=fact-list-mark]'))
  expect(lines[0].left).toBeGreaterThan(mark.right)
  // The mark sits on the first line, not the middle of the item.
  expect(Math.abs(mark.top - (await rect(first)).top)).toBeLessThan(2)
  // Room between items.
  const second = await rect(items.nth(1))
  expect(second.top - (await rect(first)).bottom).toBeGreaterThanOrEqual(4)
})

test('an item with no icon gets a bullet; no items is the empty label', async ({ page }) => {
  await page.goto(URL)
  const forItem = page.locator('[data-slot=fact-list-item]', { hasText: 'Facilities' })
  await expect(forItem.locator('[data-slot=fact-list-mark] svg')).toHaveCount(0)
  await expect(forItem.locator('[data-slot=fact-list-mark] > span')).toHaveCount(1)
  await expect(page.getByText('Nothing yet')).toBeVisible()
})

test("an app's own box uses the same list, named by its aria-label", async ({ page }) => {
  await page.goto(URL)
  const tasks = page.getByRole('list', { name: 'Tasks' })
  await expect(tasks.getByRole('listitem')).toHaveCount(3)
  await expect(tasks.locator('[data-slot=fact-list-mark] > span')).toHaveCount(3)
})

// An app's own boxes on FactList "Own box": items that draw their own
// links, a removed record, a line under the words, something at the end,
// and an empty list's own line.
const OWN = 'http://localhost:6180/story.html?id=app-factlist--own-box&theme=light'

test("an item's own links, a removed record and its meta line", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 })
  await page.goto(OWN)
  const guides = page.getByRole('list', { name: 'Guides about it' })
  await expect(guides.getByRole('link', { name: 'Bleeding the radiators' })).toHaveAttribute('href', '/guides/4')
  await expect(guides.getByRole('link', { name: /manual.*opens in a new tab/ })).toHaveAttribute('target', '_blank')
  const removed = guides.locator('[data-slot=fact-list-item]').nth(2)
  await expect(removed).toContainText('The old wiring planRemoved')
  await expect(removed.getByRole('link')).toHaveCount(0)
  // The meta line sits under the words, starting where they do.
  const first = guides.locator('[data-slot=fact-list-item]').first()
  const words = await rect(first.getByRole('link'))
  const meta = await rect(first.locator('[data-slot=fact-list-meta]'))
  expect(meta.top).toBeGreaterThanOrEqual(words.bottom - 1)
  expect(Math.abs(meta.left - words.left)).toBeLessThan(1)
})

test("the end sits on the item's first line, after words that wrap beside it", async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 900 })
  await page.goto(OWN)
  const linked = page.getByRole('list', { name: 'Linked items' })
  const long = linked.locator('[data-slot=fact-list-item]').nth(1)
  const link = long.getByRole('link')
  const lines = await link.evaluate((node) => [...node.getClientRects()].map((r) => ({ top: r.top, right: r.right })))
  expect(lines.length).toBeGreaterThan(1)
  const button = await rect(long.getByRole('button', { name: /^Unlink A desk lamp/ }))
  const mark = await rect(long.locator('[data-slot=fact-list-mark]'))
  // Its button is on the first line's row, at the item's end, never over the words.
  expect(button.top).toBeLessThan(lines[0].top + 8)
  expect(Math.abs(button.top + button.height / 2 - (mark.top + mark.height / 2))).toBeLessThan(6)
  for (const line of lines) expect(line.right).toBeLessThanOrEqual(button.left)
})

test('an emptied list shows its own line, not an empty list', async ({ page }) => {
  await page.goto(OWN)
  await expect(page.getByText('No prints yet.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Prints for it' })).toHaveCount(0)
  const linked = page.getByRole('list', { name: 'Linked items' })
  for (const name of ['Kitchen shelves', 'A desk lamp']) await linked.getByRole('button', { name: new RegExp(`^Unlink ${name}`) }).click()
  await expect(page.getByText('Nothing linked yet.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Linked items' })).toHaveCount(0)
})

// An item's state is a StatusMark at its end, the word after the title;
// the item's own mark stays its kind's, muted, never the state's colour.
test("an item's state is its word after the title, and its mark stays muted", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 })
  await page.goto('http://localhost:6180/story.html?id=app-factlist--with-states&theme=light')
  const items = page.getByRole('list', { name: 'Blocked by' }).locator('[data-slot=fact-list-item]')
  await expect(items).toHaveCount(6)
  const overdue = items.nth(2)
  await expect(overdue.locator('[data-slot=fact-list-end]')).toHaveText('Overdue')
  const title = await rect(overdue.getByRole('link'))
  const word = await rect(overdue.locator('[data-slot=fact-list-end]'))
  expect(word.left).toBeGreaterThan(title.left)
  const colours = await overdue.evaluate((item) => ({
    mark: getComputedStyle(item.querySelector('[data-slot=fact-list-mark]')!).color,
    meta: getComputedStyle(item.querySelector('[data-slot=fact-list-meta]')!).color,
  }))
  expect(colours.mark).toBe(colours.meta)
})
