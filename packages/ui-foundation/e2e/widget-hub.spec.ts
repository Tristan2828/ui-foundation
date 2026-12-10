import AxeBuilder from './axe'
import type { Page } from '@playwright/test'
import { expect, test } from './test'

// A hub's folded summaries, accordion and Customize sheet (WidgetCard, WidgetCardGroup, WidgetLayoutSheet).
// Axe in both themes; the token and glyph checks at rest are e2e/fixtures-visual.spec.ts's.
const story = (id: string, theme = 'light') =>
  `http://localhost:6180/story.html?id=${id}&theme=${theme}`

const card = (page: Page, title: string) => page.getByRole('region', { name: title })
const chevron = (page: Page, title: string) => card(page, title).getByRole('button', { name: title, exact: true })
const axe = (page: Page) => new AxeBuilder({ page }).disableRules(['landmark-one-main', 'region']).analyze()

test.describe('folded summary', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(story('app-widgetcard--folded-summary'))
    await expect(card(page, 'Ready to Start (success)')).toBeVisible()
  })

  test('a folded card shows its value by state, describes its chevron with it, and drops it when opened', async ({
    page,
  }) => {
    const summary = (state: string) => card(page, `Ready to Start (${state})`).locator('[data-slot="widget-card-summary"]')
    await expect(summary('success')).toHaveText('3 ready')
    await expect(chevron(page, 'Ready to Start (success)')).toHaveAccessibleDescription('3 ready')
    await expect(summary('loading').locator('[data-slot="skeleton"]')).toBeVisible()
    await expect(summary('error')).toHaveText("—Couldn't load")
    await expect(summary('empty')).toHaveText('None')

    // Opened, the error is the card's own, inside it, and the summary goes.
    await chevron(page, 'Ready to Start (error)').click()
    await expect(summary('error')).toHaveCount(0)
    await expect(card(page, 'Ready to Start (error)').getByRole('button', { name: 'Try Again' })).toBeVisible()
    await chevron(page, 'Ready to Start (success)').click()
    await expect(summary('success')).toHaveCount(0)
    await expect(page.getByText('Fix the gate latch').first()).toBeVisible()
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(story('app-widgetcard--folded-summary', theme))
      await expect(card(page, 'Ready to Start (success)')).toBeVisible()
      expect((await axe(page)).violations).toEqual([])
    })
  }
})

test.describe('accordion', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(story('app-widgetcard--accordion'))
    await expect(page.getByText('Fix the gate latch')).toBeVisible()
  })

  test('opening one card folds the open one; the chevron toggles from the keyboard', async ({ page }) => {
    await expect(chevron(page, 'Ready to Start')).toHaveAttribute('aria-expanded', 'true')
    await expect(chevron(page, 'Waiting on')).toHaveAttribute('aria-expanded', 'false')

    await chevron(page, 'Waiting on').focus()
    await page.keyboard.press('Enter')
    await expect(chevron(page, 'Waiting on')).toHaveAttribute('aria-expanded', 'true')
    await expect(chevron(page, 'Ready to Start')).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByText('Parts arrive')).toBeVisible()
    await expect(page.getByText('Fix the gate latch')).toBeHidden()

    // Again: it folds, and nothing is open.
    await page.keyboard.press('Space')
    await expect(chevron(page, 'Waiting on')).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByText('Parts arrive')).toBeHidden()
  })

  test("a click on the header's title toggles the card; one on its link doesn't", async ({ page }) => {
    await card(page, 'Saved links').getByRole('heading', { name: 'Saved links' }).click()
    await expect(chevron(page, 'Saved links')).toHaveAttribute('aria-expanded', 'true')
    await expect(chevron(page, 'Ready to Start')).toHaveAttribute('aria-expanded', 'false')

    // The link to an outside address opens its own tab and leaves the card alone.
    const popup = page.waitForEvent('popup')
    await card(page, 'Saved links').getByRole('link', { name: /Open saved/ }).click()
    await (await popup).close()
    await expect(chevron(page, 'Saved links')).toHaveAttribute('aria-expanded', 'true')
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`zero axe violations, open and folded (${theme})`, async ({ page }) => {
      await page.goto(story('app-widgetcard--accordion', theme))
      await expect(page.getByText('Fix the gate latch')).toBeVisible()
      expect((await axe(page)).violations).toEqual([])
      await chevron(page, 'Ready to Start').click()
      await expect(page.getByText('Fix the gate latch')).toBeHidden()
      expect((await axe(page)).violations).toEqual([])
    })
  }
})

test.describe('accordion="mobile"', () => {
  test('folds on a phone, and leaves a desktop hub open', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(story('app-widgetlayoutsheet--default'))
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await expect(chevron(page, 'Waiting on')).toHaveAttribute('aria-expanded', 'false')
    await expect(chevron(page, 'Ready to Start')).toHaveAttribute('aria-expanded', 'true')

    await page.setViewportSize({ width: 1280, height: 800 })
    await expect(card(page, 'Waiting on').getByRole('button', { name: 'Waiting on', exact: true })).toHaveCount(0)
    await expect(page.getByText('Parts arrive')).toBeVisible()
  })

  test('a folded card on a phone ends at its header, with no strip under it', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(story('app-widgetlayoutsheet--default'))
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await expect(chevron(page, 'Waiting on')).toHaveAttribute('aria-expanded', 'false')
    for (const title of ['Waiting on', 'Saved links']) {
      const folded = card(page, title)
      const box = await folded.locator('[data-slot="card"]').boundingBox()
      const header = await folded.locator('[data-slot="card-header"]').boundingBox()
      expect(box && header && Math.abs(box.y + box.height - (header.y + header.height))).toBeLessThanOrEqual(1)
    }
    // Opened, the body and the padding under it are back.
    await chevron(page, 'Waiting on').click()
    await expect(page.getByText('Parts arrive')).toBeVisible()
    const box = await card(page, 'Waiting on').locator('[data-slot="card"]').boundingBox()
    const header = await card(page, 'Waiting on').locator('[data-slot="card-header"]').boundingBox()
    expect(box!.y + box!.height - (header!.y + header!.height)).toBeGreaterThan(16)
  })
})

test.describe('Customize sheet', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(story('app-widgetlayoutsheet--default'))
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await expect(page.getByText('Fix the gate latch')).toBeVisible()
  })

  const regionTitles = (page: Page) =>
    page.locator('[data-slot="widget-card"] h2').allTextContents()

  test('Up and Down move a card, the focus staying on the button pressed, and Show hides one', async ({ page }) => {
    await page.getByRole('button', { name: 'Customize' }).click()
    const sheet = page.getByRole('dialog', { name: 'Customize This Page' })
    await expect(sheet).toBeVisible()

    const down = sheet.getByRole('button', { name: 'Move Ready to Start down' })
    await down.focus()
    await page.keyboard.press('Enter')
    await expect(down).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(down).toBeFocused()
    await page.keyboard.press('Enter')
    // At the end it's aria-disabled, and the focus is still on it.
    await expect(down).toHaveAttribute('aria-disabled', 'true')
    await expect(down).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(sheet.locator('[data-widget-id]').last()).toHaveAttribute('data-widget-id', 'ready')

    const up = sheet.getByRole('button', { name: 'Move Garden up' })
    await up.focus()
    await page.keyboard.press('Enter')
    await expect(up).toBeFocused()
    await expect(sheet.locator('[aria-live="polite"]')).toHaveText('Garden, 2 of 4')

    await sheet.getByRole('switch', { name: 'Show Waiting on' }).press('Space')
    await expect(sheet.getByRole('switch', { name: 'Show Waiting on' })).not.toBeChecked()
    expect(await regionTitles(page)).toEqual(['Garden', 'Saved links', 'Ready to Start'])

    // Kept on this device; Reset undoes it.
    await page.reload()
    await expect(page.getByText('Fix the gate latch')).toBeVisible()
    expect(await regionTitles(page)).toEqual(['Garden', 'Saved links', 'Ready to Start'])
    await page.getByRole('button', { name: 'Customize' }).click()
    await page.getByRole('button', { name: 'Reset' }).click()
    expect(await regionTitles(page)).toEqual(['Ready to Start', 'Waiting on', 'Saved links', 'Garden'])
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`zero axe violations, open (${theme})`, async ({ page }) => {
      await page.goto(story('app-widgetlayoutsheet--open', theme))
      await expect(page.getByRole('dialog', { name: 'Customize This Page' })).toBeVisible()
      expect((await axe(page)).violations).toEqual([])
    })
  }
})

test.describe("a hub set up once (the group's storageKey, layout grid, each card's query)", () => {
  test('on a desktop: the grid at the hub card width, each card folds, and a fold is remembered under <key>.<id>', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(story('app-widgetcard--hub-key'))
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    const group = page.locator('[data-slot="widget-card-group"]')
    await expect(group).toHaveAttribute('data-layout', 'grid')
    const min = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hub-card-min-width')) * 16)
    const widths = await page.locator('[data-slot="widget-card"]').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))
    for (const width of widths) expect(width).toBeGreaterThanOrEqual(min)
    const tops = await page.locator('[data-slot="widget-card"]').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)))
    expect(new Set(tops).size).toBe(1)

    // The states from each card's query.
    await expect(card(page, 'Waiting on').getByText('Nothing on hold')).toBeVisible()
    await expect(card(page, 'Saved links').getByText('Connection problem')).toBeVisible()

    await chevron(page, 'Waiting on').click()
    await expect(card(page, 'Waiting on')).toHaveAttribute('data-collapsed', 'true')
    expect(await page.evaluate(() => localStorage.getItem('fixture:hub.waiting:collapsed'))).toBe('true')
    await page.reload()
    await expect(card(page, 'Waiting on')).toHaveAttribute('data-collapsed', 'true')
    await expect(card(page, 'Ready to Start')).not.toHaveAttribute('data-collapsed', 'true')
  })

  test("on a phone: the accordion's open card is remembered", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(story('app-widgetcard--hub-key'))
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await expect(card(page, 'Ready to Start')).not.toHaveAttribute('data-collapsed', 'true')
    await chevron(page, 'Saved links').click()
    await expect(card(page, 'Saved links')).not.toHaveAttribute('data-collapsed', 'true')
    await expect(card(page, 'Ready to Start')).toHaveAttribute('data-collapsed', 'true')
    await page.reload()
    await expect(card(page, 'Saved links')).not.toHaveAttribute('data-collapsed', 'true')
    await expect(card(page, 'Ready to Start')).toHaveAttribute('data-collapsed', 'true')
  })
})
