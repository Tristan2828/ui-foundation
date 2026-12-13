import type { Page } from '@playwright/test'
import { expect, test } from './test'
import AxeBuilder from './axe'

// DateChoices (app/DateChoices stories): a row's ⋯ "move to" picker, the
// app's choices and then the month, as a dialog in DateField's look and
// keyboard. The row sits on Wed Nov 25, 2026, which is also the story's
// today.
const story = (id: string) => `http://localhost:6180/story.html?id=app-datechoices--${id}`

const popup = (page: Page) => page.getByRole('dialog', { name: 'Move Water the plants' })
const trigger = (page: Page) => page.getByRole('button', { name: 'Move Water the plants' })
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement
    return el?.getAttribute('aria-label') ?? el?.textContent ?? ''
  })

test.use({ locale: 'en-US', timezoneId: 'America/Chicago' })

test.describe('DateChoices', () => {
  test('a dialog with its choices (label, muted value), then the month on the day it is on', async ({ page }) => {
    await page.goto(story('move-to'))
    await trigger(page).click()
    await expect(popup(page)).toBeVisible()
    await expect(page.getByRole('menu')).toHaveCount(0)
    const rows = popup(page).getByRole('group', { name: 'Move to' })
    await expect(rows.getByRole('button')).toHaveText(['Morning 7:00 AM', 'Work 1:00 PM', 'Evening 5:00 PM', 'Night 8:00 PM', 'Tomorrow Thu, Nov 26'])
    await expect(rows.getByRole('button', { name: 'Morning, 7:00 AM' })).toBeDisabled()
    await expect(rows.getByRole('button', { name: 'Tomorrow, Thu, Nov 26' }).locator('span').last()).toHaveClass(/text-muted-foreground/)
    await expect(popup(page).getByRole('grid')).toBeVisible()
    await expect(popup(page).getByRole('grid')).toHaveAccessibleName(/November 2026/)
    // The day it is on is chosen; the story's today is ringed (react-day-picker's today modifier).
    await expect(popup(page).locator('[data-selected="true"] button')).toHaveText('25')
    await expect(popup(page).locator('[data-today="true"] button')).toHaveText('25')
  })

  test('a choice runs its own work and closes, focus back on the trigger', async ({ page }) => {
    await page.goto(story('move-to'))
    await trigger(page).click()
    await popup(page).getByRole('button', { name: 'Work, 1:00 PM' }).click()
    await expect(popup(page)).toHaveCount(0)
    await expect(page.getByTestId('did')).toHaveText('Work')
    await expect(trigger(page)).toBeFocused()
  })

  test('a day picked in the month runs onPick and closes', async ({ page }) => {
    await page.goto(story('move-to'))
    await trigger(page).click()
    // The month moves on with its next button, and stays open.
    await popup(page).getByRole('button', { name: /Next Month/ }).click()
    await expect(popup(page).getByRole('grid')).toHaveAccessibleName(/December 2026/)
    await popup(page).getByRole('button', { name: /December 3, 2026/ }).click()
    await expect(popup(page)).toHaveCount(0)
    await expect(page.getByTestId('did')).toHaveText('picked 2026-12-03')
    await expect(page.getByTestId('row-day')).toHaveText('Thu, Dec 3')
  })

  test('keyboard: opens on the first choice that can be pressed, Tab through the choices to the month, arrows move the day, Enter picks', async ({ page }) => {
    await page.goto(story('move-to'))
    await trigger(page).focus()
    await page.keyboard.press('Enter')
    await expect(popup(page)).toBeVisible()
    // Morning has ended (disabled), so Work is first.
    expect(await focused(page)).toBe('Work, 1:00 PM')
    for (const name of ['Evening, 5:00 PM', 'Night, 8:00 PM', 'Tomorrow, Thu, Nov 26']) {
      await page.keyboard.press('Tab')
      expect(await focused(page)).toBe(name)
    }
    await page.keyboard.press('Tab')
    expect(await focused(page)).toMatch(/Previous Month/)
    await page.keyboard.press('Tab')
    expect(await focused(page)).toMatch(/Next Month/)
    await page.keyboard.press('Tab')
    expect(await focused(page)).toMatch(/November 25, 2026/)
    await page.keyboard.press('ArrowRight')
    expect(await focused(page)).toMatch(/November 26, 2026/)
    await page.keyboard.press('ArrowDown')
    expect(await focused(page)).toMatch(/December 3, 2026/)
    await page.keyboard.press('Enter')
    await expect(popup(page)).toHaveCount(0)
    await expect(page.getByTestId('did')).toHaveText('picked 2026-12-03')
    await expect(trigger(page)).toBeFocused()
  })

  test('keyboard: Escape closes with nothing done, focus back on the trigger', async ({ page }) => {
    await page.goto(story('move-to'))
    await trigger(page).click()
    await expect(popup(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(popup(page)).toHaveCount(0)
    await expect(page.getByTestId('did')).toHaveText('nothing yet')
    await expect(trigger(page)).toBeFocused()
  })

  test('with no choices it is the month alone, opening on the day', async ({ page }) => {
    await page.goto(story('calendar-only'))
    await trigger(page).click()
    await expect(popup(page).locator('[data-slot="date-choices-rows"]')).toHaveCount(0)
    expect(await focused(page)).toMatch(/November 25, 2026/)
  })

  test('weeks start on the app’s day', async ({ page }) => {
    await page.goto(story('weeks-from-sunday'))
    await trigger(page).click()
    await expect(popup(page).locator('thead th').first()).toHaveAttribute('aria-label', 'Sunday')
  })

  for (const theme of ['light', 'dark']) {
    test(`open, with its choices, has zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(`${story('move-to')}&theme=${theme}`)
      await trigger(page).click()
      await expect(popup(page).getByRole('grid')).toBeVisible()
      const results = await new AxeBuilder({ page })
        .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
        .analyze()
      expect(results.violations).toEqual([])
    })
  }

  test('icon groups: a row of icon-only buttons under each heading, named and tooltipped for label and value, tinted, greyed when disabled', async ({ page }) => {
    await page.goto(story('icon-groups'))
    await trigger(page).click()
    const days = popup(page).getByRole('group', { name: 'Day' })
    const blocks = popup(page).getByRole('group', { name: 'Block' })
    await expect(days.locator('[data-slot="date-choice"]')).toHaveCount(4)
    await expect(blocks.locator('[data-slot="date-choice"]')).toHaveCount(4)
    // Icons alone: no words drawn on the buttons.
    await expect(days.locator('[data-slot="date-choice"]').first()).toHaveText('')
    const tomorrow = days.getByRole('button', { name: 'Tomorrow, Thu, Nov 26', exact: true })
    await expect(tomorrow.locator('svg')).toHaveClass(/text-category-2/)
    // The row is on today, so Today is greyed, not pressable, and untinted.
    const todayButton = days.getByRole('button', { name: 'Today, Wed, Nov 25', exact: true })
    await expect(todayButton).toBeDisabled()
    await expect(todayButton.locator('svg')).not.toHaveClass(/text-category-/)
    await expect(blocks.getByRole('button', { name: 'Morning, 7:00 AM' })).toBeDisabled()
    // Each its tooltip, "label · value".
    await tomorrow.hover()
    await expect(page.getByText('Tomorrow · Thu, Nov 26')).toBeVisible()
    // Folded: no month until its button is pressed.
    await expect(popup(page).getByRole('grid')).toHaveCount(0)
    // Skip, at the foot, under the groups.
    const skip = popup(page).getByRole('button', { name: 'Skip', exact: true })
    await expect(skip).toBeVisible()
    const skipBox = (await skip.boundingBox())!
    const blocksBox = (await blocks.boundingBox())!
    expect(skipBox.y).toBeGreaterThan(blocksBox.y + blocksBox.height - 1)
    await expect(popup(page).locator('[data-slot="date-choices-actions"]')).toBeVisible()
  })

  test('an icon choice runs its own work and closes', async ({ page }) => {
    await page.goto(story('icon-groups'))
    await trigger(page).click()
    await popup(page).getByRole('button', { name: 'This Weekend, Sat, Nov 28' }).click()
    await expect(popup(page)).toHaveCount(0)
    await expect(page.getByTestId('did')).toHaveText('This Weekend')
    await expect(page.getByTestId('row-day')).toHaveText('Sat, Nov 28')
    await expect(trigger(page)).toBeFocused()
  })

  test('the folded month opens under the first icons group from its button there, folds again, and a day picked closes', async ({ page }) => {
    await page.goto(story('icon-groups'))
    await trigger(page).click()
    const days = popup(page).getByRole('group', { name: 'Day' })
    const blocks = popup(page).getByRole('group', { name: 'Block' })
    const toggle = days.getByRole('button', { name: 'Pick a Day' })
    // At the end of the Day group's row.
    await expect(days.getByRole('button').last()).toHaveAccessibleName('Pick a Day')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(toggle).toBeFocused()
    const grid = popup(page).getByRole('grid')
    await expect(grid).toBeVisible()
    // Between the Day group and the Block group.
    const gridBox = (await grid.boundingBox())!
    expect(gridBox.y).toBeGreaterThan((await days.boundingBox())!.y)
    expect(gridBox.y).toBeLessThan((await blocks.boundingBox())!.y)
    await toggle.click()
    await expect(grid).toHaveCount(0)
    await toggle.click()
    await popup(page).getByRole('button', { name: /Next Month/ }).click()
    await popup(page).getByRole('button', { name: /December 3, 2026/ }).click()
    await expect(popup(page)).toHaveCount(0)
    await expect(page.getByTestId('did')).toHaveText('picked 2026-12-03')
    // Opened again, it starts folded.
    await trigger(page).click()
    await expect(popup(page).getByRole('grid')).toHaveCount(0)
  })

  test('with groups of lines, the folded month’s button is a line under them', async ({ page }) => {
    await page.goto(story('folded-under-lines'))
    await trigger(page).click()
    const toggle = popup(page).getByRole('button', { name: 'Pick a Day' })
    await expect(toggle).toHaveText('Pick a Day')
    const toggleBox = (await toggle.boundingBox())!
    const blocksBox = (await popup(page).getByRole('group', { name: 'Block' }).boundingBox())!
    expect(toggleBox.y).toBeGreaterThan(blocksBox.y + blocksBox.height - 1)
    await toggle.click()
    await expect(popup(page).getByRole('grid')).toBeVisible()
    // Lines with icons keep their words and values.
    await expect(popup(page).getByRole('group', { name: 'Day' }).getByRole('button', { name: 'Tomorrow, Thu, Nov 26' })).toHaveText('Tomorrow Thu, Nov 26')
  })

  test("calendar 'none': no month and no button for it, an action's line runs its work", async ({ page }) => {
    await page.goto(story('no-calendar'))
    await trigger(page).click()
    await expect(popup(page).getByRole('group', { name: 'Block' })).toBeVisible()
    await expect(popup(page).getByRole('group', { name: 'Day' })).toHaveCount(0)
    await expect(popup(page).getByRole('grid')).toHaveCount(0)
    await expect(popup(page).getByRole('button', { name: 'Pick a Day' })).toHaveCount(0)
    const skip = popup(page).getByRole('button', { name: 'Skip Today' })
    await expect(skip).toHaveText('Skip Today')
    await expect(skip.locator('svg')).toHaveCount(1)
    await skip.click()
    await expect(popup(page)).toHaveCount(0)
    await expect(page.getByTestId('did')).toHaveText('Skip')
  })

  test('icon groups, keyboard: opens on the first choice that can be pressed, Tab through the buttons, the month and the actions; Escape closes', async ({ page }) => {
    await page.goto(story('icon-groups'))
    await trigger(page).focus()
    await page.keyboard.press('Enter')
    await expect(popup(page)).toBeVisible()
    // Today is greyed, so Tomorrow is first.
    expect(await focused(page)).toBe('Tomorrow, Thu, Nov 26')
    for (const name of ['This Weekend, Sat, Nov 28', 'Next Week, Mon, Nov 30', 'Pick a Day']) {
      await page.keyboard.press('Tab')
      expect(await focused(page)).toBe(name)
    }
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    expect(await focused(page)).toMatch(/Previous Month/)
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    expect(await focused(page)).toMatch(/November 25, 2026/)
    for (const name of ['Work, 1:00 PM', 'Evening, 5:00 PM', 'Night, 8:00 PM', 'Skip']) {
      await page.keyboard.press('Tab')
      expect(await focused(page)).toBe(name)
    }
    await page.keyboard.press('Escape')
    await expect(popup(page)).toHaveCount(0)
    await expect(page.getByTestId('did')).toHaveText('nothing yet')
    await expect(trigger(page)).toBeFocused()
  })

  for (const theme of ['light', 'dark']) {
    test(`icon groups with the month open and an action have zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(`${story('icon-groups')}&theme=${theme}`)
      await trigger(page).click()
      await popup(page).getByRole('button', { name: 'Pick a Day' }).click()
      await expect(popup(page).getByRole('grid')).toBeVisible()
      const results = await new AxeBuilder({ page })
        .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
        .analyze()
      expect(results.violations).toEqual([])
    })
  }
})
