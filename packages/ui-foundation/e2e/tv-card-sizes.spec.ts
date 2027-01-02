import type { Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'
import { fakeGamepad } from '../src/testing/gamepad'
import { tvFocus } from '../src/testing/tv'

// A MediaCard's words and badges from its shape's custom properties
// (TV/Screens, Small Cards): two title lines at rest, more of a longer one on
// the focused card (four in a shelf, three in a grid) with nothing else moving
// and nothing below covered, small badges, and a card with none of them set as
// it always was.
const STORY = 'http://localhost:6180/story.html'

const item = (page: Page, key: string) => page.locator(`[data-focus-item="${key}"]`)
const words = (page: Page, key: string) => item(page, key).locator('[data-focus-over]')
const titleOf = (page: Page, key: string) => item(page, key).locator('[data-tv-title]')

type OpenOptions = { story?: string; path?: string; theme?: 'light' | 'dark'; width?: number }
async function open(page: Page, start: string, { story = 'small-cards', path = '/', theme = 'dark', width = 1920 }: OpenOptions = {}) {
  await page.setViewportSize({ width, height: (width * 9) / 16 })
  // The ring's glide and the page's are not what is measured here.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const pad = await fakeGamepad(page)
  await page.goto(`${STORY}?id=tv-screens--${story}&theme=${theme}#${path}`)
  const tv = tvFocus(page)
  await tv.expectKey(start)
  await page.evaluate(() => document.fonts.ready.then(() => {}))
  await pad.connect()
  return { pad, tv }
}

const linesOf = (page: Page, key: string) =>
  titleOf(page, key).evaluate((el) => Math.round(el.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(el).lineHeight)))
// Less than half a line over: letters reach a little past their own line.
const isWhole = (page: Page, key: string) =>
  titleOf(page, key).evaluate((el) => el.scrollHeight - el.clientHeight < Number.parseFloat(getComputedStyle(el).lineHeight) / 2)
const heightOf = async (page: Page, key: string) => (await item(page, key).boundingBox())!.height

// Each item's box in its page, so a scroll changes none, and the page's own length.
const layout = (page: Page) =>
  page.locator('[data-focus-group="content"]').evaluate((content) => ({
    height: content.scrollHeight,
    items: Array.from(content.querySelectorAll('[data-focus-item], h2'), (el) => {
      const { top, height } = el.getBoundingClientRect()
      return [Math.round(top + content.scrollTop), Math.round(height)]
    }),
  }))

// The words' corners and their middle, with what is drawn over each point.
const isOnTop = (page: Page, key: string) =>
  words(page, key).evaluate((el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect()
    const points = [
      [left + 2, top + 2],
      [right - 2, bottom - 2],
      [left + 2, bottom - 2],
      [(left + right) / 2, (top + bottom) / 2],
    ]
    return points.every(([x, y]) => {
      const hit = document.elementFromPoint(x, y)
      return hit !== null && el.contains(hit)
    })
  })

for (const width of [1920, 3840]) {
  test(`at rest a title takes two lines at most, and a short one keeps no empty line, at ${width} wide`, async ({ page }) => {
    await open(page, 'wide-1', { width })
    const rem = width / 120
    // Two lines, then cut; one; one long word broken; none of them focused.
    expect([await linesOf(page, 'wide-4'), await linesOf(page, 'wide-2'), await linesOf(page, 'wide-3')]).toEqual([2, 1, 2])
    expect(await isWhole(page, 'wide-4')).toBe(false)
    const gapUnder = (key: string) =>
      item(page, key).evaluate((el) => el.querySelector('[data-tv-meta]')!.getBoundingClientRect().top - el.querySelector('[data-tv-title]')!.getBoundingClientRect().bottom)
    for (const key of ['wide-2', 'wide-4', 'tall-2', 'tall-4']) expect(await gapUnder(key), key).toBeCloseTo(0.1 * rem, 0)
    await expect(titleOf(page, 'wide-4')).toHaveCSS('font-size', `${1.125 * rem}px`)
    await expect(item(page, 'wide-4').locator('[data-tv-meta]')).toHaveCSS('font-size', `${1.0625 * rem}px`)
  })

  test(`the focused card shows more of its title over the gap below, and nothing moves, at ${width} wide`, async ({ page }) => {
    const { pad, tv } = await open(page, 'wide-1', { width })
    expect(await linesOf(page, 'wide-1')).toBeGreaterThan(2)
    expect(await isWhole(page, 'wide-1')).toBe(true)
    expect(await isOnTop(page, 'wide-1')).toBe(true)
    const before = await layout(page)
    const at = (await item(page, 'wide-1').boundingBox())!
    const drawn = (await words(page, 'wide-1').boundingBox())!
    expect(drawn.width).toBeCloseTo(at.width, 0)
    expect(drawn.y + drawn.height).toBeGreaterThan(at.y + at.height + 1)

    // One that fits is like any other.
    await pad.press('right')
    await tv.expectKey('wide-2')
    expect(await linesOf(page, 'wide-1')).toBe(2)
    expect(await linesOf(page, 'wide-2')).toBe(1)
    expect(await layout(page)).toEqual(before)

    // Longer than four lines is cut there.
    await pad.press('right')
    await pad.press('right')
    await tv.expectKey('wide-4')
    expect(await linesOf(page, 'wide-4')).toBe(4)
    expect(await isOnTop(page, 'wide-4')).toBe(true)
    expect(await layout(page)).toEqual(before)

    // Another shape has its own, and a part of the page can go back to one line.
    await pad.press('down')
    await expect(tv.focused()).toHaveAttribute('data-focus-item', /^tall-/)
    expect(await layout(page)).toEqual(before)
    await pad.press('down')
    await expect(tv.focused()).toHaveAttribute('data-focus-item', /^plain-/)
    expect(await linesOf(page, 'plain-1')).toBe(1)
    await expect(titleOf(page, 'plain-1')).toHaveCSS('white-space', 'nowrap')
    expect(await layout(page)).toEqual(before)
  })
}

// The density's own type in place of the small one.
const DEFAULT_TYPE = `[style*="--tv-landscape-title-lines: 2"] {
  ${['landscape', 'portrait'].flatMap((shape) => ['title-size', 'title-leading', 'meta-size', 'meta-leading'].map((name) => `--tv-${shape}-${name}: initial !important;`)).join(' ')}
}`
const setLines = (shape: string, lines: number) => `[style*="--tv-landscape-title-lines: 2"] { --tv-${shape}-title-lines: ${lines} !important; }`

// From the foot of what the focused card's words draw, their background's spread too, to the top of what is below.
const clearance = (page: Page, key: string, below: string) =>
  words(page, key).evaluate((el, selector) => {
    const next = selector.startsWith('h2:') ? Array.from(document.querySelectorAll('h2')).find((h) => h.textContent === selector.slice(3)) : document.querySelector(selector)
    const spread = Math.max(
      0,
      ...getComputedStyle(el)
        .boxShadow.replace(/\w+\([^)]*\)/g, '')
        .split(',')
        .map((shadow) => shadow.match(/-?[\d.]+(?=px)/g)?.map(Number) ?? [0, 0, 0, 0])
        .map(([, y, blur, size]) => y + blur + size),
    )
    return next!.getBoundingClientRect().top - el.getBoundingClientRect().bottom - spread
  }, below)

for (const width of [1920, 3840]) {
  test(`in a shelf the focused words end above the next heading, at ${width} wide`, async ({ page }) => {
    const { pad, tv } = await open(page, 'wide-1', { width })
    for (let i = 0; i < 3; i++) await pad.press('right')
    await tv.expectKey('wide-4')
    expect(await linesOf(page, 'wide-4')).toBe(4)
    expect(await clearance(page, 'wide-4', 'h2:Portrait')).toBeGreaterThan(0)
    // The density's own type is too tall for four; with three it is clear.
    await page.addStyleTag({ content: `${DEFAULT_TYPE} :root { --tv-focus-title-lines: 3; }` })
    await expect.poll(() => linesOf(page, 'wide-4')).toBe(3)
    expect(await clearance(page, 'wide-4', 'h2:Portrait')).toBeGreaterThan(0)
  })

  test(`in a shelf of 2:3 cards too, at ${width} wide`, async ({ page }) => {
    const { pad, tv } = await open(page, 'wide-1', { width })
    await pad.press('down')
    for (let i = 0; i < 10 && (await linesOf(page, (await tv.key())!)) < 4; i++) await pad.press('right')
    const key = (await tv.key())!
    expect(key).toMatch(/^tall-/)
    expect(await linesOf(page, key)).toBe(4)
    expect(await clearance(page, key, 'h2:As the Kit Has Them')).toBeGreaterThan(0)
  })

  for (const path of ['/grid', '/posters']) {
    test(`in a grid (${path}) the focused words end above the next picture, at ${width} wide`, async ({ page }) => {
      const { pad, tv } = await open(page, 'small-1', { path, width })
      for (let i = 0; i < 3; i++) await pad.press('right')
      await tv.expectKey('small-4')
      const columns = await page.locator('[data-focus-group="small"] > :last-child').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
      const below = `[data-focus-item="small-${4 + columns}"] [data-focus-ring]`
      expect(await linesOf(page, 'small-4')).toBe(3)
      expect(await clearance(page, 'small-4', below)).toBeGreaterThan(0)
      await page.addStyleTag({ content: DEFAULT_TYPE })
      await expect(titleOf(page, 'small-4')).toHaveCSS('font-size', `${(22 * width) / 1920}px`)
      expect(await linesOf(page, 'small-4')).toBe(3)
      expect(await clearance(page, 'small-4', below)).toBeGreaterThan(0)
    })
  }
}

test('a focused title never has fewer lines than at rest', async ({ page }) => {
  const { pad, tv } = await open(page, 'small-1', { path: '/grid' })
  for (let i = 0; i < 3; i++) await pad.press('right')
  await tv.expectKey('small-4')
  for (const lines of [4, 5]) {
    await page.addStyleTag({ content: setLines('landscape', lines) })
    await expect.poll(() => linesOf(page, 'small-4')).toBe(lines)
    const at = (await item(page, 'small-4').boundingBox())!
    const drawn = (await words(page, 'small-4').boundingBox())!
    expect(drawn.y + drawn.height).toBeCloseTo(at.y + at.height, 0)
  }
})

test('the whole title is the accessible name, focused or not', async ({ page }) => {
  await open(page, 'wide-1')
  await expect(item(page, 'wide-4')).toHaveAccessibleName(/by Bicycle, Ferry and Night Train, With Every Stop.* Home Again Far Corners/)
  await expect(item(page, 'wide-1')).toHaveAccessibleName(/by Bicycle Far Corners/)
})

for (const [name, path, start, last] of [
  ['the last shelf', '/', 'wide-1', 'last-4'],
  ['a grid', '/grid', 'small-1', 'small-64'],
  ['a row at the foot of a page that fits', '/fits', 'foot-2', 'foot-4'],
] as const) {
  test(`${name}: an opened title is clear of the hint bar and lengthens no page`, async ({ page }) => {
    const { pad, tv } = await open(page, start, { path })
    const content = page.locator('[data-focus-group="content"]')
    const length = () => content.evaluate((el) => el.scrollHeight)
    const before = await length()
    for (let i = 0; i < 20 && !(await tv.key())?.startsWith(last.split('-')[0]); i++) await pad.press('down')
    if (path === '/grid') for (let i = 0; i < 8; i++) await pad.press('down')
    // To a card of that row whose title is longer than two lines.
    for (let i = 0; i < 10 && (await linesOf(page, (await tv.key())!)) < 3; i++) await pad.press('right')
    const key = (await tv.key())!
    expect(await linesOf(page, key)).toBeGreaterThan(2)
    const foot = (await page.locator('main').boundingBox())!
    await expect
      .poll(async () => {
        const drawn = (await words(page, key).boundingBox())!
        return drawn.y + drawn.height + 8 <= foot.y + foot.height + 1
      })
      .toBe(true)
    expect(await isOnTop(page, key)).toBe(true)
    expect(await length()).toBe(before)
  })
}

test('a page that fits scrolls only for a title its foot would cut, and back', async ({ page }) => {
  const { pad, tv } = await open(page, 'foot-2', { path: '/fits' })
  const top = () => page.locator('[data-focus-group="content"]').evaluate((el) => Math.round(el.scrollTop))
  expect(await top()).toBe(0)
  await pad.press('right')
  await pad.press('right')
  await tv.expectKey('foot-4')
  expect(await top()).toBeGreaterThan(0)
  await pad.press('right')
  await tv.expectKey('foot-5')
  expect(await top()).toBe(0)
})

test('the mouse reaches what a shelf runs over', async ({ page }) => {
  await open(page, 'wide-1')
  const heading = page.getByRole('heading', { name: 'Portrait' })
  const { x, y, height } = (await heading.boundingBox())!
  expect(await page.evaluate(([left, top]) => document.elementFromPoint(left, top)?.closest('[data-focus-group]')?.getAttribute('data-focus-group'), [x + 4, y + height - 2])).toBe('tall')
})

test('small badges: their size and where they sit, text or MediaBadge', async ({ page }) => {
  await open(page, 'wide-1')
  const badgeAt = (key: string, corner: string) =>
    item(page, key).evaluate((el, name) => {
      const picture = el.querySelector('[data-focus-ring]')!.getBoundingClientRect()
      const badge = el.querySelector(`[data-tv-corner="${name}"] [data-tv-badge]`)!
      const box = badge.getBoundingClientRect()
      const { fontSize, lineHeight, padding, borderRadius } = getComputedStyle(badge)
      const x = name === 'top' ? box.left - picture.left : picture.right - box.right
      const y = name === 'top' ? box.top - picture.top : picture.bottom - box.bottom
      return { look: [fontSize, lineHeight, padding, borderRadius], x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }
    }, corner)
  const look = ['15px', '20px', '0px 5.6px', '5.6px']
  expect(await badgeAt('wide-1', 'top')).toEqual({ look, x: 4.8, y: 4.8 })
  expect(await badgeAt('wide-2', 'top')).toEqual({ look, x: 4.8, y: 4.8 })
  expect(await badgeAt('wide-2', 'bottom')).toEqual({ look, x: 4.8, y: 4.8 })
  expect(await badgeAt('wide-1', 'above-bar')).toEqual({ look, x: 4.8, y: 10.4 })
})

test('a card with none of it set is one line of the density’s type, focused or not', async ({ page }) => {
  const { pad, tv } = await open(page, 'wide-full', { story: 'cards' })
  const look = () =>
    item(page, 'wide-full').evaluate((el) => {
      const read = (selector: string) => {
        const { fontSize, lineHeight, whiteSpace, marginTop } = getComputedStyle(el.querySelector(selector)!)
        return [fontSize, lineHeight, whiteSpace, marginTop]
      }
      const badge = getComputedStyle(el.querySelector('[data-tv-corner="above-bar"] [data-tv-badge]')!)
      return { title: read('[data-tv-title]'), meta: read('[data-tv-meta]'), badge: [badge.fontSize, badge.padding], over: getComputedStyle(el.querySelector('[data-focus-over]')!).display }
    })
  const focused = await look()
  expect(focused).toEqual({ title: ['22px', '33px', 'nowrap', '14px'], meta: ['20px', expect.stringMatching(/^28\.57/), 'nowrap', '0px'], badge: ['17px', '2.8px 11.2px'], over: 'contents' })
  const height = await heightOf(page, 'wide-full')
  await pad.press('right')
  await tv.expectKey('wide-text')
  expect(await look()).toEqual(focused)
  expect(await heightOf(page, 'wide-full')).toBe(height)
})

for (const theme of ['light', 'dark'] as const) {
  test(`axe passes on small cards with a title open, ${theme}`, async ({ page }) => {
    for (const [path, start] of [
      ['/', 'wide-1'],
      ['/grid', 'small-1'],
    ] as const) {
      await open(page, start, { path, theme })
      const results = await new AxeBuilder({ page }).analyze()
      expect(results.violations, path).toEqual([])
    }
  })
}
