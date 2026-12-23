import type { Page } from '@playwright/test'
import { expect, test } from './test'
import { waitForTransitions } from '../src/testing/transitions'

// The box AppShell asks for an ended sign-in with (the app/SignInEnded
// stories): over the page in both frames, the page kept and out of reach.
// What waits for the sign-in is template/e2e/sign-in-ended.spec.ts's.
const story = (id: string) => `http://localhost:6180/story.html?id=app-signinended--${id}`

const LAPTOP = { width: 1280, height: 800 }
const PHONE = { width: 393, height: 851 }

const box = (page: Page) => page.getByRole('dialog', { name: 'Your Sign-In Ended' })
const password = (page: Page) => box(page).getByLabel('Password', { exact: true })
const note = (page: Page) => page.locator('textarea')

async function end(page: Page, id: string, size = LAPTOP) {
  await page.setViewportSize(size)
  await page.goto(story(id))
  await note(page).click()
  await page.keyboard.type('Milk and eggs.')
  await expect(box(page)).toBeVisible()
}

for (const [frame, id] of [
  ['full', 'typing-full'],
  ['bare', 'typing'],
] as const) {
  test(`${frame} shell: the page and what was typed stay, and signing in puts the caret back`, async ({ page }) => {
    await end(page, id)
    await expect(box(page)).toContainText('sam@example.com')
    await expect(box(page)).toContainText("What you typed is kept on this page, and saves once you're signed in.")
    await expect(box(page).getByRole('textbox', { name: 'Email' })).toHaveCount(0)
    await expect(note(page)).toHaveValue('Milk and eggs.')
    await expect(note(page)).toBeVisible()

    await expect(password(page)).toBeFocused()
    await page.keyboard.type('right')
    await page.keyboard.press('Enter')
    await expect(box(page)).toHaveCount(0)
    await expect(note(page)).toBeFocused()
    await page.keyboard.type(' Bread')
    await expect(note(page)).toHaveValue('Milk and eggs. Bread')
  })
}

test('the page behind is dimmed, not blurred, and out of reach', async ({ page }) => {
  await end(page, 'typing')
  await expect(page.locator('[data-slot="dialog-overlay"]')).toHaveCSS('backdrop-filter', /^(none|blur\(0px\))$/)
  await expect(page.getByRole('textbox', { name: 'Note' })).toHaveCount(0)
  await expect(password(page)).toBeFocused()
  for (let press = 0; press < 8; press += 1) {
    await page.keyboard.press('Tab')
    expect(await note(page).evaluate((element) => element === document.activeElement)).toBe(false)
  }
})

test('keys still being typed as it opens reach neither the password nor Sign In', async ({ page }) => {
  await page.setViewportSize(LAPTOP)
  await page.goto(story('typing'))
  await note(page).click()
  await page.keyboard.type('Milk. and then bread\tand\nmore\n', { delay: 40 })
  await expect(password(page)).toBeFocused()
  await expect(password(page)).toHaveValue('')
  await expect(box(page).getByText('Password is required')).toHaveCount(0)
  await expect(note(page)).toHaveValue(/^Milk\./)
})

test('Esc and a click outside leave it up, and a page shortcut does nothing behind it', async ({ page }) => {
  await end(page, 'typing')
  await expect(password(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await page.keyboard.press('F2')
  await page.mouse.click(20, 780)
  await page.keyboard.press('F2')
  await expect(box(page)).toBeVisible()
  await expect(page.getByText('Shortcuts used: 0')).toBeVisible()
  await password(page).fill('right')
  await page.keyboard.press('Enter')
  await expect(box(page)).toHaveCount(0)
  await page.keyboard.press('F2')
  await expect(page.getByText('Shortcuts used: 1')).toBeVisible()
})

test('over an open dialog: Esc closes neither, and signing in goes back into the dialog', async ({ page }) => {
  await page.setViewportSize(LAPTOP)
  await page.goto(story('over-a-dialog'))
  await page.getByRole('button', { name: 'Edit' }).click()
  await note(page).click()
  await page.keyboard.type('Milk.')
  await expect(password(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(box(page)).toBeVisible()
  await expect(note(page)).toBeVisible()
  await password(page).fill('right')
  await page.keyboard.press('Enter')
  await expect(box(page)).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Edit the note' })).toBeVisible()
  await expect(note(page)).toBeFocused()
})

test('a wrong password and too many attempts say so in the box', async ({ page }) => {
  await end(page, 'typing')
  await password(page).fill('wrong')
  await box(page).getByRole('button', { name: 'Sign In' }).click()
  await expect(box(page).getByText('Invalid email or password')).toBeVisible()
  await password(page).fill('limited')
  await box(page).getByRole('button', { name: 'Sign In' }).click()
  await expect(box(page).getByText('Too many sign-in attempts. Try again in 5 minutes.')).toBeVisible()
  await expect(box(page).getByRole('button', { name: 'Sign In' })).toBeDisabled()
  await expect(note(page)).toHaveValue('Milk and eggs.')
})

test('two-step sign-in: the code is asked for in the box', async ({ page }) => {
  await end(page, 'two-step')
  await password(page).fill('right')
  await page.keyboard.press('Enter')
  const code = box(page).getByLabel('Authentication Code')
  await expect(code).toBeFocused()
  await code.fill('000000')
  await page.keyboard.press('Enter')
  await expect(box(page).getByText("That code isn't right. Check it and try again.")).toBeVisible()
  await code.fill('123456')
  await page.keyboard.press('Enter')
  await expect(box(page)).toHaveCount(0)
  await expect(note(page)).toBeFocused()
})

test('Sign Out with something unsaved asks first; then a clean /login', async ({ page }) => {
  await end(page, 'typing')
  await box(page).getByRole('button', { name: 'Sign Out' }).click()
  const ask = page.getByRole('dialog', { name: 'Sign out without saving?' })
  await expect(ask).toBeVisible()
  await ask.getByRole('button', { name: 'Go Back' }).click()
  await expect(password(page)).toBeVisible()
  await expect(note(page)).toHaveValue('Milk and eggs.')
  await box(page).getByRole('button', { name: 'Sign Out' }).click()
  await ask.getByRole('button', { name: 'Sign Out' }).click()
  await expect(page.getByText('Login page, back to: nowhere')).toBeVisible()
})

test('Sign Out with nothing unsaved goes at once', async ({ page }) => {
  await page.goto(story('bare'))
  await box(page).getByRole('button', { name: 'Sign Out' }).click()
  await expect(page.getByText('Login page, back to: nowhere')).toBeVisible()
})

test('on a phone: the width of the screen, across the top, above where a keyboard comes up', async ({ page }) => {
  await end(page, 'typing', PHONE)
  // It grows into place.
  await waitForTransitions(page)
  const rect = (await box(page).boundingBox())!
  expect(Math.round(rect.x)).toBe(0)
  expect(Math.round(rect.y)).toBe(0)
  expect(Math.round(rect.width)).toBe(PHONE.width)
  // A phone's keyboard takes about the lower 45% of the screen.
  const signIn = (await box(page).getByRole('button', { name: 'Sign In' }).boundingBox())!
  expect(signIn.y + signIn.height).toBeLessThan(PHONE.height * 0.55)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
