import type { Page } from '@playwright/test'
import { expect, test } from './test'

// A bare shell (AppShell's `frame="bare"`, the app/AppShell Bare story):
// no sidebar and no header, the page filling the window in <main>; still
// the shell's tab title, and its page's own Log Out (useLogOut) is the
// shell's deliberate logout: a clean /login. Axe in both themes is
// e2e/fixtures-visual.spec.ts's COMPOSITE_STORIES.
const story = (id: string) => `http://localhost:6180/story.html?id=app-appshell--${id}`

async function open(page: Page, id: string, width = 1280) {
  await page.setViewportSize({ width, height: 800 })
  await page.goto(story(id))
  await expect(page.getByRole('heading', { level: 1, name: 'Page at /projects/7' })).toBeVisible()
}

test('no sidebar, no header: no Primary nav, no menu button, no search, no theme toggle', async ({ page }) => {
  await open(page, 'bare')
  await expect(page.getByRole('navigation', { name: 'Primary' })).toHaveCount(0)
  await expect(page.locator('[data-sidebar="sidebar"], [data-slot="sidebar"]')).toHaveCount(0)
  await expect(page.getByRole('banner')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Toggle Sidebar' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Toggle Dark Mode' })).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'You are here' })).toHaveCount(0)
})

test('the page is in <main>, and fills the shell with no sidebar beside it', async ({ page }) => {
  await open(page, 'bare')
  const main = page.getByRole('main')
  await expect(main).toHaveCount(1)
  await expect(main.getByRole('heading', { level: 1, name: 'Page at /projects/7' })).toBeVisible()
  const column = await page.locator('[data-slot="app-shell-column"]').boundingBox()
  const box = await main.boundingBox()
  // The shell's column is all of the story's width, and <main> all of it.
  const story = await page.locator('[data-slot="app-shell-column"]').evaluate((element) => {
    const parent = element.parentElement!
    const style = getComputedStyle(parent)
    return parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  })
  expect(column?.width).toBe(story)
  expect(box?.x).toBe(column?.x)
  expect(box?.width).toBe(column?.width)
})

test("the tab's title still comes from the nav", async ({ page }) => {
  await open(page, 'bare')
  await expect(page).toHaveTitle('Projects · Example')
})

test('a trail has no bar: usePageTrail says so, so a view draws its own', async ({ page }) => {
  await open(page, 'bare')
  await expect(page.getByText('Trail in a bar: no')).toBeVisible()
})

test("the page's own version, linking to its PR", async ({ page }) => {
  await open(page, 'bare')
  const version = page.getByRole('main').getByRole('link', { name: 'Version 3655449 · PR #139' })
  await expect(version).toHaveAttribute('href', 'https://github.com/example/app/pull/139')
})

test("the page's own Log Out is a deliberate logout: /login, sent back nowhere", async ({ page }) => {
  await open(page, 'bare')
  await page.getByRole('button', { name: 'Log Out' }).click()
  await expect(page.getByText('Login page, back to: nowhere')).toBeVisible()
})

test('on a phone: the same, with no bottom bar and nothing sideways', async ({ page }) => {
  await open(page, 'bare', 390)
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Toggle Sidebar' })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
