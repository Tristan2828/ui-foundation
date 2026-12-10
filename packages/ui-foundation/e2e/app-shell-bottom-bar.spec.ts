import AxeBuilder from './axe'
import type { Page } from '@playwright/test'
import { expect, test } from './test'

// AppShell's bottom bar on a phone, on the BottomBar story (a page
// inside Collections): each item, a section's sheet (its entries and
// children, focus inside, Escape and navigation closing it), the content
// padded clear of the bar, nothing at a desktop width, and axe in both
// themes.
const STORY = 'http://localhost:6180/story.html?id=app-appshell--bottom-bar'

const bar = (page: Page) => page.getByRole('navigation', { name: 'Bottom Bar' })

async function openAtPhoneWidth(page: Page, theme?: 'light' | 'dark') {
  await page.setViewportSize({ width: 393, height: 852 })
  await page.goto(theme ? `${STORY}&theme=${theme}` : STORY)
  await expect(bar(page)).toBeVisible()
}

test('a link or a section per item, the one holding the page marked current', async ({ page }) => {
  await openAtPhoneWidth(page)
  await expect(bar(page).getByRole('listitem')).toHaveCount(4)
  await expect(bar(page).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  const collections = bar(page).getByRole('button', { name: 'Collections' })
  await expect(collections).toHaveAttribute('aria-current', 'true')
  await expect(collections).toHaveAttribute('aria-expanded', 'false')
  // A section's shorter label, for the bar.
  await expect(bar(page).getByRole('button', { name: 'Household' })).not.toHaveAttribute('aria-current')
  // At the bottom of the screen, every item a finger's target.
  const box = (await bar(page).boundingBox())!
  expect(box.y + box.height).toBeCloseTo(852, 0)
  for (const item of await bar(page).locator('a, button').all()) expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(44)
})

test("a section opens a sheet of its entries and their children; focus goes in, Escape closes it and returns focus", async ({ page }) => {
  await openAtPhoneWidth(page)
  const collections = bar(page).getByRole('button', { name: 'Collections' })
  await collections.click()
  const sheet = page.getByRole('dialog', { name: 'Collections' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('link')).toHaveText(['YouTube', 'Channels', 'Playlists', 'Comics', 'Series', 'Reading lists'])
  await expect(sheet.getByRole('link', { name: 'Channels' })).toHaveAttribute('aria-current', 'page')
  await expect.poll(() => sheet.evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(collections).toBeFocused()
  await expect(collections).toHaveAttribute('aria-expanded', 'false')
})

test('following a link in the sheet closes it; a link item goes straight to its page', async ({ page }) => {
  await openAtPhoneWidth(page)
  await bar(page).getByRole('button', { name: 'Household' }).click()
  const sheet = page.getByRole('dialog', { name: 'Home and money' })
  await sheet.getByRole('link', { name: 'Accounts' }).click()
  await expect(sheet).toBeHidden()
  await expect(bar(page).getByRole('button', { name: 'Household' })).toHaveAttribute('aria-current', 'true')

  await bar(page).getByRole('link', { name: 'Comics' }).click()
  await expect(bar(page).getByRole('link', { name: 'Comics' })).toHaveAttribute('aria-current', 'page')
  await expect(bar(page).getByRole('button', { name: 'Collections' })).not.toHaveAttribute('aria-current')
})

test("the page's content clears the bar; below an entry the header's back arrow takes the menu button's place", async ({ page }) => {
  await openAtPhoneWidth(page)
  const main = page.locator('[data-slot="sidebar-inset"] > div').last()
  const padding = await main.evaluate((element) => parseFloat(getComputedStyle(element).paddingBottom))
  const height = (await bar(page).boundingBox())!.height
  expect(padding).toBeGreaterThanOrEqual(height + 24)
  // /media/channels/3 is below the Channels entry (e2e/app-shell-standard.spec.ts has the rest).
  await expect(page.getByRole('link', { name: 'Back to Channels' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Toggle Sidebar' })).toBeHidden()
})

test('at a desktop width there is no bar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(STORY)
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible()
  await expect(bar(page)).toBeHidden()
})

for (const theme of ['light', 'dark'] as const) {
  test(`zero axe violations, the bar and a sheet open (${theme})`, async ({ page }) => {
    await openAtPhoneWidth(page, theme)
    // A story's page has no <h1> of its own (the app's screens do).
    const axe = () =>
      new AxeBuilder({ page }).disableRules(['page-has-heading-one']).exclude('[data-base-ui-focus-guard]').analyze()
    expect((await axe()).violations).toEqual([])
    await bar(page).getByRole('button', { name: 'Collections' }).click()
    await expect(page.getByRole('dialog', { name: 'Collections' })).toBeVisible()
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {}))))
    expect((await axe()).violations).toEqual([])
  })
}

// The bar picked on this device (`bottomBarPicker`, the BottomBarPicker
// story): BottomBarSetting on /settings edits it at a laptop width, and
// the phone's bar follows at once and after a reload.
test.describe('the bar picked on this device', () => {
  const PICKER = 'http://localhost:6180/story.html?id=app-appshell--bottom-bar-picker'
  const setting = (page: Page) => page.getByRole('group', { name: 'Phone Bar' })
  const barItems = (page: Page) => bar(page).locator('a, button')
  const phone = (page: Page) => page.setViewportSize({ width: 393, height: 852 })
  const laptop = (page: Page) => page.setViewportSize({ width: 1280, height: 800 })

  async function add(page: Page, name: string) {
    await setting(page).getByRole('combobox', { name: 'Add to the Phone Bar' }).click()
    await page.getByRole('option', { name, exact: true }).click()
  }

  test("starts as the app's bar, and a page added goes on it, kept after a reload", async ({ page }) => {
    await laptop(page)
    await page.goto(PICKER)
    await expect(setting(page).getByRole('listitem')).toHaveText([/Home/, /Collections/, /Search/])
    await expect(setting(page).getByRole('button', { name: 'Reset' })).toBeDisabled()
    await add(page, 'Budget')
    await expect(setting(page).getByRole('listitem')).toHaveText([/Home/, /Collections/, /Search/, /Budget.*Home and money/])

    await phone(page)
    await expect(barItems(page)).toHaveText([/Home/, /Collections/, /Search/, /Budget/])
    await page.reload()
    await expect(barItems(page)).toHaveText([/Home/, /Collections/, /Search/, /Budget/])
  })

  test('the order and removals reach the bar; Reset puts the app’s bar back and forgets the pick', async ({ page }) => {
    await laptop(page)
    await page.goto(PICKER)
    await add(page, 'Budget')
    await setting(page).getByRole('button', { name: 'Move Budget up' }).click()
    await setting(page).getByRole('button', { name: 'Remove Home' }).click()
    await phone(page)
    await expect(barItems(page)).toHaveText([/Collections/, /Budget/, /Search/])

    await laptop(page)
    await setting(page).getByRole('button', { name: 'Reset' }).click()
    await phone(page)
    await expect(barItems(page)).toHaveText([/Home/, /Collections/, /Search/])
    expect(await page.evaluate(() => localStorage.getItem('ui-foundation:bottom-bar'))).toBeNull()
  })

  test('five at most: Add says so once the bar is full', async ({ page }) => {
    await laptop(page)
    await page.goto(PICKER)
    await add(page, 'Budget')
    await add(page, 'Every day')
    await expect(setting(page).getByRole('combobox', { name: 'Add to the Phone Bar' })).toBeDisabled()
    await expect(setting(page).getByRole('combobox', { name: 'Add to the Phone Bar' })).toContainText('Five chosen')
  })

  test('a picked page gone from the nav is left out', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ui-foundation:bottom-bar', JSON.stringify(['/gone', '/news', '/'])))
    await phone(page)
    await page.goto(PICKER)
    await expect(barItems(page)).toHaveText([/News/, /Home/])
  })

  test('without bottomBarPicker the setting draws nothing and a saved pick is ignored', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ui-foundation:bottom-bar', JSON.stringify(['/news'])))
    await phone(page)
    await page.goto('http://localhost:6180/story.html?id=app-appshell--bottom-bar-picker-off')
    await expect(barItems(page)).toHaveText([/Home/, /Collections/, /Search/])
    await expect(setting(page)).toHaveCount(0)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`the setting has no axe violations (${theme})`, async ({ page }) => {
      await laptop(page)
      await page.goto(`${PICKER}&theme=${theme}`)
      await expect(setting(page)).toBeVisible()
      const results = await new AxeBuilder({ page }).include('[data-slot="bottom-bar-setting"]').analyze()
      expect(results.violations).toEqual([])
    })
  }
})
