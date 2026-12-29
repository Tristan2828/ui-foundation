import type { Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'
import { fakeGamepad, type FakeGamepad } from '../src/testing/gamepad'
import { tvFocus } from '../src/testing/tv'

// The screens' parts (TV/Screens), driven with the pad and with the arrow
// keys: the rail and its page, back's three cases, tabs, a shelf's place and
// its call for more, the hint bar in each input mode, and the frame at three
// widths. How focus moves is e2e/tv-focus.spec.ts's.
const STORY = 'http://localhost:6180/story.html'

const item = (page: Page, key: string) => page.locator(`[data-focus-item="${key}"]`)
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const content = (page: Page) => page.locator('[data-focus-group="content"]')
const hints = (page: Page) => page.getByRole('list', { name: 'Controls' }).getByRole('listitem')

type OpenOptions = { path?: string; theme?: 'light' | 'dark'; width?: number; height?: number }
async function open(page: Page, story: string, start: string, { path = '', theme = 'dark', width = 1920, height = (width * 9) / 16 }: OpenOptions = {}) {
  await page.setViewportSize({ width, height })
  const pad = await fakeGamepad(page)
  await page.goto(`${STORY}?id=tv-screens--${story}&theme=${theme}${path && `#${path}`}`)
  const tv = tvFocus(page)
  await tv.expectKey(start)
  await page.evaluate(() => document.fonts.ready.then(() => {}))
  await pad.connect()
  return { pad, tv }
}

const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', south: 'Enter', east: 'Escape' } as const
type Press = (button: keyof typeof KEYS) => Promise<void>
const withPad = (_page: Page, pad: FakeGamepad): Press => (button) => pad.press(button)
const withKeys = (page: Page): Press => (button) => page.keyboard.press(KEYS[button])

for (const [name, pressing] of [
  ['the pad', withPad],
  ['the arrow keys', withKeys],
] as const) {
  test.describe(`with ${name}`, () => {
    test('the rail marks the section you are in, and A opens another and goes into its page', async ({ page }) => {
      const { pad, tv } = await open(page, 'shell', 'resume')
      const press = pressing(page, pad)
      await expect(item(page, 'rail:home')).toHaveAttribute('aria-current', 'page')
      await press('left')
      await tv.expectKey('rail:home')
      await press('down')
      await tv.expectKey('rail:videos')
      // Moving along the rail opens nothing.
      await expect(title(page)).toHaveText('Small Boats, Long Winters')
      await press('south')
      await expect(title(page)).toHaveText('Videos')
      await tv.expectKey('new-1')
      await expect(page.locator('[aria-current="page"]')).toHaveText('Videos23')

      // A page that asks for no focus of its own is entered at its first card.
      await press('left')
      await tv.expectKey('rail:videos')
      await press('down')
      await press('south')
      await expect(title(page)).toHaveText('Shows')
      await tv.expectKey('watching-1')

      // A on the section you are in goes back into its page.
      await press('right')
      await tv.expectKey('watching-2')
      await press('east')
      await tv.expectKey('rail:shows')
      await press('south')
      await tv.expectKey('watching-2')
    })

    test('back goes up a page, then to the rail, and there does nothing', async ({ page }) => {
      const { pad, tv } = await open(page, 'shell', 'new-1', { path: '/videos' })
      const press = pressing(page, pad)
      await press('right')
      await press('right')
      await tv.expectKey('new-3')
      await press('south')
      await tv.expectKey('play')
      expect(new URL(page.url()).hash).toBe('#/videos/3')
      await expect(item(page, 'rail:videos')).toHaveAttribute('aria-current', 'page')

      // In the rail it does nothing, on any page.
      await press('left')
      await tv.expectKey('rail:videos')
      await press('east')
      await tv.expectKey('rail:videos')
      expect(new URL(page.url()).hash).toBe('#/videos/3')
      await press('right')
      await tv.expectKey('play')

      await press('east')
      await tv.expectKey('new-3')
      expect(new URL(page.url()).hash).toBe('#/videos')

      await press('east')
      await tv.expectKey('rail:videos')
      await press('east')
      await tv.expectKey('rail:videos')
      await expect(title(page)).toHaveText('Videos')
      expect(new URL(page.url()).hash).toBe('#/videos')
    })

    test('a tab is chosen on A, not as focus passes it', async ({ page }) => {
      const { pad, tv } = await open(page, 'shell', 'new-1', { path: '/videos' })
      const press = pressing(page, pad)
      await press('up')
      await tv.expectKey('video-tabs:new')
      await press('right')
      await tv.expectKey('video-tabs:queue')
      await expect(page.getByRole('tab', { selected: true })).toHaveText('New · 23')
      await expect(item(page, 'new-1')).toBeVisible()
      await press('south')
      await expect(page.getByRole('tab', { selected: true })).toHaveText('Queue · 14')
      await expect(item(page, 'queue-1')).toBeVisible()
      await tv.expectKey('video-tabs:queue')
    })

    test("a shelf shows the focused card's place and asks for more near its end; an empty one is passed by", async ({ page }) => {
      const { pad, tv } = await open(page, 'shelves', 'paged-1')
      const press = pressing(page, pad)
      const asked = page.getByTestId('asked')
      await expect(page.getByText('1 of 40', { exact: true })).toBeVisible()
      for (let i = 2; i <= 10; i++) await press('right')
      await tv.expectKey('paged-10')
      await expect(page.getByText('10 of 40', { exact: true })).toBeVisible()
      await expect(asked).toHaveText('0')
      // Three from the last of fourteen.
      await press('right')
      await expect(asked).toHaveText('1')
      await expect(item(page, 'paged-27')).toHaveCount(1)
      await press('right')
      await expect(page.getByText('12 of 40', { exact: true })).toBeVisible()
      await expect(asked).toHaveText('1')

      await expect(page.getByText('Nothing scheduled for tonight.')).toBeVisible()
      await expect(page.getByText('Not Drawn at All')).toHaveCount(0)
      await press('down')
      await expect(tv.focused()).toHaveAttribute('data-focus-item', /^poster-/)
      await expect(page.getByText('of 40')).toHaveCount(0)
      await expect(page.getByText(/^\d of 9$/)).toBeVisible()
    })

    test('a list with a current row is entered at it each time, and Back lands on the row left', async ({ page }) => {
      const { pad, tv } = await open(page, 'shell', 'season-play', { path: '/season' })
      const press = pressing(page, pad)
      await expect(item(page, 'episode-14')).toHaveAttribute('aria-current', 'true')
      await press('right')
      await tv.expectKey('episode-14')
      await expect(item(page, 'episode-14')).toBeInViewport({ ratio: 1 })

      await press('down')
      await press('down')
      await tv.expectKey('episode-16')
      await press('left')
      await expect(tv.focused()).toHaveAttribute('data-focus-item', /^season-/)
      await press('right')
      await tv.expectKey('episode-14')

      await press('down')
      await tv.expectKey('episode-15')
      await press('south')
      await tv.expectKey('play')
      await press('east')
      await tv.expectKey('episode-15')
    })

    test('A changes a switch row', async ({ page }) => {
      const { pad } = await open(page, 'rows', 'captions')
      const press = pressing(page, pad)
      const captions = page.getByRole('switch', { name: /Captions/ })
      await expect(captions).toBeChecked()
      await press('south')
      await expect(captions).not.toBeChecked()
      await press('south')
      await expect(captions).toBeChecked()
    })
  })
}

test('back on a page the app was opened at goes to its section', async ({ page }) => {
  const { pad, tv } = await open(page, 'shell', 'play', { path: '/videos/3' })
  await pad.press('east')
  await expect(title(page)).toHaveText('Videos')
  await tv.expectKey('new-1')
  await pad.press('east')
  await tv.expectKey('rail:videos')
})

test('a section still loading takes focus where it asks, once it is ready', async ({ page }) => {
  const { pad, tv } = await open(page, 'shell', 'resume')
  await pad.press('left')
  for (let i = 0; i < 3; i++) await pad.press('down')
  await tv.expectKey('rail:reading')
  await pad.press('south')
  await expect(page.getByText('Loading')).toBeVisible()
  await tv.expectKey('rail:reading')
  await page.evaluate(() => window.dispatchEvent(new Event('fixture:ready')))
  await tv.expectKey('reading-2')
})

test('a right-click runs the menu action of the card under it', async ({ page }) => {
  const { tv } = await open(page, 'cards', 'wide-full')
  await item(page, 'wide-text').click({ button: 'right' })
  await expect(page.getByTestId('menu-on')).toHaveText('nothing')
  await item(page, 'wide-full').click({ button: 'right' })
  await expect(page.getByTestId('menu-on')).toHaveText('Every Slot Filled')
  await tv.expectKey('wide-full')
})

test('the hint bar says what the buttons do now, in glyphs for a pad and keycaps for the keys and the mouse', async ({ page }) => {
  const { pad, tv } = await open(page, 'hint-bars', 'play')
  const keycaps = page.getByRole('list', { name: 'Controls' }).locator('kbd')
  // The table's order: select, then the app's own.
  await expect(hints(page)).toHaveText(['APlay', 'XAdd to Queue', 'MenuMore'])
  await expect(keycaps).toHaveCount(0)
  await expect(page.getByRole('img', { name: 'A button' })).toBeVisible()

  await pad.press('right')
  await tv.expectKey('plain')
  await expect(hints(page)).toHaveText(['MenuMore'])

  await page.keyboard.press('ArrowRight')
  await tv.expectKey('steps')
  await expect(hints(page)).toHaveText(['↑↓Louder or Quieter', 'EnterChoose', 'MMore'])
  await expect(page.locator('[data-slot="pad-glyph"]')).toHaveCount(0)

  await item(page, 'play').click()
  expect(await tv.mode()).toBe('mouse')
  await expect(hints(page)).toHaveText(['EnterPlay', 'XAdd to Queue', 'MMore'])
})

// Where the frame's parts are, as shares of the screen's width.
const PARTS = { rail: 'nav', current: '[data-focus-item="rail:home"]', title: 'h1', resume: '[data-focus-item="resume"]', card: '[data-focus-item="continue-2"]', hints: '[data-slot="hint-bar"]' }
async function shares(page: Page, width: number) {
  const found: Record<string, number[]> = {}
  for (const [name, selector] of Object.entries(PARTS)) {
    const box = await page.locator(selector).first().boundingBox()
    found[name] = [box!.x, box!.y, box!.width, box!.height].map((n) => n / width)
  }
  return found
}

test('the frame has the same proportions at 3840 and 1920 wide', async ({ page }) => {
  await open(page, 'shell', 'resume', { width: 1920 })
  const at1920 = await shares(page, 1920)
  await page.setViewportSize({ width: 3840, height: 2160 })
  await expect(page.locator('html')).toHaveCSS('font-size', '32px')
  await expect
    .poll(async () => {
      const at3840 = await shares(page, 3840)
      return Math.max(...Object.keys(PARTS).flatMap((name) => at1920[name].map((share, i) => Math.abs(share - at3840[name][i]))))
    })
    .toBeLessThan(0.002)
})

test('at 1280 wide nothing in the frame is cut off or overlaps', async ({ page }) => {
  for (const [path, start] of [
    ['/', 'resume'],
    ['/videos', 'new-1'],
    ['/settings', 'captions'],
  ]) {
    await open(page, 'shell', start, { path, width: 1280 })
    const found = await page.evaluate(() => {
      const rect = (el: Element) => el.getBoundingClientRect()
      const nav = rect(document.querySelector('nav')!)
      const main = rect(document.querySelector('main')!)
      const bar = rect(document.querySelector('[data-slot="hint-bar"]')!)
      const cut = Array.from(document.querySelectorAll<HTMLElement>('nav *, [role="tab"], h1, [data-slot="hint-bar"] *'))
        .filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
        .map((el) => el.textContent)
      const outside = Array.from(document.querySelectorAll('nav [data-focus-item], nav time, [role="tab"], h1'))
        .filter((el) => rect(el).right > window.innerWidth || rect(el).bottom > window.innerHeight)
        .map((el) => el.textContent)
      return { cut, outside, overlaps: [nav.right > main.left + 1, main.bottom > bar.top + 1, bar.bottom > window.innerHeight], sideways: document.querySelector('main > div')!.scrollWidth > document.querySelector('main > div')!.clientWidth }
    })
    expect(found, path).toEqual({ cut: [], outside: [], overlaps: [false, false, false], sideways: false })
  }
})

for (const width of [1920, 3840]) {
  test(`a page that fits stays at its top with focus at its foot, and a longer one scrolls, at ${width} wide`, async ({ page }) => {
    await open(page, 'shell', 'fits-end', { path: '/fits', width })
    // It would scroll: the shell's room at the foot is past the screen.
    expect(await content(page).evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(1)
    expect(await content(page).evaluate((el) => el.scrollTop)).toBe(0)
    await expect(title(page)).toBeInViewport({ ratio: 1 })
    await expect(item(page, 'fits-end')).toBeInViewport({ ratio: 1 })

    await page.goto('about:blank')
    const { pad, tv } = await open(page, 'shell', 'resume', { width })
    for (let i = 0; i < 3; i++) await pad.press('down')
    await expect(tv.focused()).toHaveAttribute('data-focus-item', /^show-/)
    await expect.poll(() => content(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(100)
  })
}

test("at a phone's width a shelf's title, note and place are whole, one under another", async ({ page }) => {
  const { pad, tv } = await open(page, 'shell', 'resume', { width: 412, height: 839 })
  for (let i = 0; i < 6 && !(await tv.focused().getAttribute('data-focus-item'))?.startsWith('queue-'); i++) await pad.press('down')
  await expect(tv.focused()).toHaveAttribute('data-focus-item', /^queue-/)
  const cut = await page.locator('h2').evaluateAll((titles) => titles.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent))
  expect(cut).toEqual([])

  const queue = page.locator('[data-focus-group="queue"]')
  await expect(queue.getByText(/^\d+ of 14$/)).toBeVisible()
  // Read at once: the page is still gliding to the shelf.
  const { column, parts } = await queue.getByRole('heading', { name: 'Queue' }).evaluate((heading) => {
    const page = heading.closest('[data-focus-group="content"]')!
    const { left, right } = page.getBoundingClientRect()
    const { paddingLeft, paddingRight } = getComputedStyle(page)
    return {
      column: { left: left + Number.parseFloat(paddingLeft), right: right - Number.parseFloat(paddingRight) },
      parts: Array.from(heading.parentElement!.children, (el) => {
        const { left, right, top, bottom } = el.getBoundingClientRect()
        return { text: el.textContent, left, right, top, bottom }
      }),
    }
  })
  expect(parts.map(({ text }) => text)).toEqual(['Queue', 'Videos', expect.stringMatching(/^\d+ of 14$/)])
  parts.forEach((part, i) => {
    expect(part.left).toBeGreaterThanOrEqual(column.left - 1)
    expect(part.right).toBeLessThanOrEqual(column.right + 1)
    if (i > 0) expect(part.top).toBeGreaterThanOrEqual(parts[i - 1].bottom - 1)
  })
})

for (const theme of ['light', 'dark'] as const) {
  test(`axe passes on the shell's pages, ${theme}`, async ({ page }) => {
    for (const [path, start] of [
      ['/', 'resume'],
      ['/videos', 'new-1'],
      ['/settings', 'captions'],
      ['/season', 'season-play'],
    ]) {
      await open(page, 'shell', start, { path, theme })
      const results = await new AxeBuilder({ page }).analyze()
      expect(results.violations, path).toEqual([])
    }
  })
}
