import AxeBuilder from './axe'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './test'

// A guide page (design-language.md "A guide page") in the shell, on a hash
// router: `#/guide#plans` is the page's address with a section's id. The
// contents list beside the text and folded above it, landing on a section
// on the first load and from a contents link, Back, the pictures, the
// outline, and "New here?" until the guide is opened or dismissed. Axe at
// 1280 in every palette is e2e/fixtures-visual.spec.ts's; at 390 it's here.
const PALETTES = ['graphite-periwinkle', 'graphite-amber', 'graphite-silver', 'graphite-green', 'palm-lcd'] as const
const story = (id: string, { palette = 'graphite-silver', hash = '' } = {}) =>
  `http://localhost:6180/story.html?id=app-guidepage--${id}&theme=${palette === 'palm-lcd' ? 'light' : 'dark'}` +
  `&palette=${palette}${hash && `#${hash}`}`

const contents = (page: Page) => page.getByRole('navigation', { name: 'On This Page' })
const entry = (page: Page, name: string) => contents(page).getByRole('link', { name, exact: true })
const current = (page: Page) => contents(page).locator('[aria-current="location"]')
const section = (page: Page, id: string) => page.locator(`section#${id}`)
const address = (page: Page) => page.evaluate(() => window.location.hash)
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

async function box(locator: Locator) {
  const found = await locator.boundingBox()
  if (!found) throw new Error('no box')
  return found
}

// A section landed on: its top just under the viewport's top edge, clear of
// it by the 16px scroll margin.
async function expectLandedOn(page: Page, id: string) {
  await expect
    .poll(async () => Math.round((await section(page, id).evaluate((el) => el.getBoundingClientRect().top)) as number))
    .toBeGreaterThanOrEqual(8)
  await expect
    .poll(async () => Math.round((await section(page, id).evaluate((el) => el.getBoundingClientRect().top)) as number))
    .toBeLessThanOrEqual(24)
}

// `domcontentloaded`: a test that holds the pictures back would otherwise
// wait for a load event that never comes.
async function open(page: Page, url: string) {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'How Picker Works', level: 1 })).toBeVisible()
}

test.describe('on a laptop', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('the outline is the title as h1 and each section as h2, the group labels no heading', async ({ page }) => {
    await open(page, story('default'))
    const headings = page.locator('[data-slot="guide-page"]').getByRole('heading')
    await expect(headings).toHaveText(['How Picker Works', 'Start Here', 'Lists', 'Spin the Wheel', 'Plans', 'Sharing a List', 'Settings'])
    const levels = await headings.evaluateAll((all) => all.map((el) => Number(el.tagName.slice(1))))
    expect(levels).toEqual([1, 2, 2, 2, 2, 2, 2])
    await expect(page.getByRole('group', { name: 'Good to Know' })).toBeVisible()
  })

  test('On This Page is beside the text, follows it down and marks the section in view', async ({ page }) => {
    await open(page, story('default'))
    await expect(contents(page)).toBeVisible()
    await expect(contents(page).getByRole('button')).toBeHidden()
    await expect(contents(page).getByRole('link')).toHaveText([
      'Start Here',
      'Lists',
      'Spin the Wheel',
      'Plans',
      'Sharing a List',
      'Settings',
    ])
    await expect(current(page)).toHaveText('Start Here')
    const text = await box(page.locator('[data-slot="guide-body"]'))
    const list = await box(contents(page))
    expect(list.x).toBeGreaterThan(text.x + text.width)
    expect(text.width).toBeLessThanOrEqual(672 + 1)

    // Scrolled by the wheel, it stays on screen and marks the section whose
    // top has passed the line.
    await page.mouse.move(400, 400)
    const spinTop = await section(page, 'spin-the-wheel').evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
    await page.evaluate((y) => window.scrollTo(0, y - 40), spinTop)
    await expect(current(page)).toHaveText('Spin the Wheel')
    const after = await box(contents(page))
    expect(after.y).toBeGreaterThanOrEqual(0)
    expect(after.y).toBeLessThan(40)
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(current(page)).toHaveText('Start Here')
  })

  test('an address with a section lands on it on the first load, and marks it', async ({ page }) => {
    await open(page, story('default', { hash: '/guide#spin-the-wheel' }))
    await expectLandedOn(page, 'spin-the-wheel')
    await expect(current(page)).toHaveText('Spin the Wheel')
  })

  test('a section at the foot that cannot reach the top is still the one marked', async ({ page }) => {
    await open(page, story('default', { hash: '/guide#sharing' }))
    await expect(section(page, 'sharing')).toBeInViewport()
    await expect(current(page)).toHaveText('Sharing a List')
  })

  test('a contents link moves the address, lands on its section and takes focus there; Back goes back', async ({ page }) => {
    await open(page, story('default'))
    await entry(page, 'Spin the Wheel').click()
    await expect.poll(() => address(page)).toBe('#/guide#spin-the-wheel')
    await expectLandedOn(page, 'spin-the-wheel')
    await expect(current(page)).toHaveText('Spin the Wheel')
    await expect(section(page, 'spin-the-wheel').getByRole('heading', { level: 2 })).toBeFocused()

    await entry(page, 'Lists').click()
    await expect.poll(() => address(page)).toBe('#/guide#lists')
    await expectLandedOn(page, 'lists')
    await expect(current(page)).toHaveText('Lists')

    await page.goBack()
    await expect.poll(() => address(page)).toBe('#/guide#spin-the-wheel')
    await expectLandedOn(page, 'spin-the-wheel')
    await expect(current(page)).toHaveText('Spin the Wheel')

    // A section near the foot, which can't reach the top, is still on
    // screen and marked.
    await entry(page, 'Plans').click()
    await expect(section(page, 'plans')).toBeInViewport()
    await expect(current(page)).toHaveText('Plans')
  })

  test('a picture loads lazily, keeps its space, and opens full screen', async ({ page }) => {
    await open(page, story('default'))
    const pictures = page.locator('[data-slot="guide-picture"] img')
    await expect(pictures).toHaveCount(2)
    await expect(pictures.first()).toHaveAttribute('loading', 'lazy')

    await page.getByRole('button', { name: 'Open Picture: Spin the Wheel' }).click()
    const viewer = page.getByRole('dialog', { name: 'How Picker Works: Pictures' })
    await expect(viewer).toBeVisible()
    await expect(viewer.getByRole('img', { name: 'The wheel with three slices, about to spin' })).toBeVisible()
    await expect(viewer.getByText('2 of 2', { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
    await expect(page.getByRole('button', { name: 'Open Picture: Spin the Wheel' })).toBeFocused()
  })

  test("a picture that hasn't loaded keeps its space, so landing on a section below it holds", async ({ page }) => {
    // The pictures never arrive.
    await page.route('**/guide/*.svg', () => {})
    await open(page, story('default', { hash: '/guide#plans' }))
    for (const picture of await page.locator('[data-slot="guide-picture"] img').all()) {
      const shown = await box(picture)
      expect(shown.width / shown.height).toBeCloseTo(1.6, 2)
      expect(shown.width).toBeGreaterThan(600)
    }
    await expect(section(page, 'plans')).toBeInViewport()
  })

  test('a section links to its screen after its words', async ({ page }) => {
    await open(page, story('default'))
    await section(page, 'plans').getByRole('link', { name: 'Open Plans' }).click()
    await expect.poll(() => address(page)).toBe('#/plans')
    await expect(page.getByText('Another screen')).toBeVisible()
  })

  test('with no pictures, and with no opening steps', async ({ page }) => {
    await open(page, story('no-pictures'))
    await expect(page.locator('[data-slot="guide-picture"]')).toHaveCount(0)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await open(page, story('groups-only'))
    await expect(page.locator('#start-here')).toHaveCount(0)
    await expect(contents(page).getByRole('link').first()).toHaveText('Lists')
    await expect(current(page)).toHaveText('Lists')
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('On This Page is folded at the top; a link folds it again and lands on its section', async ({ page }) => {
    await open(page, story('default'))
    expect(await sideways(page)).toBe(0)
    const toggle = contents(page).getByRole('button', { name: 'On This Page' })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(entry(page, 'Plans')).toBeHidden()
    const title = await box(page.getByRole('heading', { level: 1 }))
    const start = await box(page.getByRole('heading', { name: 'Start Here' }))
    const fold = await box(toggle)
    expect(fold.y).toBeGreaterThan(title.y)
    expect(fold.y).toBeLessThan(start.y)
    expect(fold.height).toBeGreaterThanOrEqual(40)

    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await entry(page, 'Spin the Wheel').click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect.poll(() => address(page)).toBe('#/guide#spin-the-wheel')
    await expectLandedOn(page, 'spin-the-wheel')
  })

  test("the phone's picture, no taller than most of the screen, its space kept before it loads", async ({ page }) => {
    await page.route('**/guide/*.svg', () => {})
    await open(page, story('default'))
    for (const picture of await page.locator('[data-slot="guide-picture"] img').all()) {
      const waiting = await box(picture)
      expect(Math.round(waiting.height)).toBe(Math.round(844 * 0.7))
      expect(waiting.width / waiting.height).toBeCloseTo(390 / 844, 2)
    }
    await page.unrouteAll({ behavior: 'ignoreErrors' })

    await open(page, story('default', { hash: '/guide#lists' }))
    const picture = section(page, 'lists').locator('img')
    await expect.poll(() => picture.evaluate((img) => (img as HTMLImageElement).currentSrc)).toMatch(/\/guide\/lists-phone\.svg$/)
    const shown = await box(picture)
    expect(shown.height).toBeLessThanOrEqual(844 * 0.7 + 1)
    expect(shown.width / shown.height).toBeCloseTo(390 / 844, 2)
  })

  for (const palette of PALETTES) {
    for (const id of ['default', 'pointer']) {
      test(`${id} has zero axe violations at 390 (${palette})`, async ({ page }) => {
        await page.goto(story(id, { palette }))
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        if (id === 'pointer') await expect(page.getByText('New here?')).toBeVisible()
        const results = await new AxeBuilder({ page }).analyze()
        expect(results.violations).toEqual([])
      })
    }
  }
})

test.describe('"New here?"', () => {
  test('shows until dismissed, and stays dismissed on this device', async ({ page }) => {
    await page.goto(story('pointer'))
    const pointer = page.getByText('New here? The guide shows what it does.')
    await expect(pointer).toBeVisible()
    await page.getByRole('button', { name: 'Dismiss' }).click()
    await expect(pointer).toBeHidden()
    expect(await page.evaluate(() => localStorage.getItem('guide-fixture:guide.seen'))).toBe('true')
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible()
    await expect(pointer).toBeHidden()
  })

  test('opening the guide, by its link or any other way, marks it seen', async ({ page }) => {
    await page.goto(story('default'))
    await expect(page.getByRole('heading', { name: 'How Picker Works' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('guide-fixture:guide.seen'))).toBe('true')

    await page.evaluate(() => localStorage.clear())
    await page.goto(story('pointer'))
    await page.getByRole('link', { name: 'Open the Guide' }).click()
    await expect(page.getByRole('heading', { name: 'How Picker Works' })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible()
    await expect(page.getByText('New here?')).toBeHidden()
  })
})
