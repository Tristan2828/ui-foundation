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

// `fill`: <main> is a column, so a page whose root says flex-1 takes what
// the shell leaves, with the offline notice above it or without, and the
// shell is never taller than the window. The story's own padding is
// around the shell, so it's the shell that is measured, not the page.
for (const width of [1280, 390]) {
  test(`fill: the page reaches the bottom of <main>, and the offline notice takes its room from the page (${width}px)`, async ({ page, context }) => {
    await open(page, 'bare-fill', width)
    const heights = () =>
      page.evaluate(() => {
        const main = document.querySelector('main')!
        const box = main.getBoundingClientRect()
        const inside = document.querySelector('[data-testid="bare-page"]')!.getBoundingClientRect()
        return {
          column: document.querySelector('[data-slot="app-shell-column"]')!.getBoundingClientRect().height,
          page: inside.height,
          left: box.bottom - parseFloat(getComputedStyle(main).paddingBottom) - inside.bottom,
        }
      })
    const online = await heights()
    expect(online.column).toBe(800)
    expect(online.left).toBeCloseTo(0, 1)

    await context.setOffline(true)
    const notice = page.locator('[data-slot="offline-notice"]')
    await expect(notice).toContainText('You’re offline')
    const offline = await heights()
    expect(offline.column).toBe(800)
    expect(offline.left).toBeCloseTo(0, 1)
    expect(online.page - offline.page).toBeCloseTo((await notice.boundingBox())!.height, 1)
  })
}

test('without fill, <main> stays a block: a page is as tall as what it holds', async ({ page }) => {
  await open(page, 'bare')
  await expect(page.getByRole('main')).toHaveCSS('display', 'block')
})

test('on a phone: the same, with no bottom bar and nothing sideways', async ({ page }) => {
  await open(page, 'bare', 390)
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Toggle Sidebar' })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
