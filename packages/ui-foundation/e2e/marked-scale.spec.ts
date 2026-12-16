import type { Page } from '@playwright/test'
import { expect, test } from './test'
import AxeBuilder from './axe'

// MarkedScale (app/MarkedScale): a value on a scale with named marks.
// One meter named in words with the marks either side, the marks a hidden
// list beside it; every label has its value and name at every width, one
// that would collide moved down a line; nothing scrolls the page; axe in
// both themes at both widths.
const story = (id: string, theme = 'light') => `http://localhost:6180/story.html?id=app-markedscale--${id}&theme=${theme}`

const LAPTOP = { width: 1280, height: 900 }
const PHONE = { width: 390, height: 844 }

const noPageScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)

// Each label of the scale named `name`: its text.
const labels = (page: Page, name: string) =>
  page
    .locator('[data-slot="marked-scale"]')
    .filter({ has: page.getByRole('meter', { name, exact: true }) })
    .locator('[data-slot="marked-scale-label"]')
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).innerText.replace(/\s+/g, ' ').trim()))

test('a named meter: its range, its value and the marks either side in words', async ({ page }) => {
  await page.setViewportSize(LAPTOP)
  await page.goto(story('on-a-card'))
  const room = page.getByRole('meter', { name: 'Room temperature' })
  await expect(room).toHaveAttribute('aria-valuemin', '10')
  await expect(room).toHaveAttribute('aria-valuemax', '30')
  await expect(room).toHaveAttribute('aria-valuenow', '21.5')
  await expect(room).toHaveAttribute('aria-valuetext', '21.5°C, between 16°C Heating on and 26°C Cooling on')
  const marks = page.getByRole('list', { name: 'Room temperature, marks' })
  await expect(marks.getByRole('listitem')).toHaveText(['16°C Heating on', '26°C Cooling on', 'Comfortable: 19°C to 23°C'])
  // Out of sight, but read.
  expect(await marks.evaluate((el) => el.getBoundingClientRect().width <= 1)).toBe(true)
  await expect(page.getByRole('meter', { name: 'Price' })).toHaveAttribute('aria-valuetext', '$42.00, between $35.00 Buy at and $49.99 List price')
})

test('the pin sits at its value, over the band, with its value above it', async ({ page }) => {
  await page.setViewportSize(LAPTOP)
  await page.goto(story('on-a-card'))
  const scale = page.locator('[data-slot="marked-scale"]').first()
  const track = (await scale.locator('[data-slot="marked-scale-track"]').boundingBox())!
  const pin = (await scale.locator('[data-slot="marked-scale-pin"]').boundingBox())!
  const band = (await scale.locator('[data-slot="marked-scale-band"]').boundingBox())!
  // 21.5 on 10…30 is 57.5% along.
  expect(Math.abs(pin.x + pin.width / 2 - (track.x + track.width * 0.575))).toBeLessThan(2)
  expect(pin.x).toBeGreaterThan(band.x)
  expect(pin.x + pin.width).toBeLessThan(band.x + band.width)
  // Each tick at its mark: 16 is 30% along.
  const tick = (await scale.locator('[data-slot="marked-scale-tick"]').first().boundingBox())!
  expect(Math.abs(tick.x + tick.width / 2 - (track.x + track.width * 0.3))).toBeLessThan(2)
  const reading = (await scale.getByText('21.5°C', { exact: true }).boundingBox())!
  expect(reading.y + reading.height).toBeLessThanOrEqual(pin.y + 1)
})

// Each label's line (0 the first) on the scale named `name`.
const lines = (page: Page, name: string) =>
  page
    .locator('[data-slot="marked-scale"]')
    .filter({ has: page.getByRole('meter', { name, exact: true }) })
    .locator('[data-slot="marked-scale-label"]')
    .evaluateAll((els) => els.map((el) => Number((el as HTMLElement).dataset.line)))

test('on a laptop labels have their names; a colliding one moves down a line', async ({ page }) => {
  await page.setViewportSize(LAPTOP)
  await page.goto(story('on-a-card'))
  expect(await labels(page, 'Room temperature')).toEqual(['16°C Heating on', '26°C Cooling on'])
  expect(await lines(page, 'Room temperature')).toEqual([0, 0])
  await page.goto(story('edges'))
  // 18 sits too close to 10, and 90 to 82: each moves down a line.
  expect(await labels(page, 'Crowded marks')).toEqual(['10% Running low', '18% Order more', '50% Half', '82% Nearly full', '90% Stop filling'])
  expect(await lines(page, 'Crowded marks')).toEqual([0, 1, 0, 0, 1])
  // A narrow card keeps its names too.
  expect(await labels(page, 'Narrow card')).toEqual(['16°C Heating on', '26°C Cooling on'])
  // The labels stay inside their box.
  for (const box of await page.locator('[data-slot="marked-scale"]').all()) {
    const outer = (await box.boundingBox())!
    for (const label of await box.locator('[data-slot="marked-scale-label"]').all()) {
      const b = (await label.boundingBox())!
      expect(b.x).toBeGreaterThanOrEqual(outer.x - 1)
      expect(b.x + b.width).toBeLessThanOrEqual(outer.x + outer.width + 1)
    }
  }
  expect(await noPageScroll(page)).toBe(true)
})

test('on a phone every label keeps its name, and nothing scrolls the page', async ({ page }) => {
  await page.setViewportSize(PHONE)
  await page.goto(story('on-a-card'))
  expect(await labels(page, 'Room temperature')).toEqual(['16°C Heating on', '26°C Cooling on'])
  expect(await labels(page, 'Price')).toEqual(['$35.00 Buy at', '$49.99 List price'])
  expect(await noPageScroll(page)).toBe(true)
  // Crowded marks keep every label, some a line down.
  await page.goto(story('edges'))
  expect(await labels(page, 'Crowded marks')).toEqual(['10% Running low', '18% Order more', '50% Half', '82% Nearly full', '90% Stop filling'])
  expect(Math.max(...(await lines(page, 'Crowded marks')))).toBeGreaterThan(0)
  const crowded = page.locator('[data-slot="marked-scale"]').filter({ has: page.getByRole('meter', { name: 'Crowded marks' }) })
  await expect(crowded.locator('[data-slot="marked-scale-tick"]')).toHaveCount(5)
  await expect(page.getByRole('list', { name: 'Crowded marks, marks' }).getByRole('listitem')).toHaveCount(5)
  expect(await noPageScroll(page)).toBe(true)
})

test('no value draws no pin and is an image named with its empty words', async ({ page }) => {
  await page.setViewportSize(LAPTOP)
  await page.goto(story('edges'))
  const empty = page.getByRole('img', { name: 'No value: Not read yet' })
  await expect(empty).toBeVisible()
  await expect(empty.locator('[data-slot="marked-scale-pin"]')).toHaveCount(0)
  await expect(page.getByRole('meter', { name: 'Above the scale' })).toHaveAttribute('aria-valuenow', '30')
  await expect(page.getByRole('meter', { name: 'Above the scale' })).toHaveAttribute('aria-valuetext', '34°C, above 26°C Cooling on')
  await expect(page.getByRole('meter', { name: 'On a mark' })).toHaveAttribute('aria-valuetext', '16°C, at 16°C Heating on')
})

for (const theme of ['light', 'dark'] as const) {
  for (const [width, size] of [['laptop', LAPTOP], ['phone', PHONE]] as const) {
    for (const id of ['on-a-card', 'edges']) {
      test(`${id} has no axe violations (${theme}, ${width})`, async ({ page }) => {
        await page.setViewportSize(size)
        await page.goto(story(id, theme))
        await expect(page.locator('[data-slot="marked-scale"]').first()).toBeVisible()
        // A story's page has no landmarks or <h1> of its own (the app's screens do).
        const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
        expect(results.violations).toEqual([])
      })
    }
  }
}
