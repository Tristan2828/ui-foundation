import type { Locator, Page } from '@playwright/test'
import { expect, test } from './test'

// MultiLineChart's `lanes`, on the Lanes stories: where a mark sits against
// the plot, and reading one by pointer, by finger and by keys. Axe, the
// token check and the marks' 3:1 are e2e/fixtures-visual.spec.ts's.
const story = (name: string) => `http://localhost:6180/story.html?id=app-multilinechart--${name}`

const chart = (page: Page, name = 'Orders by week') => page.getByRole('figure', { name })
const lane = (figure: Locator, label: string) => figure.getByRole('group', { name: label, exact: true })
const mark = (figure: Locator, name: string) => figure.getByRole('button', { name })
const reading = (figure: Locator) => figure.locator('[data-slot="chart-lanes-reading"]')

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('not drawn')
  return box
}
const middle = (box: { x: number; width: number }) => box.x + box.width / 2

// The plot runs from Sep 6 to the last mark, Nov 1: 56 days.
const DAYS = 56
const HINT = 'Click or tap a mark to read it.'

for (const width of [1280, 375]) {
  test(`at ${width}px, a mark sits at its own date on the plot's scale`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(story('lanes'))
    const figure = chart(page)
    const plot = await boxOf(figure.locator('[aria-hidden="true"]').first())
    const at = async (name: string) => middle(await boxOf(mark(figure, name)))
    for (const [name, days] of [
      ['Sep 16: Delivery now $4', 10],
      ['Oct 15: Checkout down', 39],
      ['Nov 2026: Free delivery month', 56],
    ] as const) {
      expect(Math.abs((await at(name)) - (plot.x + (plot.width * days) / DAYS)), name).toBeLessThanOrEqual(2)
    }
    // The line stops at its own last week, Oct 25, and Sep 16 is between two of its points.
    const line = await boxOf(figure.locator('[data-slot="multi-line-chart-series"] polyline').first())
    expect(Math.abs(line.x + line.width - (plot.x + (plot.width * 49) / DAYS))).toBeLessThanOrEqual(2)
    await expect(figure.locator('[aria-hidden="true"]').getByText('Nov 2026', { exact: true })).toBeVisible()
  })
}

test('a click between two marks reads the nearer, its label counts as the lane, and hovering reads nothing', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(story('lanes'))
  const figure = chart(page)
  await expect(reading(figure)).toHaveText(HINT)
  const promotions = lane(figure, 'Promotions')
  const box = await boxOf(promotions)
  await mark(figure, 'Sep 23: Autumn sale').hover()
  await expect(reading(figure)).toHaveText(HINT)
  // Sep 23 is 17 days in and Nov 1 56: a third of the way along is nearer the sale.
  await promotions.click({ position: { x: box.width / 3 + 20, y: box.height - 8 } })
  await expect(reading(figure)).toHaveText('Sep 23 · Promotions · Autumn sale · 15% off for ten days')
  await expect(mark(figure, 'Sep 23: Autumn sale')).toHaveAttribute('aria-pressed', 'true')
  await promotions.click({ position: { x: box.width - 4, y: 6 } })
  await expect(reading(figure)).toHaveText('Nov 2026 · Promotions · Free delivery month')
  await expect(figure.locator('[aria-pressed="true"]')).toHaveCount(1)
  // It stays read when the pointer goes, and its title is the link.
  await page.mouse.move(2, 2)
  await reading(figure).getByRole('link', { name: 'Free delivery month' }).click()
  await expect(page.getByText("A record's page.")).toBeVisible()
})

test('two marks on one day are read together', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(story('lanes'))
  const figure = chart(page)
  const prices = lane(figure, 'Prices')
  const box = await boxOf(prices)
  await prices.click({ position: { x: (box.width * 38) / DAYS, y: box.height - 8 } })
  await expect(reading(figure).locator('p')).toHaveText([
    'Oct 14 · Prices · Oak shelf up 8%',
    'Oct 14 · Prices · Pine shelf up 5% · Timber costs more',
  ])
  await expect(figure.locator('[aria-pressed="true"]')).toHaveCount(2)
})

test('by keys: one Tab stop, date order over every lane, on to the link, and Escape back to the mark', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(story('lanes'))
  const figure = chart(page)
  // The plot's own reader is the first stop, the marks the second.
  await page.keyboard.press('Tab')
  await expect(figure.getByRole('group', { name: 'Orders by week, point by point' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(figure.getByRole('toolbar', { name: 'Orders by week, marks' })).toBeVisible()
  const order = [
    'Sep 16: Delivery now $4',
    'Sep 23: Autumn sale',
    'Oct 14: Oak shelf up 8%',
    'Oct 14: Pine shelf up 5%',
    'Oct 15: Checkout down',
    'Nov 2026: Free delivery month',
  ]
  for (const [i, name] of order.entries()) {
    if (i > 0) await page.keyboard.press('ArrowRight')
    await expect(mark(figure, name)).toBeFocused()
    await expect(mark(figure, name)).toHaveAttribute('aria-pressed', 'true')
    // One at a time, the two on one day included.
    await expect(reading(figure).locator('p')).toHaveCount(1)
  }
  await page.keyboard.press('ArrowRight')
  await expect(mark(figure, order[5])).toBeFocused()
  await page.keyboard.press('Home')
  await expect(mark(figure, order[0])).toBeFocused()
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(reading(figure)).toHaveText('Oct 14 · Prices · Pine shelf up 5% · Timber costs more')

  // Tab leaves the marks for the link, what was read staying read.
  const link = reading(figure).getByRole('link', { name: 'Pine shelf up 5%' })
  await page.keyboard.press('Tab')
  await expect(link).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(mark(figure, order[3])).toBeFocused()
  await expect(reading(figure)).toHaveText(HINT)
  await expect(figure.locator('[aria-pressed="true"]')).toHaveCount(0)

  // Enter reads the mark again; the link follows by keys too.
  await page.keyboard.press('Enter')
  await expect(reading(figure)).toContainText('Pine shelf up 5%')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByText("A record's page.")).toBeVisible()
})

test('Escape with a mark read goes no further; with none read it is left to whatever is around', async ({ page }) => {
  await page.goto(story('lanes'))
  const figure = chart(page)
  await page.evaluate(() => {
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') document.body.dataset.escapes = String(Number(document.body.dataset.escapes ?? 0) + 1)
    })
  })
  await lane(figure, 'Outages').click()
  await expect(reading(figure)).toContainText('Checkout down')
  await page.keyboard.press('Escape')
  await expect(reading(figure)).toHaveText(HINT)
  await expect(page.locator('body')).not.toHaveAttribute('data-escapes')
  await page.keyboard.press('Escape')
  await expect(page.locator('body')).toHaveAttribute('data-escapes', '1')
})

test('a screen reader gets each mark by name and a table of them all', async ({ page }) => {
  await page.goto(story('lanes'))
  const figure = chart(page)
  await expect(lane(figure, 'Prices').getByRole('button')).toHaveCount(3)
  const table = figure.getByRole('table', { name: 'Orders by week, marks' })
  await expect(table.getByRole('columnheader')).toHaveText(['When', 'What kind', 'What'])
  await expect(table.getByRole('row')).toHaveCount(7)
  await expect(table.getByRole('row', { name: 'Oct 15 Outages Checkout down: Three hours' })).toHaveCount(1)
  await expect(table.getByRole('link')).toHaveCount(0)
})

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })

  test('a tap anywhere in a lane reads its nearest mark, and the lane and the link are 44px', async ({ page }) => {
    await page.goto(story('lanes'))
    const figure = chart(page)
    for (const label of ['Prices', 'Promotions', 'Outages']) {
      expect((await boxOf(lane(figure, label))).height, label).toBeGreaterThanOrEqual(44)
    }
    const prices = lane(figure, 'Prices')
    await prices.tap({ position: { x: 4, y: 4 } })
    await expect(reading(figure)).toHaveText('Sep 16 · Prices · Delivery now $4 · Was $6')
    const link = reading(figure).getByRole('link', { name: 'Delivery now $4' })
    expect((await boxOf(link)).height).toBeGreaterThanOrEqual(44)
    await link.tap()
    await expect(page.getByText("A record's page.")).toBeVisible()
  })
})

test('every state: the lines stay drawn, each at the lanes height, and Try Again brings the marks', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(story('lanes-every-state'))
  const lanes = (name: string) => chart(page, name).locator('[data-slot="chart-lanes"]')
  for (const name of ['Orders, marks loading', 'Orders, no marks', 'Orders, marks failed', 'Orders, a picture']) {
    await expect(chart(page, name).locator('[data-slot="multi-line-chart-series"]'), name).toHaveCount(2)
  }
  await expect(lanes('Orders, marks loading')).toHaveAttribute('aria-busy', 'true')
  await expect(lanes('Orders, marks loading')).toContainText('Promotions')
  const empty = chart(page, 'Orders, no marks')
  await expect(reading(empty)).toHaveText('Nothing logged yet')
  await expect(empty.locator('[data-slot="chart-lane"]')).toHaveCount(3)
  await expect(chart(page, 'Orders, a picture').getByRole('button')).toHaveCount(0)

  // Nothing under the chart moves when the marks arrive.
  const loadingHeight = (await boxOf(lanes('Orders, marks loading'))).height
  expect(Math.abs(loadingHeight - (await boxOf(lanes('Orders, no marks'))).height)).toBeLessThanOrEqual(1)

  const failed = chart(page, 'Orders, marks failed')
  await expect(lanes('Orders, marks failed')).toHaveAttribute('data-state', 'error')
  const height = (await boxOf(lanes('Orders, marks failed'))).height
  await failed.getByRole('button', { name: 'Try Again' }).click()
  await expect(failed.locator('button[data-slot="chart-lane-mark"]')).toHaveCount(6)
  expect(Math.abs((await boxOf(lanes('Orders, marks failed'))).height - height)).toBeLessThanOrEqual(1)
})

// As line-chart.spec.ts: the hidden tables are as wide as their widest row,
// and in an app nothing around the chart may clip.
test('on a phone with nothing around the chart clipping, the lanes and their table add no width', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  for (const name of ['lanes', 'lanes-every-state']) {
    await page.goto(story(name))
    const figure = page.getByRole('figure').first()
    await expect(figure).toBeVisible()
    if (name === 'lanes') await lane(figure, 'Prices').click({ position: { x: 4, y: 4 } })
    const spill = await page.evaluate(() => {
      for (const one of document.querySelectorAll('figure')) {
        for (const cell of one.querySelectorAll<HTMLElement>('table th:first-child')) {
          cell.style.whiteSpace = 'nowrap'
          cell.textContent = 'When '.repeat(40)
        }
        for (let el = one.parentElement; el; el = el.parentElement) {
          el.style.setProperty('overflow', 'visible', 'important')
          el.style.setProperty('position', 'static', 'important')
          el.style.setProperty('contain', 'none', 'important')
        }
      }
      return document.documentElement.scrollWidth - document.documentElement.clientWidth
    })
    expect(spill, name).toBe(0)
  }
})
