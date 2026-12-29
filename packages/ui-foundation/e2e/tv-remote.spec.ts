import type { Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'
import { fakeGamepad, type FakeGamepad } from '../src/testing/gamepad'
import { waitForTransitions } from '../src/testing/transitions'
import { pressOnClock, tvFocus } from '../src/testing/tv'

// A TV's own remote (TV/App Remote): the arrows, Enter, Escape and the media
// keys alone work a whole couch app, holding OK is a card's menu, Back in the
// rail is the app's, and the hints name the remote's buttons. The rules of a
// hold alone are tests/tv-focus-engine.test.tsx's.
const STORY = 'http://localhost:6180/story.html?id='

const item = (page: Page, key: string) => page.locator(`[data-focus-item="${key}"]`)
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const toast = (page: Page, text: string) => page.locator('[data-sonner-toast]').filter({ hasText: text })
const position = (page: Page) => page.getByRole('slider', { name: 'Position' })
const hints = (page: Page) => page.getByRole('list', { name: 'Controls' }).filter({ visible: true }).getByRole('listitem')
const chrome = (page: Page) => page.locator('[data-slot="player-chrome"]')
// The shell's own bar is still there, behind the player.
const playerHints = (page: Page) => chrome(page).getByRole('listitem')
const menu = (page: Page) => page.getByRole('menu')

type OpenOptions = { path?: string; theme?: 'light' | 'dark'; story?: string }
async function open(page: Page, start: string | null, { path = '/', theme = 'dark', story = 'tv-app--remote' }: OpenOptions = {}) {
  await page.setViewportSize({ width: 1920, height: 1080 })
  const pad = await fakeGamepad(page)
  await page.goto('about:blank')
  await page.goto(`${STORY}${story}&theme=${theme}#${path}`)
  const tv = tvFocus(page)
  if (start === null) await expect(position(page)).toBeVisible()
  else await tv.expectKey(start)
  return { pad, tv }
}

// What a TV's web view sends for a button. The media keys aren't on Playwright's keyboard.
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key)
}
/** A media key pressed; whether the page kept it from the browser. */
const media = (page: Page, key: 'MediaPlayPause' | 'MediaRewind' | 'MediaFastForward') =>
  page.evaluate((key) => {
    const at = document.activeElement ?? document.body
    const taken = !at.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    at.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }))
    return taken
  }, key)

const holdEnter = async (page: Page, until: () => Promise<void>) => {
  await page.keyboard.down('Enter')
  await until()
  // The keyboard's own repeats, as a TV sends them.
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
}
const holdSouth = async (_: Page, until: () => Promise<void>, pad: FakeGamepad) => {
  await pad.hold('south')
  await until()
  await pad.release('south')
  // Frames drawn, by a button nothing is on: pressed again before one, it was never let go.
  await pad.press('l3')
}
const HOLDS = [
  ['OK', holdEnter],
  ["the pad's bottom button", holdSouth],
] as const

// Holding ----------------------------------------------------------------------

for (const [name, hold] of HOLDS) {
  test(`holding ${name} opens a card's menu, and letting go picks nothing`, async ({ page }) => {
    const { pad, tv } = await open(page, 'inbox-bread', { path: '/videos' })
    await pad.connect()
    await hold(page, () => expect(menu(page)).toBeVisible(), pad)
    await expect(tv.focused()).toHaveText('Play')
    // The same, for a release that picked something.
    await pad.press('l3')
    await expect(menu(page)).toBeVisible()
    await expect(position(page)).toHaveCount(0)
    await press(page, 'Escape')
    await expect(menu(page)).toHaveCount(0)
    await tv.expectKey('inbox-bread')
  })
}

test('a short press plays the card on the release; an item with no menu acts on the press', async ({ page }) => {
  const { pad, tv } = await open(page, 'inbox-bread', { path: '/videos' })
  await pad.connect()
  for (const [down, up] of [
    [() => page.keyboard.down('Enter'), () => page.keyboard.up('Enter')],
    [() => pad.hold('south'), () => pad.release('south')],
  ]) {
    await down()
    await pad.press('l3')
    await expect(title(page)).toHaveText('Videos')
    await up()
    await expect(position(page)).toBeVisible()
    await press(page, 'Escape')
    await tv.expectKey('inbox-bread')
  }
  await press(page, 'ArrowLeft', 'ArrowDown')
  await tv.expectKey('rail:shows')
  await page.keyboard.down('Enter')
  await expect(title(page)).toHaveText('Shows')
  await page.keyboard.up('Enter')
})

// Longer than a hold takes, for what must not come of one.
const pastAHold = (page: Page) => page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 700)))

test('a press let go after focus moved, or after the page changed, does nothing', async ({ page }) => {
  const { tv } = await open(page, 'inbox-bread', { path: '/videos' })
  await page.keyboard.down('Enter')
  await press(page, 'ArrowRight')
  await tv.expectKey('inbox-maps')
  await page.keyboard.up('Enter')
  await expect(title(page)).toHaveText('Videos')
  await tv.expectKey('inbox-maps')

  await page.keyboard.down('Enter')
  await page.evaluate(() => void (window.location.hash = '#/shows'))
  await expect(title(page)).toHaveText('Shows')
  await pastAHold(page)
  await page.keyboard.up('Enter')
  await expect(menu(page)).toHaveCount(0)
  await expect(title(page)).toHaveText('Shows')
})

test('in the player a hold opens its menu and a short press pauses', async ({ page }) => {
  const { pad } = await open(page, null, { path: '/play/synth' })
  await pad.connect()
  const says = (words: RegExp) => expect(playerHints(page).first()).toHaveText(words)
  for (const [name, hold] of HOLDS) {
    await hold(page, () => expect(menu(page), name).toBeVisible(), pad)
    await press(page, 'Escape')
    await expect(menu(page)).toHaveCount(0)
    await says(/Pause$/)
  }
  await press(page, 'Enter')
  await says(/Play$/)
  await pad.press('south')
  await says(/Pause$/)
})

// A chrome shown by the button going down would make the release the second press.
test('a press waiting for its release leaves a hidden chrome to the release', async ({ page }) => {
  await page.clock.install()
  const { pad } = await open(page, null, { path: '/play/synth' })
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000))
  await pad.connect()
  await page.clock.runFor(50)
  await pressOnClock(page, pad, 'l1')
  await page.clock.runFor(3_600)
  await expect(chrome(page)).toHaveAttribute('data-visible', 'false')
  await page.keyboard.down('Enter')
  await expect(chrome(page)).toHaveAttribute('data-visible', 'false')
  await page.keyboard.up('Enter')
  await expect(chrome(page)).toHaveAttribute('data-visible', 'true')
})

// The whole app with a remote ----------------------------------------------------

// Every hint on screen, in words: a pad's glyph by its name.
const NAMES = ['OK', 'Hold OK', 'Back', 'Play/Pause', 'Rewind', 'Fast-Forward']
async function onlyRemoteNames(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('data-input', 'remote')
  await expect(page.locator('[data-slot="pad-glyph"]').filter({ visible: true })).toHaveCount(0)
  const named = await page.locator('kbd').filter({ visible: true }).allTextContents()
  expect(named.filter((name) => !NAMES.includes(name))).toEqual([])
  return named
}

test('a page, a menu and a dialog, with arrows, Enter and Escape alone', async ({ page }) => {
  // No press yet: the hints are the remote's from the start.
  const { tv } = await open(page, 'resume')
  await expect(hints(page)).toHaveText(['OKResume'])
  await onlyRemoteNames(page)
  await press(page, 'ArrowDown', 'ArrowRight')
  await tv.expectKey('continue-hum')
  await expect(hints(page)).toHaveText(['OKPlay', 'Hold OKMore'])

  await holdEnter(page, () => expect(menu(page)).toBeVisible())
  await press(page, 'ArrowDown', 'Enter')
  await expect(menu(page)).toHaveCount(0)
  // Its Undo has no button on the remote.
  await expect(toast(page, 'Added to Queue')).toBeVisible()
  await expect(toast(page, 'Added to Queue')).not.toContainText('Undo')
  await onlyRemoteNames(page)

  await page.evaluate(() => void (window.location.hash = '#/settings'))
  await tv.expectKey('part-Playback')
  await press(page, 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown')
  await tv.expectKey('clear')
  await press(page, 'Enter')
  await expect(tv.focused()).toHaveText('Cancel')
  await onlyRemoteNames(page)
  await press(page, 'Escape')
  await tv.expectKey('clear')
  await press(page, 'Enter', 'ArrowRight', 'Enter')
  await expect(item(page, 'clear')).toContainText('Nothing in it')
  await press(page, 'Escape')
  await tv.expectKey('part-Playback')
})

test('the player, with the media keys', async ({ page }) => {
  const { tv } = await open(page, 'inbox-bread', { path: '/videos' })
  await press(page, 'Enter')
  await expect(position(page)).toBeVisible()
  const now = async () => Number(await position(page).getAttribute('aria-valuenow'))
  expect(await media(page, 'MediaPlayPause')).toBe(true)
  await expect(playerHints(page)).toHaveText(['Play/PausePlay', 'RewindFast-Forward10 Seconds', 'Hold OKSpeed and Quality'])
  await expect(page.locator('[data-slot="player-back"] kbd')).toHaveText('Back')
  expect(await onlyRemoteNames(page)).toHaveLength(9)
  const start = await now()
  await media(page, 'MediaFastForward')
  await expect.poll(now).toBe(start + 10)
  await media(page, 'MediaRewind')
  await media(page, 'MediaRewind')
  await expect.poll(now).toBe(start - 10)
  await press(page, 'Enter')
  await expect(playerHints(page).first()).toHaveText('Play/PausePause')
  await press(page, 'Escape')
  await tv.expectKey('inbox-bread')
  // Nothing here takes it: it is the browser's.
  expect(await media(page, 'MediaPlayPause')).toBe(false)
})

test('a Play/Pause the browser answered itself does not count twice', async ({ page }) => {
  await open(page, null, { path: '/play/synth' })
  const taken = await page.evaluate(() => {
    const video = document.body.appendChild(document.createElement('video'))
    video.dispatchEvent(new Event('pause'))
    return !document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'MediaPlayPause', bubbles: true, cancelable: true }))
  })
  expect(taken).toBe(true)
  await expect(playerHints(page).first()).toHaveText('Play/PausePause')
  await media(page, 'MediaPlayPause')
  await expect(playerHints(page).first()).toHaveText('Play/PausePlay')
})

test('a search is typed on the grid; Back deletes a letter, then goes back', async ({ page }) => {
  const { tv } = await open(page, 'resume')
  await press(page, 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter')
  await tv.expectKey('search-keys:0:0')
  const text = page.locator('[data-slot="tv-text-display"] > span')
  await press(page, 'Enter', 'ArrowRight', 'Enter')
  await expect(text).toHaveText('ab')
  await expect(hints(page)).toHaveText(['OKType', 'BackDelete'])
  await onlyRemoteNames(page)
  await press(page, 'Escape')
  await expect(text).toHaveText('a')
  await press(page, 'Escape')
  await expect(text).toHaveText('Search titles')
  await press(page, 'Escape')
  await tv.expectKey('rail:search')
})

test('a text asked for over the page is typed on the grid, where nothing is held', async ({ page }) => {
  const { tv } = await open(page, 'rename', { story: 'tv-typing--full-layout-remote' })
  const text = page.locator('[data-slot="tv-text-display"] > span')
  const ended = page.getByTestId('ended')
  await press(page, 'Enter')
  await tv.expectKey('text-entry:keys:1:0')
  // `menu` is Save here: held, OK still only types, on the press.
  await page.keyboard.down('Enter')
  await expect(text).toHaveText('Q')
  await pastAHold(page)
  await page.keyboard.up('Enter')
  await expect(ended).toHaveText('nothing')
  await press(page, 'ArrowRight', 'Enter')
  await expect(text).toHaveText('Qw')
  // A real keyboard's Backspace deletes one letter too, not two.
  await press(page, 'Backspace')
  await expect(text).toHaveText('Q')
  await press(page, 'Enter', 'Escape')
  await expect(text).toHaveText('Q')
  await press(page, 'Escape')
  await expect(text).toHaveText('')
  await press(page, 'Escape')
  await expect(ended).toHaveText('Cancelled ""')
  await tv.expectKey('rename')

  // The mouse brings a text box; a press of the remote only brings the grid back.
  await press(page, 'Enter')
  await tv.expectKey('text-entry:keys:1:0')
  for (const key of ['ArrowLeft', 'Enter', 'Escape']) {
    await page.mouse.move(300, 300)
    await page.mouse.move(360, 330, { steps: 5 })
    await expect(page.getByRole('textbox', { name: 'Shelf Name' })).toBeFocused()
    await press(page, key)
    await tv.expectKey('text-entry:keys:1:0')
    await expect(text).toHaveText('')
  }
  await expect(ended).toHaveText('Cancelled ""')
})

test('a pad and the mouse beside the remote show their own hints, and it takes over again', async ({ page }) => {
  const { pad, tv } = await open(page, 'inbox-bread', { path: '/videos' })
  await expect(hints(page).first()).toHaveText('OKPlay')
  await pad.connect()
  await pad.press('right')
  await expect(page.getByRole('img', { name: 'A button' })).toBeVisible()
  await expect(page.locator('kbd').filter({ visible: true })).toHaveCount(0)
  await press(page, 'ArrowLeft')
  await expect(hints(page).first()).toHaveText('OKPlay')
  await page.mouse.move(300, 300)
  await page.mouse.move(360, 330, { steps: 5 })
  expect(await tv.mode()).toBe('mouse')
  await expect(hints(page).first()).toHaveText('EnterPlay')
  await press(page, 'ArrowRight')
  await expect(hints(page).first()).toHaveText('OKPlay')
  await onlyRemoteNames(page)
})

// Back in the rail ----------------------------------------------------------------

test("Back in the rail is the app's: Home from another section, and out from Home", async ({ page }) => {
  const { tv } = await open(page, 'inbox-bread', { path: '/videos' })
  await press(page, 'Escape')
  await tv.expectKey('rail:videos')
  await expect(title(page)).toHaveText('Videos')
  // The section the page is in, not the one focus is on.
  await press(page, 'ArrowUp')
  await tv.expectKey('rail:home')
  await press(page, 'Escape')
  await expect(title(page)).toHaveText('Harbor Lights')
  await tv.expectKey('resume')
  await press(page, 'Escape')
  await tv.expectKey('rail:home')
  await expect(toast(page, 'Evening would close here')).toHaveCount(0)
  await press(page, 'Escape')
  await expect(toast(page, 'Evening would close here')).toBeVisible()
})

test('Back in the rail does nothing in an app that asks for nothing', async ({ page }) => {
  const { tv } = await open(page, 'inbox-bread', { path: '/videos', story: 'tv-app--evening' })
  await press(page, 'Escape', 'Escape', 'Escape')
  await tv.expectKey('rail:videos')
  await expect(title(page)).toHaveText('Videos')
  await expect(page).toHaveURL(/#\/videos$/)
})

test("a Back pressed before a section's page is drawn is not Back in the rail", async ({ page }) => {
  const { tv } = await open(page, 'welcome', { story: 'tv-app--slow-section' })
  const brand = page.getByRole('navigation', { name: 'Sections' })
  await press(page, 'ArrowLeft', 'ArrowDown', 'ArrowDown')
  await tv.expectKey('rail:late')
  await press(page, 'Enter')
  await expect(page).toHaveURL(/#\/late$/)
  await expect(title(page)).toHaveText('Home')
  await press(page, 'Escape')
  await page.evaluate(() => window.dispatchEvent(new Event('page-ready')))
  await expect(title(page)).toHaveText('Late')
  await tv.expectKey('rail:late')
  await expect(brand).toContainText('evening')
  await press(page, 'Escape')
  await expect(brand).toContainText('left Late')
})

for (const theme of ['light', 'dark'] as const) {
  test(`axe passes with a remote's hints, on a page, a menu, the grid and the player, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const passes = async (name: string) => {
      await onlyRemoteNames(page)
      await waitForTransitions(page)
      expect((await new AxeBuilder({ page }).analyze()).violations, name).toEqual([])
    }
    await open(page, 'inbox-bread', { path: '/videos', theme })
    await passes('a page')
    await holdEnter(page, () => expect(menu(page)).toBeVisible())
    await passes('a menu')
    await open(page, 'search-keys:0:0', { path: '/search', theme })
    await press(page, 'Enter')
    await passes('the grid')
    await open(page, null, { path: '/play/synth', theme })
    await media(page, 'MediaPlayPause')
    await passes('the player')
  })
}
