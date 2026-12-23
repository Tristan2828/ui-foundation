import type { Locator, Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'
import { fakeGamepad, type FakeGamepad } from '../src/testing/gamepad'
import { pressOnClock } from '../src/testing/tv'

// The player's chrome in a real browser (TV/Player): it hides on
// Playwright's fake clock and comes back, and the seek bar is drawn where its
// seconds say. The rules alone are tests/tv-player.test.ts's.
type Theme = 'light' | 'dark'
const story = (id: string, theme: Theme = 'dark') => `http://localhost:6180/story.html?id=tv-player--${id}&theme=${theme}&density=extra-large`

const chrome = (page: Page) => page.locator('[data-slot=player-chrome]')
const title = (page: Page) => page.getByRole('heading', { name: 'A Walk Along the Harbour Wall' })
const cursor = (page: Page) => page.locator('[data-slot=player-stage] svg').evaluate((el) => getComputedStyle(el).cursor)

/** Where `inner` starts and ends along `outer`, 0 to 1. */
const along = async (outer: Locator, inner: Locator) => {
  const [a, b] = [(await outer.boundingBox())!, (await inner.boundingBox())!]
  return { from: (b.x - a.x) / a.width, to: (b.x + b.width - a.x) / a.width }
}

// The clock is paused, so the chrome hides only when the test says, and the
// wait starts at the last line's press.
async function open(page: Page) {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  const pad = await fakeGamepad(page)
  await page.goto(story('chrome'))
  await expect(title(page)).toBeVisible()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000))
  await pad.connect()
  await page.clock.runFor(50)
  await page.keyboard.press('ArrowLeft')
  return pad
}

/** Opens the chrome paused, so it stays without a clock. */
async function openPaused(page: Page, theme?: Theme) {
  await page.goto(story('chrome', theme))
  await expect(title(page)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Paused')).toBeVisible()
}

const hide = async (page: Page) => {
  await page.clock.runFor(3_500)
  await expect(title(page)).toBeHidden()
}

test('the chrome hides 3.5 seconds after the last press, and the cursor with it', async ({ page }) => {
  await open(page)
  await page.clock.runFor(3_400)
  await expect(chrome(page)).toHaveAttribute('data-visible', 'true')
  expect(await cursor(page)).not.toBe('none')
  await page.clock.runFor(100)
  await expect(chrome(page)).toHaveAttribute('data-visible', 'false')
  await expect(title(page)).toBeHidden()
  expect(await cursor(page)).toBe('none')
})

test('a key, a pad button and a mouse move each bring it back, for as long again', async ({ page }) => {
  const pad = await open(page)
  for (const wake of [
    () => page.keyboard.press('ArrowRight'),
    () => pressOnClock(page, pad, 'right'),
    () => page.mouse.move(400, 300),
  ]) {
    await hide(page)
    await wake()
    await expect(title(page)).toBeVisible()
    expect(await cursor(page)).not.toBe('none')
    await page.clock.runFor(3_000)
    await expect(chrome(page)).toHaveAttribute('data-visible', 'true')
  }
  // A mouse left lying doesn't wake it as the cursor over it goes.
  await hide(page)
  await page.clock.runFor(10_000)
  await expect(title(page)).toBeHidden()
})

for (const [name, press] of [
  ['the pad', (page: Page, pad: FakeGamepad) => pressOnClock(page, pad, 'south')],
  ['Enter', (page: Page) => page.keyboard.press('Enter')],
] as const) {
  test(`with ${name}: the first press only reveals it, the next acts, and a hold keeps it`, async ({ page }) => {
    const pad = await open(page)
    await hide(page)
    await press(page, pad)
    await expect(title(page)).toBeVisible()
    await expect(page.getByText('Skips one part')).toBeVisible()
    await press(page, pad)
    await expect(page.getByText('Paused')).toBeVisible()
    await page.clock.runFor(60_000)
    await expect(title(page)).toBeVisible()
    await press(page, pad)
    await expect(page.getByText('Skips one part')).toBeVisible()
    await hide(page)
  })
}

test('the hint bar under it says what the buttons do now', async ({ page }) => {
  await openPaused(page)
  const hints = page.locator('[data-slot=player-chrome]').getByRole('list', { name: 'Controls' })
  await expect(hints.getByRole('listitem')).toHaveText(['←→Seek', 'EnterPlay'])
  await page.keyboard.press('Enter')
  await expect(hints.getByRole('listitem').last()).toHaveText('EnterPause')
})

test('the back hint shows the key or the button, by what is in use', async ({ page }) => {
  const pad = await open(page)
  const back = page.locator('[data-slot=player-back]')
  await expect(back.locator('kbd')).toHaveText('Esc')
  await pressOnClock(page, pad, 'right')
  await expect(back.getByRole('img', { name: 'B button' })).toBeVisible()
  await expect(back).toContainText('Home')
})

// The colour drawn at each place along the bar, read from a picture of it,
// so what covers what counts too.
async function coloursAlong(page: Page, bar: Locator, places: number[]) {
  const png = (await bar.screenshot()).toString('base64')
  return page.evaluate(
    async ({ png, places }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      return places.map((at) => context.getImageData(Math.floor(at * image.width), Math.floor(image.height / 2), 1, 1).data.join(' '))
    },
    { png, places },
  )
}

for (const theme of ['light', 'dark'] as const) {
  test(`the seek bar draws its parts where the seconds put them, ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto(story('seek-bars', theme))
    const section = page.getByRole('region', { name: 'Chapters and a segment' })
    const bar = section.getByRole('slider', { name: 'Position' })
    await expect(section).toContainText('7:30')
    await expect(section).toContainText('20:00')
    await expect(bar).toHaveAttribute('aria-valuetext', '7:30 of 20:00')
    await expect(bar).toHaveAttribute('aria-valuenow', '450')

    const played = await along(bar, bar.locator('[data-slot=seek-bar-played]'))
    expect(played.from).toBeCloseTo(0, 2)
    expect(played.to).toBeCloseTo(450 / 1200, 2)
    const segment = await along(bar, bar.locator('[data-slot=seek-bar-segment]'))
    expect(segment.from).toBeCloseTo(750 / 1200, 2)
    expect(segment.to).toBeCloseTo(840 / 1200, 2)

    const seconds = [100, 440, 500, 690, 720, 870, 1100, 760, 830, 300, 600, 900]
    const [played1, played2, loaded1, loaded2, track1, track2, track3, segment1, segment2, ...gaps] = await coloursAlong(
      page,
      bar,
      seconds.map((at) => at / 1200),
    )
    expect(played2).toBe(played1)
    expect(loaded2).toBe(loaded1)
    expect([track2, track3]).toEqual([track1, track1])
    expect(segment2).toBe(segment1)
    // The page shows through each gap, and no two parts look the same.
    expect(new Set(gaps).size).toBe(1)
    expect(new Set([played1, loaded1, track1, segment1, gaps[0]]).size).toBe(5)
  })
}

test('a bar with no duration yet is empty, and a finished one full', async ({ page }) => {
  await page.goto(story('seek-bars'))
  const empty = page.getByRole('region', { name: 'Not loaded' }).getByRole('slider')
  await expect(empty).toHaveAttribute('aria-valuetext', '0:00 of 0:00')
  await expect(empty.locator('[data-slot=seek-bar-played]')).toHaveCSS('width', '0px')
  const full = page.getByRole('region', { name: 'The end' }).getByRole('slider')
  expect((await along(full, full.locator('[data-slot=seek-bar-played]'))).to).toBeCloseTo(1, 2)
})

for (const width of [3840, 1920, 1280]) {
  test(`at ${width} wide the chrome is inside the screen and leaves the picture its upper half`, async ({ page }) => {
    const height = (width * 9) / 16
    await page.setViewportSize({ width, height })
    await openPaused(page)
    // 1rem is 1/120 of the screen, and 12px at the least.
    await expect(page.locator('html')).toHaveCSS('font-size', `${Math.max(12, width / 120)}px`)
    for (const part of ['player-back', 'player-badge', 'player-up-next', 'seek-bar', 'hint-bar']) {
      const box = (await page.locator(`[data-slot=${part}]`).boundingBox())!
      expect(box.x, part).toBeGreaterThan(0)
      expect(box.y, part).toBeGreaterThan(0)
      expect(box.x + box.width, part).toBeLessThan(width)
      expect(box.y + box.height, part).toBeLessThan(height)
    }
    expect((await page.locator('[data-slot=player-up-next]').boundingBox())!.y).toBeGreaterThan(height / 2)
  })
}

for (const theme of ['light', 'dark'] as const) {
  test(`axe passes on the chrome and on the seek bars, ${theme}`, async ({ page }) => {
    const check = async () => {
      const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect(results.violations).toEqual([])
    }
    await openPaused(page, theme)
    await check()
    await page.goto(story('seek-bars', theme))
    await expect(page.getByRole('slider')).toHaveCount(4)
    await check()
  })
}
