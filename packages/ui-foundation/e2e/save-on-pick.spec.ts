import type { Locator, Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'

// A control that saves at a pick, refused (SaveOnPick, ActionError's line,
// EntityView's switch fact): the control goes back, the reason is under it
// and tied to it, Try Again sends the same value, and the line wraps
// instead of widening what holds it. The logic alone is tests/save-on-pick.test.ts's.
const story = (id: string, query = '') => `http://localhost:6180/story.html?id=app-saveonpick--${id}${query}`

const REASON = 'The server refused it. Another change to this list is still being saved.'
const lines = (page: Page) => page.locator('[data-slot=action-error][data-look=line]').filter({ hasText: REASON })
const retry = (page: Page) => page.getByRole('button', { name: 'Try Again' })
const width = async (locator: Locator) => (await locator.boundingBox())!.width

type Shape = { name: string; control: (page: Page) => Locator; pick: (page: Page) => Promise<void>; saved: (control: Locator) => Promise<void>; sent: string }

// The four shapes: `at` narrows a table's control to its first row's.
const shapes = (at: string): Shape[] => {
  const label = (field: string) => (at ? `${field}: ${at}` : field)
  const shown = (page: Page) => page.getByRole('switch', { name: label('Shown') })
  const shelf = (page: Page) => page.getByRole('combobox', { name: label('Shelf') })
  const emoji = (page: Page) => page.getByRole('button', { name: label('Emoji') })
  const days = (page: Page) => page.getByRole('group', { name: label('Days') })
  return [
    { name: 'a switch', control: shown, pick: (page) => shown(page).click(), saved: (control) => expect(control).not.toBeChecked(), sent: 'true' },
    {
      name: 'a select',
      control: shelf,
      pick: async (page) => {
        await shelf(page).click()
        await page.getByRole('option', { name: 'Attic' }).click()
      },
      saved: (control) => expect(control).toContainText('Front'),
      sent: '"attic"',
    },
    {
      name: 'an emoji pick',
      control: emoji,
      pick: async (page) => {
        await emoji(page).click()
        await page.getByRole('button', { name: 'Alarm clock' }).first().click()
      },
      saved: (control) => expect(control.locator('img')).toHaveAttribute('alt', '📚'),
      sent: '"⏰"',
    },
    {
      name: 'a toggle group',
      control: days,
      pick: (page) => days(page).getByRole('button', { name: 'Sun' }).click(),
      saved: (control) => expect(control.getByRole('button', { name: 'Sun' })).toHaveAttribute('aria-pressed', 'false'),
      sent: '["Sat","Sun"]',
    },
  ]
}

for (const [place, id, at] of [
  ['a table row', 'in-table', 'Sea Stories'],
  ['a settings row', 'in-settings', ''],
] as const) {
  for (const shape of shapes(at)) {
    test(`${shape.name} in ${place}: refused, it goes back and says why; Try Again sends the same value`, async ({ page }) => {
      await page.goto(story(id))
      const control = shape.control(page)
      const before = (await control.boundingBox())!
      await shape.pick(page)
      await expect(lines(page)).toHaveCount(1)
      await shape.saved(control)
      await expect(control).toHaveAccessibleDescription(new RegExp(`${REASON}$`))
      await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
      const after = (await control.boundingBox())!
      // A settings row's control keeps its place; a table's column may grow to 12rem (below).
      if (!at) expect(Math.abs(after.x + after.width - before.x - before.width)).toBeLessThan(1)
      // Under the control, no wider than what holds it, and nothing scrolls sideways.
      const line = (await lines(page).boundingBox())!
      expect(line.y).toBeGreaterThanOrEqual(after.y + after.height)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false)

      await page.getByRole('button', { name: 'Let Saves Through' }).click()
      await retry(page).click()
      await expect(retry(page)).toHaveCount(0)
      await expect(lines(page)).toHaveCount(0)
      await expect(page.getByTestId('sent')).toHaveText(`${shape.sent} ${shape.sent}`)
    })
  }
}

test('a line makes its table column no wider than the control or 12rem', async ({ page }) => {
  await page.goto(story('in-table'))
  // Shrink-wrapped columns, so each is as wide as it asks to be.
  await page.addStyleTag({ content: '[data-slot=table]{width:auto!important}' })
  const cell = (field: string) => page.locator('td').filter({ has: page.locator(`[aria-label="${field}: Sea Stories"]`) })
  const padding = await cell('Shown').evaluate((td) => parseFloat(getComputedStyle(td).paddingLeft) + parseFloat(getComputedStyle(td).paddingRight))
  await page.getByRole('switch', { name: 'Shown: Sea Stories' }).click()
  await expect(lines(page)).toHaveCount(1)
  expect(Math.abs((await width(cell('Shown'))) - padding - 192)).toBeLessThan(1.5)
  expect((await lines(page).boundingBox())!.height).toBeGreaterThan(40)
})

test('at 390 the line wraps in a settings row and nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(story('in-settings'))
  await page.getByRole('switch', { name: 'Shown' }).click()
  await expect(lines(page)).toHaveCount(1)
  const control = (await page.getByRole('switch', { name: 'Shown' }).boundingBox())!
  const line = (await lines(page).boundingBox())!
  expect(Math.abs(control.x - line.x)).toBeLessThan(1)
  expect(line.y).toBeGreaterThanOrEqual(control.y + control.height)
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false)
})

test('the keyboard: Try Again keeps focus while it runs, and a try that works gives it to the control', async ({ page }) => {
  await page.goto(story('in-table'))
  const shown = page.getByRole('switch', { name: 'Shown: Sea Stories' })
  await shown.press('Space')
  await expect(shown).toBeFocused()
  await expect(lines(page)).toHaveCount(1)
  await page.keyboard.press('Tab')
  await expect(retry(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(retry(page)).toBeDisabled()
  await expect(retry(page)).toBeEnabled()
  await expect(retry(page)).toBeFocused()
  await page.getByRole('button', { name: 'Let Saves Through' }).click()
  await retry(page).press('Enter')
  await expect(lines(page)).toHaveCount(0)
  await expect(shown).toBeChecked()
  await expect(shown).toBeFocused()
})

test('a new pick clears the line', async ({ page }) => {
  await page.goto(story('in-table'))
  const days = page.getByRole('group', { name: 'Days: Sea Stories' })
  await days.getByRole('button', { name: 'Sun' }).click()
  await expect(lines(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Let Saves Through' }).click()
  await days.getByRole('button', { name: 'Sat' }).click()
  await expect(lines(page)).toHaveCount(0)
  await expect(days.getByRole('button', { name: 'Sat' })).toHaveAttribute('aria-pressed', 'false')
})

test('check says why with nothing sent and no Try Again', async ({ page }) => {
  await page.goto(story('check'))
  await page.getByRole('button', { name: 'Sat' }).click()
  await expect(page.getByText('Keep at least one day')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Days' })).toHaveAccessibleDescription('Keep at least one day')
  await expect(retry(page)).toHaveCount(0)
  await expect(page.getByTestId('sent')).toHaveText('nothing')
  await expect(page.getByRole('button', { name: 'Sat' })).toHaveAttribute('aria-pressed', 'true')
})

test('a save refused once the control has gone is a toast', async ({ page }) => {
  await page.goto(story('leaves'))
  await page.getByRole('switch', { name: 'Shown' }).click()
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: `Couldn't change Shown: ${REASON}` })).toBeVisible()
})

test("EntityView's switch fact goes back and says why, with Try Again", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(story('switch-fact'))
  const shared = page.getByRole('switch', { name: 'Shared' })
  await shared.click()
  await expect(shared).toBeChecked()
  await expect(lines(page)).toHaveCount(1)
  await expect(shared).not.toBeChecked()
  await expect(shared).toHaveAccessibleDescription(REASON)
  const rail = (await page.getByRole('complementary').boundingBox())!
  const line = (await lines(page).boundingBox())!
  expect(line.x + line.width).toBeLessThanOrEqual(rail.x + rail.width)
  await page.getByRole('button', { name: 'Let Saves Through' }).click()
  await retry(page).click()
  await expect(lines(page)).toHaveCount(0)
  await expect(shared).toBeChecked()
  await expect(page.getByTestId('sent')).toHaveText('true true')
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  test('Try Again is a 44px target', async ({ page }) => {
    await page.goto(story('lines'))
    expect((await retry(page).first().boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })
})

test('Try Again is at least 24px tall under a mouse', async ({ page }) => {
  await page.goto(story('lines'))
  expect((await retry(page).first().boundingBox())!.height).toBeGreaterThanOrEqual(24)
})

for (const theme of ['light', 'dark'] as const) {
  for (const id of ['in-table', 'in-settings']) {
    test(`refused controls have no axe violations (${id}, ${theme})`, async ({ page }) => {
      await page.goto(story(id, `&theme=${theme}`))
      await page.getByRole('switch', { name: 'Shown' }).first().click()
      await page.getByRole('button', { name: 'Sun' }).first().click()
      await expect(lines(page)).toHaveCount(2)
      // Over the row, so its hover tint is behind the line.
      await lines(page).first().hover()
      const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect(results.violations).toEqual([])
    })
  }
}
