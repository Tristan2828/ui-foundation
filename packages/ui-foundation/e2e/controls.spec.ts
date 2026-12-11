import AxeBuilder from './axe'
import type { Page } from '@playwright/test'
import { expect, test } from './test'
import { fakeGamepad } from '../src/testing/gamepad'

// useControls in a real browser (app/Controls's Controls story), with the
// stand-in pad of `@tristan2828/ui-foundation/testing`: a key and a button
// each fire an action, a held button repeats, the press that shows a pad
// to the page only connects it, a pad the browser can't map fires
// nothing, the legend's buttons column comes with a pad, and the
// paused-clock recipe of docs/foundation/controls.md. The rules
// themselves are tests/use-controls.test.ts's.
const STORY = 'http://localhost:6180/story.html?id=app-controls--controls'

const count = (page: Page) => page.getByLabel('Count')
const padState = (page: Page) => page.getByTestId('pad-state')
const last = (page: Page) => page.getByTestId('last-action')

// Two frames: long enough for the pad, read on every frame, to be seen.
const frames = (page: Page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))

async function open(page: Page, theme: 'light' | 'dark' = 'light') {
  await page.goto(`${STORY}&theme=${theme}`)
  await expect(count(page)).toHaveText('0')
}

test('a key fires its action, from the key', async ({ page }) => {
  await open(page)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('PageUp')
  await expect(count(page)).toHaveText('11')
  await expect(last(page)).toHaveText('ten from key')
  await page.keyboard.press('r')
  await expect(count(page)).toHaveText('0')
})

test('a button fires its action, from the pad, once a pad is connected', async ({ page }) => {
  const pad = await fakeGamepad(page)
  await open(page)
  await expect(padState(page)).toHaveText('none')
  await pad.connect()
  await expect(padState(page)).toHaveText('connected')
  await pad.press('south')
  await expect(count(page)).toHaveText('1')
  await expect(last(page)).toHaveText('add from pad')
  await pad.press('r1')
  await expect(count(page)).toHaveText('11')
  await pad.press('lsLeft')
  await expect(count(page)).toHaveText('10')
})

test('the press that shows the pad to the page only connects it', async ({ page }) => {
  const pad = await fakeGamepad(page)
  await open(page)
  await pad.hold('south')
  await pad.connect()
  await expect(padState(page)).toHaveText('connected')
  await pad.release('south')
  await frames(page)
  await expect(count(page)).toHaveText('0')
  await expect(last(page)).toHaveText('nothing yet')
  await pad.press('south')
  await expect(count(page)).toHaveText('1')
})

test('a held button with repeat fires again while held', async ({ page }) => {
  const pad = await fakeGamepad(page)
  await open(page)
  await pad.connect()
  await pad.hold('right')
  // 400 ms, then every 130: well past 2 within a second.
  await expect.poll(async () => Number(await count(page).textContent()), { timeout: 3_000 }).toBeGreaterThan(3)
  await pad.release('right')
})

test('a pad the browser cannot map is unsupported and fires nothing', async ({ page }) => {
  const pad = await fakeGamepad(page, { mapping: '' })
  await open(page)
  await pad.connect()
  await expect(padState(page)).toHaveText('unsupported')
  // Each state held for two frames: the pad is read on every frame.
  await pad.hold('south')
  await frames(page)
  await pad.release('south')
  await frames(page)
  await pad.hold('south')
  await frames(page)
  await expect(count(page)).toHaveText('0')
  await expect(page.getByRole('heading', { name: 'Keys', exact: true })).toBeVisible()
})

test("the legend's buttons column comes with a pad and goes with it", async ({ page }) => {
  const pad = await fakeGamepad(page)
  await open(page)
  const legend = page.locator('[data-slot=controls-legend]')
  await expect(legend.getByRole('img')).toHaveCount(0)
  await expect(legend.getByText('Add one')).toBeVisible()
  await pad.connect()
  await expect(page.getByRole('heading', { name: 'Keys and Buttons' })).toBeVisible()
  await expect(legend.getByRole('img', { name: 'A button' })).toBeVisible()
  await expect(legend.getByRole('img', { name: 'D-pad left and right' })).toBeVisible()
  await expect(legend.getByRole('img', { name: 'Left stick left and right' })).toBeVisible()
  await expect(legend.getByRole('img', { name: 'Right bumper' })).toBeVisible()
  await pad.disconnect()
  await expect(padState(page)).toHaveText('none')
  await expect(legend.getByRole('img')).toHaveCount(0)
})

// With the fake clock paused no frame is drawn, so `press()` would wait
// for ever: hold, fastForward, release, fastForward.
test('with a paused clock: hold, fastForward, release, fastForward', async ({ page }) => {
  await page.clock.install()
  const pad = await fakeGamepad(page)
  await open(page)
  await page.clock.pauseAt(Date.now() + 60_000)
  await pad.connect()
  await expect(padState(page)).toHaveText('connected')
  await pad.hold('south')
  await page.clock.fastForward(50)
  await pad.release('south')
  await page.clock.fastForward(50)
  await expect(count(page)).toHaveText('1')
  await pad.hold('south')
  await page.clock.fastForward(50)
  await pad.release('south')
  await page.clock.fastForward(50)
  await expect(count(page)).toHaveText('2')
})

for (const theme of ['light', 'dark'] as const) {
  test(`axe is clean with the pad's column shown (${theme})`, async ({ page }) => {
    const pad = await fakeGamepad(page)
    await open(page, theme)
    if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
    await pad.connect()
    await expect(page.getByRole('heading', { name: 'Keys and Buttons' })).toBeVisible()
    const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
    expect(results.violations).toEqual([])
  })
}
