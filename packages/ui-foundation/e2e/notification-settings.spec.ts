import type { Page } from '@playwright/test'
import { expect, test } from './test'

// The notification settings' rows (app/NotificationSettings stories): the
// switch in each status, Send a Test's answers on its own line, and the
// device list: This Device first, "Added <date>", a name renamed in place
// (✓ Saved, blank refused), Remove's confirm then the toast, and at phone
// width the name above the date and Remove. Axe, the token check and the
// glyph check of every story are e2e/fixtures-visual.spec.ts's.
const story = (id: string) => `http://localhost:6180/story.html?id=app-notificationsettings--${id}`

const row = (page: Page, label: string) =>
  page.locator('[data-slot="settings-row"]').filter({ has: page.getByText(label, { exact: true }) })
const device = (page: Page, name: string) => page.locator('[data-slot="notification-device"]').filter({ hasText: name })

test('the card: the switch, Send a Test and the devices, this one first and marked', async ({ page }) => {
  await page.goto(story('default'))
  await expect(page.getByRole('switch', { name: 'On This Device' })).toBeChecked()
  await expect(row(page, 'Send a Test').getByRole('button', { name: 'Send a Test' })).toBeEnabled()
  const devices = page.locator('[data-slot="notification-device"]')
  await expect(devices).toHaveCount(3)
  await expect(devices.first()).toContainText('iPhone, Home Screen app')
  await expect(devices.first()).toContainText('This Device')
  await expect(devices.first()).toContainText('Added Nov 25, 2026')
  await expect(page.getByText('This Device', { exact: true })).toHaveCount(1)
  await expect(device(page, 'Unknown device')).toContainText('Added Oct 28, 2026')
})

test('a name is renamed in place, and a blank one is refused', async ({ page }) => {
  await page.goto(story('devices-many'))
  // By place: while it's open, the name is an input's value, not text.
  // This device, the long name, then the laptop.
  const laptop = page.locator('[data-slot="notification-device"]').nth(2)
  await expect(laptop).toContainText('Windows, Chrome')
  await laptop.getByRole('button', { name: 'Edit Name' }).click()
  const name = laptop.getByRole('textbox', { name: 'Name' })
  await name.fill('   ')
  await page.keyboard.press('Enter')
  await expect(laptop.getByText('Required')).toBeVisible()
  await name.fill('Work laptop')
  await page.keyboard.press('Enter')
  await expect(device(page, 'Work laptop').getByRole('status', { name: 'Save Status' })).toContainText('Saved')
  await expect(device(page, 'Work laptop')).toContainText('Added Nov 2, 2026')
})

test('an unnamed device edits from empty', async ({ page }) => {
  await page.goto(story('devices-many'))
  const old = page.locator('[data-slot="notification-device"]').nth(3)
  await expect(old).toContainText('Unknown device')
  await old.getByRole('button', { name: 'Edit Name' }).click()
  await expect(old.getByRole('textbox', { name: 'Name' })).toHaveValue('')
})

test('Remove asks first, says it cannot be undone, then the row goes and the toast says so', async ({ page }) => {
  await page.goto(story('devices-many'))
  await device(page, 'Windows, Chrome').getByRole('button', { name: 'Remove' }).click()
  const dialog = page.getByRole('dialog', { name: 'Remove Windows, Chrome?' })
  await expect(dialog).toContainText('This can’t be undone.')
  await dialog.getByRole('button', { name: 'Remove' }).click()
  await expect(device(page, 'Windows, Chrome')).toHaveCount(0)
  await expect(page.locator('[data-sonner-toast]')).toContainText('Removed Windows, Chrome')
  await expect(page.locator('[data-slot="notification-device"]')).toHaveCount(3)
})

test('the list says it is loading, empty, failed or unavailable', async ({ page }) => {
  await page.goto(story('devices-loading'))
  await expect(page.locator('[data-slot="notification-devices-loading"]')).toBeVisible()
  await page.goto(story('devices-empty'))
  await expect(page.getByText('No devices get notifications yet.')).toBeVisible()
  await page.goto(story('devices-error'))
  await expect(row(page, 'Devices').getByRole('button', { name: 'Try Again' })).toBeVisible()
  await page.goto(story('devices-unavailable'))
  await expect(row(page, 'Devices')).toContainText('This app’s server doesn’t send notifications yet.')
  await expect(row(page, 'Devices').getByRole('button')).toHaveCount(0)
})

test('the switch can be used only on or off, and says what to do otherwise', async ({ page }) => {
  await page.goto(story('this-device'))
  const card = (label: string) => page.getByRole('region', { name: label, exact: true })
  await expect(card('Off').getByRole('switch')).toBeEnabled()
  await expect(card('Off').getByRole('switch')).not.toBeChecked()
  await expect(card('On').getByRole('switch')).toBeChecked()
  await expect(card('Turning on').getByRole('switch')).toBeDisabled()
  await expect(card('Failed').getByRole('alert')).toContainText("Couldn't reach the app.")
  await expect(card('Working it out').getByRole('switch')).toHaveCount(0)
  const words: [string, string][] = [
    ['Refused', 'Allow them in the site’s settings'],
    ['iPhone in a browser tab', 'Add to Home Screen'],
    ['No push in this browser', 'This browser can’t show reminders.'],
    ['Mock data', 'Reminders need the real backend'],
    ['Push off on the server', 'This app’s server doesn’t send notifications yet.'],
  ]
  for (const [label, text] of words) {
    await expect(card(label).getByRole('switch')).toBeDisabled()
    await expect(card(label).getByRole('switch')).not.toBeChecked()
    await expect(card(label)).toContainText(text)
  }
})

test('Send a Test answers on its own line', async ({ page }) => {
  await page.goto(story('test-sent'))
  const line = page.locator('[data-slot="test-notification-result"]')
  await expect(line).toHaveText('Sent. It should arrive in a few seconds.')
  await expect(line).toHaveAttribute('role', 'status')
  await page.goto(story('test-rate-limited'))
  await expect(line).toHaveText('Wait 42 seconds and try again.')
  await page.goto(story('test-gone'))
  await expect(line).toHaveText('This device can’t be reached any more. Turn it off and on again.')
  await page.goto(story('test-failed'))
  await expect(line).toHaveAttribute('role', 'alert')
  await page.goto(story('test-off'))
  await expect(page.getByRole('button', { name: 'Send a Test' })).toBeDisabled()
  await expect(line).toHaveText('Turn on notifications for this device first.')
})

test.describe('at phone width', () => {
  test.use({ viewport: { width: 393, height: 800 } })

  test('a device reads its name and badge on one line, the date and Remove on the next', async ({ page }) => {
    await page.goto(story('devices-one'))
    const phone = device(page, 'iPhone, Home Screen app')
    const name = (await phone.getByText('iPhone, Home Screen app').boundingBox())!
    const badge = (await phone.getByText('This Device', { exact: true }).boundingBox())!
    const added = (await phone.getByText(/^Added/).boundingBox())!
    const remove = (await phone.getByRole('button', { name: 'Remove' }).boundingBox())!
    expect(Math.abs(name.y + name.height / 2 - (badge.y + badge.height / 2))).toBeLessThan(6)
    expect(added.y).toBeGreaterThan(name.y + name.height)
    expect(Math.abs(added.y + added.height / 2 - (remove.y + remove.height / 2))).toBeLessThan(6)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  })
})
