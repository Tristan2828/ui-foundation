import type { Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'
import { fakeGamepad, type FakeGamepad } from '../src/testing/gamepad'
import { waitForTransitions } from '../src/testing/transitions'
import { pressOnClock, tvFocus } from '../src/testing/tv'

// TV/App Evening, a whole couch app from the kit's exports, walked with the
// pad and with the keys as someone on a sofa would. Each part alone, and how
// focus moves, are the other tv-*.spec.ts files'.
const STORY = 'http://localhost:6180/story.html?id=tv-app--evening'

const item = (page: Page, key: string) => page.locator(`[data-focus-item="${key}"]`)
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const toast = (page: Page, text: string) => page.locator('[data-sonner-toast]').filter({ hasText: text })
const chrome = (page: Page) => page.locator('[data-slot="player-chrome"]')
const hint = (page: Page, words: RegExp) => chrome(page).getByRole('listitem').filter({ hasText: words })
const position = (page: Page) => page.getByRole('slider', { name: 'Position' })

type OpenOptions = { path?: string; theme?: 'light' | 'dark'; width?: number }
async function open(page: Page, start: string | null, { path = '/', theme = 'dark', width = 1920 }: OpenOptions = {}) {
  await page.setViewportSize({ width, height: (width * 9) / 16 })
  const pad = await fakeGamepad(page)
  // Another path alone would be a move inside the same page.
  await page.goto('about:blank')
  await page.goto(`${STORY}&theme=${theme}#${path}`)
  const tv = tvFocus(page)
  if (start === null) await expect(position(page)).toBeVisible()
  else await tv.expectKey(start)
  await page.evaluate(() => document.fonts.ready.then(() => {}))
  await pad.connect()
  return { pad, tv }
}

const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', south: 'Enter', east: 'Escape', north: 'n', start: 'm', select: 'u' } as const
type Press = (...buttons: (keyof typeof KEYS)[]) => Promise<void>
const withPad = (_page: Page, pad: FakeGamepad): Press => async (...buttons) => {
  for (const button of buttons) await pad.press(button)
}
const withKeys = (page: Page): Press => async (...buttons) => {
  for (const button of buttons) await page.keyboard.press(KEYS[button])
}

for (const [name, pressing] of [
  ['the pad', withPad],
  ['the keys', withKeys],
] as const) {
  test.describe(`with ${name}`, () => {
    test("from Home to a card, into its menu and a page of it, and back to the card", async ({ page }) => {
      const { pad, tv } = await open(page, 'resume')
      const press = pressing(page, pad)
      await press('down', 'right')
      await tv.expectKey('continue-hum')
      await press('start')
      const menu = page.getByRole('menu')
      await expect(tv.focused()).toHaveText('Play')
      await press('down', 'down')
      await expect(tv.focused()).toHaveText('ScheduleTonight')
      await press('south')
      await expect(menu).toHaveAccessibleName('Schedule')
      await expect(tv.focused()).toHaveText('Tonight')
      await press('east')
      await expect(tv.focused()).toHaveText('ScheduleTonight')
      await press('east')
      await expect(menu).toHaveCount(0)
      await tv.expectKey('continue-hum')
      await tv.expectOne()
    })

    test('removing cards until a row empties hands focus on, and Undo brings the last one back', async ({ page }) => {
      const { pad, tv } = await open(page, 'resume')
      const press = pressing(page, pad)
      await press('down', 'down')
      await tv.expectKey('scheduled-engines')
      await press('north')
      await tv.expectKey('scheduled-maps')
      await expect(toast(page, 'Removed Tiny Engines')).toBeVisible()
      await press('north')
      await expect(page.getByText('Nothing scheduled for tonight.')).toBeVisible()
      // The next row, not the top of the page.
      await expect(tv.focused()).toHaveAttribute('data-focus-item', /^queue-/)
      await tv.expectOne()

      await expect(toast(page, 'Removed Maps')).toBeVisible()
      await press('select')
      await expect(item(page, 'scheduled-maps')).toBeVisible()
      await expect(item(page, 'scheduled-engines')).toHaveCount(0)
      await expect(tv.focused()).toHaveAttribute('data-focus-item', /^queue-/)
    })

    test('into a section, a card plays, and Back is on the same card', async ({ page }) => {
      const { pad, tv } = await open(page, 'resume')
      const press = pressing(page, pad)
      await press('left', 'down')
      await tv.expectKey('rail:videos')
      await press('south')
      await expect(title(page)).toHaveText('Videos')
      await tv.expectKey('inbox-bread')
      await press('down', 'right')
      await tv.expectKey('inbox-engines')
      await press('south')
      await expect(position(page)).toBeVisible()
      await expect(tv.focused()).toHaveCount(0)
      await press('east')
      await expect(position(page)).toHaveCount(0)
      await tv.expectKey('inbox-engines')
      await press('east')
      await tv.expectKey('rail:videos')
    })

    test('Settings: back from the panel to its list, and a dialog that opens on Cancel', async ({ page }) => {
      const { pad, tv } = await open(page, 'part-Playback', { path: '/settings' })
      const press = pressing(page, pad)
      await press('right')
      await tv.expectKey('quality')
      await press('east')
      await tv.expectKey('part-Playback')
      await press('right', 'down', 'south')
      await expect(item(page, 'sharpen')).toHaveAttribute('aria-checked', 'false')
      await press('down', 'down')
      await tv.expectKey('clear')

      const dialog = page.getByRole('dialog', { name: 'Clear watch history?' })
      await press('south')
      await expect(tv.focused()).toHaveText('Cancel')
      await press('south')
      await expect(dialog).toHaveCount(0)
      await tv.expectKey('clear')
      await expect(item(page, 'clear')).toContainText('3 videos')

      await press('south', 'right', 'south')
      await expect(dialog).toHaveCount(0)
      await expect(item(page, 'clear')).toContainText('Nothing in it')
      await tv.expectKey('clear')
    })
  })
}

test('a toast is drawn over an open menu, and its Undo is hidden until the menu closes', async ({ page }) => {
  const { pad, tv } = await open(page, 'resume')
  const menu = page.getByRole('menu')
  // Up first: a toast after the one below would take its Undo.
  await expect(toast(page, 'Controller connected')).toBeVisible()
  await pad.press('down')
  await tv.expectKey('continue-synth')
  await pad.press('west')
  const added = toast(page, 'Added to Queue')
  await expect(added).toContainText('Undo')
  await pad.press('start')
  await expect(menu).toBeVisible()
  await expect(added).toBeVisible()
  await expect(added).not.toContainText('Undo')
  await pad.press('east')
  await expect(menu).toHaveCount(0)
  await expect(added).toContainText('Undo')
  await expect(item(page, 'queue-synth')).toHaveCount(1)
  await pad.press('select')
  await expect(item(page, 'queue-synth')).toHaveCount(0)

  await pad.press('start')
  await expect(menu).toBeVisible()
  await pad.disconnect()
  const said = toast(page, 'Controller disconnected')
  await expect(said).toBeVisible()
  await waitForTransitions(page)
  const onTop = await said.getByText('Controller disconnected').evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(left + width / 2, top + height / 2))
  })
  expect(onTop).toBe(true)
})

test('a search typed on the on-screen keyboard, to a result and back', async ({ page }) => {
  const { pad, tv } = await open(page, 'search-keys:0:0', { path: '/search' })
  const press = withPad(page, pad)
  // B, R, I, then back takes the last one off again.
  await press('right', 'south')
  await tv.expectKey('search-keys:0:1')
  await press('down', ...Array<'right'>(7).fill('right'), 'south')
  await press('up', 'south')
  const text = page.locator('[data-slot="tv-text-display"]')
  await expect(text).toHaveText('bri')
  await expect(item(page, 'found-hum')).toBeVisible()
  await expect(item(page, 'found-show-9')).toBeVisible()
  await expect(item(page, 'found-bread')).toHaveCount(0)
  await press('east')
  await expect(text).toHaveText('br')
  await expect(item(page, 'found-bread')).toBeVisible()
  await press('south', 'start')
  await expect(text).toHaveText('bri')
  await expect(toast(page, '4 found')).toBeVisible()

  await press('right')
  await tv.expectKey('found-hum')
  await press('down')
  await tv.expectKey('found-town')
  await press('south')
  await expect(title(page).filter({ hasText: 'The Bridge That Built a Town' })).toBeVisible()
  await press('east')
  await expect(position(page)).toHaveCount(0)
  await tv.expectKey('found-town')
})

test('a search typed on a real keyboard', async ({ page }) => {
  await open(page, 'search-keys:0:0', { path: '/search' })
  // The first press only brings the text box.
  await page.keyboard.press('ArrowRight')
  const box = page.getByRole('textbox', { name: 'Search' })
  await box.click()
  await page.keyboard.type('bridge')
  await expect(item(page, 'found-hum')).toBeVisible()
  // The letters are text here, not the app's actions.
  await page.keyboard.press('Enter')
  await expect(toast(page, '3 found')).toBeVisible()
  await expect(box).toHaveValue('bridge')
})

test('with the keys, Back from a result lands on it, not on the text box', async ({ page }) => {
  const { tv } = await open(page, 'search-keys:0:0', { path: '/search' })
  await page.keyboard.press('ArrowRight')
  await tv.expectKey('query')
  await page.keyboard.type('bridge')
  await page.keyboard.press('ArrowDown')
  await tv.expectKey('search-keys:0:0')
  // Along the keyboard's top row and out of it to the results.
  for (let presses = 0; presses < 20 && !(await tv.key())?.startsWith('found-'); presses++) await page.keyboard.press('ArrowRight')
  await expect(tv.focused()).toHaveAttribute('data-focus-item', /^found-/)
  await page.keyboard.press('ArrowDown')
  const row = (await tv.key())!
  expect(row).toMatch(/^found-/)
  await page.keyboard.press('Enter')
  await expect(position(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(position(page)).toHaveCount(0)
  await tv.expectKey(row)
})

test('with the mouse, Back from a result lands on it', async ({ page }) => {
  const { tv } = await open(page, 'search-keys:0:0', { path: '/search' })
  await page.mouse.click(10, 10)
  const box = page.getByRole('textbox', { name: 'Search' })
  await box.click()
  await page.keyboard.type('bridge')
  await item(page, 'found-town').click()
  await expect(position(page)).toBeVisible()
  await page.goBack()
  await expect(position(page)).toHaveCount(0)
  await tv.expectKey('found-town')
})

test('with the keys, Search opened from the rail focuses its text box', async ({ page }) => {
  const { tv } = await open(page, 'resume')
  await page.keyboard.press('ArrowLeft')
  await tv.expectKey('rail:home')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await tv.expectKey('rail:search')
  await page.keyboard.press('Enter')
  await tv.expectKey('query')
  await expect(page.getByRole('textbox', { name: 'Search' })).toBeFocused()
})

test.describe('the player', () => {
  async function playing(page: Page) {
    await page.clock.install()
    const { pad } = await open(page, null, { path: '/play/synth' })
    await page.clock.pauseAt(new Date(Date.now() + 60_000))
    // It was playing meanwhile, and its chrome hid.
    await pressOnClock(page, pad, 'l1')
    return pad
  }
  const shown = (page: Page, yes: boolean) => expect(chrome(page)).toHaveAttribute('data-visible', String(yes))

  test('its chrome hides after a while and comes back on a press, and a pause or a menu holds it', async ({ page }) => {
    const pad = await playing(page)
    await shown(page, true)
    await page.clock.runFor(3600)
    await shown(page, false)
    await pressOnClock(page, pad, 'r1')
    await shown(page, true)

    // A pauses once: the press is `select` too, and nothing here takes that.
    await pressOnClock(page, pad, 'south')
    await expect(hint(page, /Play$/)).toBeVisible()
    await page.clock.runFor(10_000)
    await shown(page, true)
    await pressOnClock(page, pad, 'south')
    await page.clock.runFor(3600)
    await shown(page, false)

    await pressOnClock(page, pad, 'start')
    await expect(page.getByRole('menu', { name: 'Playback' })).toBeVisible()
    await page.clock.runFor(10_000)
    await shown(page, true)
  })

  test('its buttons seek, step through chapters and set the speed', async ({ page }) => {
    const pad = await playing(page)
    // Held still: the picture moves on by itself.
    await pressOnClock(page, pad, 'south')
    await expect(hint(page, /Play$/)).toBeVisible()
    const start = Number(await position(page).getAttribute('aria-valuenow'))
    const isAt = (seconds: number) => expect(position(page)).toHaveAttribute('aria-valuenow', String(seconds))
    await pressOnClock(page, pad, 'right')
    await isAt(start + 10)
    await pressOnClock(page, pad, 'l1')
    await isAt(start)
    await pressOnClock(page, pad, 'r2')
    await isAt(start + 60)
    await pressOnClock(page, pad, 'up')
    await isAt(893)

    await pressOnClock(page, pad, 'west')
    await expect(page.getByRole('menu', { name: 'Chapters' })).toBeVisible()
    await expect(tvFocus(page).focused()).toContainText('The Long Middle')
    await pressOnClock(page, pad, 'down')
    await pressOnClock(page, pad, 'south')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await isAt(1539)
    // The press that chose a chapter didn't also start it playing.
    await page.clock.runFor(3000)
    await isAt(1539)

    await pressOnClock(page, pad, 'start')
    await pressOnClock(page, pad, 'south')
    await pressOnClock(page, pad, 'down')
    await pressOnClock(page, pad, 'south')
    await expect(page.locator('[data-slot="player-badge"]')).toHaveText('2160p · 1.25×')
  })

  // The sponsor in it, in seconds.
  const SPONSOR = { start: 1368, end: 1482 }
  // Behind an open menu too, where the page is hidden from a screen reader.
  const isAt = (page: Page, seconds: number) =>
    expect(page.getByRole('slider', { name: 'Position', includeHidden: true })).toHaveAttribute('aria-valuenow', String(seconds))
  const skipped = (page: Page) => toast(page, 'Skipped a sponsor')
  // A toast fades on timers set one after another, so the clock is moved until it has.
  const gone = (page: Page) =>
    expect(async () => {
      await page.clock.fastForward(100)
      expect(await skipped(page).count()).toBe(0)
    }).toPass()

  // Paused, into the sponsor's first minute, and played until it is skipped.
  async function skipping(page: Page) {
    const pad = await playing(page)
    await pressOnClock(page, pad, 'south')
    await expect(hint(page, /Play$/)).toBeVisible()
    await pressOnClock(page, pad, 'up')
    for (let i = 0; i < 8; i++) await pressOnClock(page, pad, 'r2')
    await isAt(page, 1373)
    await pressOnClock(page, pad, 'south')
    await expect(hint(page, /Pause$/)).toBeVisible()
    await page.clock.fastForward(1000)
    await isAt(page, SPONSOR.end)
    await page.clock.fastForward(100)
    await expect(skipped(page)).toBeVisible()
    return pad
  }

  for (const [name, undo] of [
    ['the pad', (page: Page, pad: FakeGamepad) => pressOnClock(page, pad, 'select')],
    ['a key', (page: Page) => page.keyboard.press('u')],
  ] as const) {
    test(`a sponsor it skipped is taken back with ${name}, once, and then plays`, async ({ page }) => {
      const pad = await skipping(page)
      await expect(skipped(page)).toContainText('Undo')
      await undo(page, pad)
      await isAt(page, SPONSOR.start)
      await undo(page, pad)
      await page.clock.fastForward(1000)
      await isAt(page, SPONSOR.start + 1)
      await gone(page)
    })

    test(`a menu over the player keeps the Undo from ${name} until it closes`, async ({ page }) => {
      const pad = await skipping(page)
      await pressOnClock(page, pad, 'start')
      const menu = page.getByRole('menu', { name: 'Playback' })
      await expect(menu).toBeVisible()
      await undo(page, pad)
      await page.clock.fastForward(100)
      await isAt(page, SPONSOR.end)
      await expect(menu).toBeVisible()
      await expect(skipped(page)).toBeVisible()
      await expect(skipped(page)).not.toContainText('Undo')

      await pressOnClock(page, pad, 'east')
      await expect(menu).toHaveCount(0)
      await expect(skipped(page)).toContainText('Undo')
      await undo(page, pad)
      await isAt(page, SPONSOR.start)
    })
  }

  test("a skip's Undo goes with its toast", async ({ page }) => {
    const pad = await skipping(page)
    await page.clock.fastForward(5000)
    await expect(skipped(page)).toBeVisible()
    await page.clock.fastForward(1500)
    await gone(page)
    await pressOnClock(page, pad, 'select')
    expect(Number(await position(page).getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(SPONSOR.end)
  })
})

// Back between two pages ----------------------------------------------------------

// React Router changes the address before it draws the page, so for a moment
// the page left is still on screen. Back there is the new page's.
test.describe('Back pressed before the page is drawn', () => {
  const SLOW = 'http://localhost:6180/story.html?id=tv-app--slow-pages&theme=dark'
  const at = (page: Page, path: string) => expect(page).toHaveURL(`${SLOW}#${path}`)

  async function openShows(page: Page) {
    await page.setViewportSize({ width: 1920, height: 1080 })
    const pad = await fakeGamepad(page)
    await page.goto(`${SLOW}#/`)
    const tv = tvFocus(page)
    await tv.expectKey('welcome')
    await pad.connect()
    await pad.press('left')
    await tv.expectKey('rail:home')
    await pad.press('down')
    await pad.press('south')
    await tv.expectKey('slow-0')
    return { pad, tv }
  }

  for (const [name, pressing] of [
    ['the pad', withPad],
    ['the keys', withKeys],
  ] as const) {
    test(`with ${name}, goes back from the new page, to the card left`, async ({ page }) => {
      const { pad, tv } = await openShows(page)
      const press = pressing(page, pad)
      await press('right')
      await tv.expectKey('slow-1')
      await press('south')
      await at(page, '/shows/held')
      await expect(title(page)).toHaveText('Shows')
      await press('east')
      // The page left does nothing with it.
      await tv.expectKey('slow-1')
      await page.evaluate(() => window.dispatchEvent(new Event('page-ready')))
      await at(page, '/shows')
      await expect(title(page)).toHaveText('Shows')
      await tv.expectKey('slow-1')
      await tv.expectOne()
      await press('east')
      await tv.expectKey('rail:shows')
    })

    test(`with ${name}, moving on the page left keeps its card for Back`, async ({ page }) => {
      const { pad, tv } = await openShows(page)
      const press = pressing(page, pad)
      await press('right', 'south')
      await at(page, '/shows/held')
      await press('left', 'left')
      await tv.expectKey('rail:shows')
      await page.evaluate(() => window.dispatchEvent(new Event('page-ready')))
      await tv.expectKey('show-play')
      await press('east')
      await at(page, '/shows')
      await tv.expectKey('slow-1')
    })

    test(`with ${name}, a page that is still loading goes back to the card left`, async ({ page }) => {
      const { pad, tv } = await openShows(page)
      const press = pressing(page, pad)
      await press('right', 'right', 'south')
      await expect(page.getByRole('status', { name: 'Loading' }).first()).toBeVisible()
      await press('east')
      await at(page, '/shows')
      await tv.expectKey('slow-2')
    })
  }

  // Both presses in one task: the page can't have been drawn between them.
  const pressAtOnce = (page: Page, ...keys: string[]) =>
    page.evaluate((keys) => {
      for (const key of keys) document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    }, keys)

  test('right after the press that opens a page', async ({ page }) => {
    const { tv } = await openShows(page)
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowRight')
    await tv.expectKey('slow-0')
    const entries = await page.evaluate(() => window.history.length)
    await pressAtOnce(page, 'Enter', 'Escape')
    await expect.poll(() => page.evaluate(() => window.history.length)).toBe(entries + 1)
    await at(page, '/shows')
    await expect(title(page)).toHaveText('Shows')
    await tv.expectKey('slow-0')
  })

  test('right after the press that plays a card, closes the player', async ({ page }) => {
    const { pad, tv } = await open(page, 'inbox-bread', { path: '/videos' })
    await pad.press('right')
    await tv.expectKey('inbox-maps')
    await pressAtOnce(page, 'Enter', 'Escape')
    await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#/videos')
    await tv.expectKey('inbox-maps')
    await expect(position(page)).toHaveCount(0)
  })
})

// The frame at the sizes a TV runs at -------------------------------------------

const PAGES = [
  ['Home', '/', 'resume'],
  ['Videos', '/videos', 'inbox-bread'],
  ['Shows', '/shows', 'library-show-1'],
  ['Search', '/search', 'search-keys:0:0'],
  ['Settings', '/settings', 'part-Playback'],
  ['the player', '/play/synth', null],
] as const

// Where everything someone looks at is drawn, in 1920ths of the screen's
// width. `words`: as wide as its own text, or beside one that is.
const places = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('h1, h2, [data-focus-item], [data-focus-ring], [data-slot="hint-bar"], [data-slot="player-bottom"]')].map((el) => {
      const { left, top, width, height } = el.getBoundingClientRect()
      const share = (px: number) => (px / window.innerWidth) * 1920
      return {
        name: el.dataset.focusItem ?? el.dataset.slot ?? el.textContent,
        words: el.matches('h1, h2, [role="tab"], [data-focus-group$="-buttons"] button'),
        sides: { left: share(left), top: share(top), width: share(width), height: share(height) },
      }
    }),
  )

// Linux draws each letter a whole number of pixels wide, which is a larger
// share of a 1920 screen than of a 3840 one: a word is a few pixels off
// there with its layout the same. Only sideways, and only for words.
const LIMIT = 2
const WORDS_SIDEWAYS_LIMIT = 8

test('keeps its proportions at 3840 and 1920 wide', async ({ page }) => {
  // So the page is at its start at once, not gliding there.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [name, path, start] of PAGES) {
    await open(page, start, { path, width: 1920 })
    const at1920 = await places(page)
    expect(at1920.length, name).toBeGreaterThan(3)
    await open(page, start, { path, width: 3840 })
    await expect
      .poll(async () => {
        const at3840 = await places(page)
        if (at3840.length !== at1920.length) return [`${at1920.length} items at 1920, ${at3840.length} at 3840`]
        return at1920.flatMap(({ name: item, words, sides }, i) =>
          (['left', 'top', 'width', 'height'] as const).flatMap((side) => {
            const off = at3840[i].sides[side] - sides[side]
            const limit = words && (side === 'left' || side === 'width') ? WORDS_SIDEWAYS_LIMIT : LIMIT
            return Math.abs(off) < limit ? [] : [`${item}: ${side} off by ${off.toFixed(1)}`]
          }),
        )
      }, { message: name })
      .toEqual([])
  }
})

test('at 1280 wide nothing is cut off and nothing overlaps', async ({ page }) => {
  for (const [name, path, start] of PAGES) {
    await open(page, start, { path, width: 1280 })
    const found = await page.evaluate(() => {
      const wrong: string[] = []
      const says = (el: Element) => (el.getAttribute('data-focus-item') ?? el.textContent ?? el.tagName).slice(0, 40)
      const drawn = (el: Element) => el.getClientRects().length > 0
      // Off the side, unless it is in a row that scrolls there.
      for (const el of document.querySelectorAll('h1, h2, p, [data-focus-item], [data-slot="hint-bar"]')) {
        const box = el.getBoundingClientRect()
        const row = [...document.querySelectorAll('.overflow-x-auto')].some((scroller) => scroller.contains(el))
        if (drawn(el) && !row && (box.left < -1 || box.right > window.innerWidth + 1)) wrong.push(`off the side: ${says(el)}`)
      }
      // Words that don't fit what holds them. A card's own line is meant to end in an ellipsis.
      for (const el of document.querySelectorAll('h1, h2, nav button span, [role="tab"], [data-focus-group$="-buttons"] button, [data-focus-group="search-keys"] button')) {
        if (drawn(el) && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') wrong.push(`cut off: ${says(el)}`)
      }
      const items = [...document.querySelectorAll('[data-focus-item]')].filter(drawn).map((el) => ({ el, box: el.getBoundingClientRect() }))
      items.forEach((a, i) => {
        for (const b of items.slice(i + 1)) {
          const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
          const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
          if (across > 1 && down > 1) wrong.push(`overlap: ${says(a.el)} and ${says(b.el)}`)
        }
      })
      return wrong
    })
    // The last cards of a page are under its hint bar until they are scrolled to, not on another item.
    expect(found, name).toEqual([])
  }
})

for (const theme of ['light', 'dark'] as const) {
  test(`axe passes on every page, the menu and the dialog, ${theme}`, async ({ page }) => {
    const passes = async (name: string) => expect((await new AxeBuilder({ page }).analyze()).violations, name).toEqual([])
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const [name, path, start] of PAGES) {
      const { pad, tv } = await open(page, start, { path, theme })
      if (start !== null) await tv.expectKey(start)
      await pad.press('l3')
      await passes(name)
      if (name === 'Videos') {
        await pad.press('start')
        await expect(page.getByRole('menu')).toBeVisible()
        await passes('a card menu')
        await pad.press('east')
        await pad.press('west')
        await expect(toast(page, 'Already in Queue')).toBeVisible()
        await pad.press('start')
        await expect(page.getByRole('menu')).toBeVisible()
        await passes('a card menu with a toast over it')
      }
      if (name === 'Settings') {
        for (const button of ['right', 'down', 'down', 'down', 'south'] as const) await pad.press(button)
        await expect(page.getByRole('dialog')).toBeVisible()
        await passes('the dialog')
      }
    }
  })
}
