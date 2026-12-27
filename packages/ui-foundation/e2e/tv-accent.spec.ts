import type { Locator, Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'
import { fakeGamepad } from '../src/testing/gamepad'
import { tvFocus } from '../src/testing/tv'

// Section accents in a real browser (TV/Accent, App/Accent): a page in the
// red with its ring, dialog, menu and toast, from its first frame and with
// no fade; one red card on a page of the app's own colour, the ring and what
// it opens red while the rest of the page isn't; and the app's colour kept
// inside the red. Which page's accent wins is tests/accents.test.ts.
const story = (id: string, palette = 'graphite-amber') => `http://localhost:6180/story.html?id=${id}&theme=dark&palette=${palette}`

const AMBER = { main: 'rgb(189, 120, 1)', light: 'rgb(232, 190, 142)' }
const RED = { main: 'rgb(225, 37, 36)', light: 'rgb(255, 181, 172)' }
const SOLID_DELETE = 'oklch(1 0 0)'
const QUIET_DELETE = 'rgb(234, 144, 137)'
const QUIET_FILL = 'color(srgb 0.237098 0.181647 0.177255)'

async function open(page: Page, id: 'mixed-page' | 'whole-page', at: string, palette?: string) {
  await page.setViewportSize({ width: 1920, height: 1080 })
  const pad = await fakeGamepad(page)
  await page.goto(story(`tv-accent--${id}`, palette))
  const tv = tvFocus(page)
  await tv.expectKey(at)
  await pad.connect()
  return { pad, tv }
}

const item = (page: Page, key: string) => page.locator(`[data-focus-item="${key}"]`)
const ring = (page: Page) => page.locator('[data-tv-ring]')
const railEntry = (page: Page) => page.locator('[data-focus-item^="rail:"][aria-current="page"]')
const dialog = (page: Page) => page.getByRole('dialog')
const css = (locator: Locator, property: string, value: string) => expect(locator).toHaveCSS(property, value)
const link = (within: Locator) => within.locator('.text-link').first()
// The colour a token has on an element.
const token = (locator: Locator, name: string) =>
  locator.evaluate((element, property) => {
    const probe = element.appendChild(document.createElement('i'))
    probe.style.color = `var(${property})`
    const colour = getComputedStyle(probe).color
    probe.remove()
    return colour
  }, name)

async function wears(card: Locator, colours: typeof AMBER) {
  await css(card.locator('.bg-primary').first(), 'background-color', colours.main)
  await css(card.locator('.h-full.bg-primary'), 'background-color', colours.main)
  await css(link(card), 'color', colours.light)
}

async function axe(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {}))))
  const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
  expect(results.violations).toEqual([])
}

test('a card wears the red on a page that does not, and the ring only while it is on it', async ({ page }) => {
  const { pad, tv } = await open(page, 'mixed-page', 'harbor')
  const pageKeepsItsOwn = async () => {
    await expect(page.locator('html')).not.toHaveAttribute('data-accent')
    await wears(item(page, 'harbor'), AMBER)
    await wears(item(page, 'bread'), RED)
    await css(link(page.getByTestId('page-link')), 'color', AMBER.light)
    await css(railEntry(page), 'border-left-color', AMBER.main)
    await css(item(page, 'resume'), 'background-color', AMBER.main)
    expect(await token(page.getByRole('heading', { name: 'Continue' }), '--primary')).toBe(AMBER.main)
  }
  await css(ring(page), 'outline-color', AMBER.main)
  await pageKeepsItsOwn()
  await pad.press('right')
  await tv.expectKey('bread')
  await css(ring(page), 'outline-color', RED.main)
  await pageKeepsItsOwn()
  await pad.press('right')
  await tv.expectKey('boats')
  await css(ring(page), 'outline-color', AMBER.main)
  await pageKeepsItsOwn()
})

// Every frame from now on: the ring's colour with the item it is on, and the
// colours of a list of things on the page.
async function watchFrames(page: Page, watched: Record<string, [selector: string, property: string]>) {
  await page.evaluate((list) => {
    const frames: Record<string, string | null>[] = []
    Object.assign(window, { frames })
    const look = () => {
      const frame: Record<string, string | null> = { focused: document.querySelector('[data-focused]')?.getAttribute('data-focus-item') ?? null }
      for (const [name, [selector, property]] of Object.entries(list)) {
        const element = document.querySelector(selector)
        frame[name] = element && !(element as HTMLElement).hidden ? getComputedStyle(element).getPropertyValue(property) : null
      }
      frames.push(frame)
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  }, watched)
  return () => page.evaluate(() => (window as unknown as { frames: Record<string, string | null>[] }).frames)
}

test('nothing else on a mixed page changes colour in any frame as focus crosses a red card', async ({ page }) => {
  const { pad, tv } = await open(page, 'mixed-page', 'harbor')
  const frames = await watchFrames(page, {
    ring: ['[data-tv-ring]', 'outline-color'],
    card: ['[data-focus-item="harbor"] .h-full.bg-primary', 'background-color'],
    link: ['[data-testid="page-link"] .text-link', 'color'],
    rail: ['[data-focus-item^="rail:"][aria-current="page"]', 'border-left-color'],
  })
  for (const at of ['bread', 'boats', 'piano']) {
    await pad.press('right')
    await tv.expectKey(at)
    await css(ring(page), 'outline-color', at === 'boats' ? AMBER.main : RED.main)
  }
  const seen = await frames()
  const colours = (name: string) => [...new Set(seen.map((frame) => frame[name]))]
  expect(colours('card')).toEqual([AMBER.main])
  expect(colours('link')).toEqual([AMBER.light])
  expect(colours('rail')).toEqual([AMBER.main])
  expect(colours('ring').sort()).toEqual([AMBER.main, RED.main].sort())
})

test('a menu and a dialog opened from the red card wear it, from an ordinary one they do not', async ({ page }) => {
  const { pad, tv } = await open(page, 'mixed-page', 'harbor')
  const opened = async (colours: typeof AMBER, deleteWords: string) => {
    await pad.press('start')
    await expect(page.getByRole('menuitem', { name: 'Play' })).toBeVisible()
    expect(await token(dialog(page), '--primary')).toBe(colours.main)
    await css(ring(page), 'outline-color', colours.main)
    // The menu's own way to a dialog: opened from the menu's item.
    await pad.press('down')
    await pad.press('down')
    await pad.press('south')
    await expect(page.getByRole('button', { name: 'Archive' })).toBeVisible()
    await css(dialog(page).getByRole('button', { name: 'Archive' }), 'background-color', colours.main)
    await css(link(dialog(page)), 'color', colours.light)
    await css(dialog(page).getByRole('button', { name: 'Remove' }), 'color', deleteWords)
    await css(ring(page), 'outline-color', colours.main)
    await css(link(page.getByTestId('page-link')), 'color', AMBER.light)
    await pad.press('east')
    await expect(dialog(page)).toHaveCount(0)
  }
  await opened(AMBER, SOLID_DELETE)
  await tv.expectKey('harbor')
  await pad.press('right')
  await opened(RED, QUIET_DELETE)
  await tv.expectKey('bread')
  await css(ring(page), 'outline-color', RED.main)
})

test('a page in the red: the ring, a menu, a dialog and a toast; the kept mark and cards stay the app’s', async ({ page }) => {
  const { pad } = await open(page, 'whole-page', 'bread')
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'red')
  await css(ring(page), 'outline-color', RED.main)
  await css(railEntry(page), 'border-left-color', RED.main)
  await css(item(page, 'kept'), 'background-color', RED.main)
  await css(item(page, 'delete'), 'color', QUIET_DELETE)
  await css(item(page, 'delete'), 'background-color', QUIET_FILL)
  await css(page.getByTestId('brand'), 'color', AMBER.light)
  await wears(item(page, 'bread'), RED)
  await wears(item(page, 'harbor'), AMBER)
  await pad.press('left')
  await css(ring(page), 'outline-color', AMBER.main)
  await pad.press('right')
  await pad.press('start')
  expect(await token(dialog(page), '--primary')).toBe(RED.main)
  await pad.press('down')
  await pad.press('south')
  const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Added to Queue' })
  await expect(toast).toBeVisible()
  expect(await token(toast, '--primary')).toBe(RED.main)
  await pad.press('south')
  await css(page.getByRole('button', { name: 'Archive' }), 'background-color', RED.main)
})

test('the red is there from a page’s first frame, whole, and goes with the page', async ({ page }) => {
  const { pad, tv } = await open(page, 'mixed-page', 'harbor')
  // What outlasts the page, given a transition as a button of the app's could have.
  await page.addStyleTag({ content: '[data-focus-item], .text-link { transition: color 400ms, background-color 400ms, border-color 400ms }' })
  const frames = await watchFrames(page, {
    title: ['h1', '--tv-page-title'],
    rail: ['[data-focus-item="rail:reading"] .text-link', 'color'],
    link: ['[data-testid="page-link"] .text-link', 'color'],
    clips: ['[data-focus-item="kept"]', 'background-color'],
    brand: ['[data-testid="brand"]', 'color'],
  })
  const go = async (section: string, title: string) => {
    await pad.press('east')
    await expect(page.locator('[data-focused]')).toHaveAttribute('data-focus-item', /^rail:/)
    await pad.press('down')
    await tv.expectKey(`rail:${section}`)
    await pad.press('south')
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible()
    await page.evaluate(() => new Promise((done) => setTimeout(done, 500)))
  }
  await go('clips', 'Clips')
  const arrived = await frames()
  const red = arrived.findIndex((frame) => frame.clips !== null)
  expect(red).toBeGreaterThan(0)
  for (const frame of arrived.slice(0, red)) expect([frame.rail, frame.link]).toEqual([AMBER.light, AMBER.light])
  for (const frame of arrived.slice(red)) expect([frame.rail, frame.link, frame.clips]).toEqual([RED.light, RED.light, RED.main])
  await go('reading', 'Reading')
  const left = (await frames()).slice(arrived.length)
  const gone = left.findIndex((frame) => frame.clips === null)
  for (const frame of left.slice(0, gone)) expect([frame.rail, frame.link]).toEqual([RED.light, RED.light])
  for (const frame of left.slice(gone)) expect([frame.rail, frame.link]).toEqual([AMBER.light, AMBER.light])
  expect([...new Set((await frames()).map((frame) => frame.brand))]).toEqual([AMBER.light])
  await expect(page.locator('html')).not.toHaveAttribute('data-accent')
})

test('between two red pages the accent never leaves, and a page of the section can keep the app’s own', async ({ page }) => {
  await open(page, 'whole-page', 'bread')
  await page.evaluate(() => {
    const changes: (string | null)[] = []
    Object.assign(window, { changes })
    new MutationObserver(() => changes.push(document.documentElement.getAttribute('data-accent'))).observe(document.documentElement, { attributeFilter: ['data-accent'] })
  })
  const changes = () => page.evaluate(() => (window as unknown as { changes: (string | null)[] }).changes)
  await item(page, 'more').click()
  await expect(page.getByRole('heading', { level: 1, name: 'More Clips' })).toBeVisible()
  await css(item(page, 'open'), 'background-color', RED.main)
  await page.evaluate(() => new Promise(requestAnimationFrame))
  expect(await changes()).toEqual([])
  await page.locator('[data-focus-item="rail:clips"]').click()
  await item(page, 'kept').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Kept' })).toBeVisible()
  await css(item(page, 'open'), 'background-color', AMBER.main)
  await css(item(page, 'discard'), 'color', SOLID_DELETE)
})

test('desk parts: fills, links and popups in the red card; what is wrong keeps its own red; the kept card is as one outside', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(story('app-accent--cards'))
  const [own, red, kept] = ['own', 'red', 'kept'].map((id) => page.getByTestId(id))
  const button = (card: Locator, name: string) => card.getByRole('button', { name, exact: true })
  const look = (card: Locator) =>
    card.evaluate((element) =>
      [element, ...element.querySelectorAll('*')].map((one) => {
        const { color, backgroundColor, borderColor } = getComputedStyle(one)
        return [color, backgroundColor, borderColor].join()
      }),
    )
  await css(button(own, 'Save'), 'background-color', AMBER.main)
  await css(button(red, 'Save'), 'background-color', RED.main)
  await css(button(red, 'See all'), 'color', RED.light)
  await css(button(red, 'Delete'), 'color', QUIET_DELETE)
  await css(button(red, 'Delete'), 'background-color', QUIET_FILL)
  await css(button(own, 'Delete'), 'color', SOLID_DELETE)
  expect(await look(kept)).toEqual(await look(own))
  // Errors and statuses: the field's edge, the notice and both badges are the page's.
  for (const part of ['[data-slot="input"]', '[data-slot="notice"]', '[data-slot="badge"]']) {
    const of = (card: Locator) =>
      card.locator(part).evaluateAll((all) => all.map((one) => [getComputedStyle(one).borderColor, getComputedStyle(one).backgroundColor, getComputedStyle(one).color]))
    expect((await of(own)).length, part).toBeGreaterThan(0)
    expect(await of(red), part).toEqual(await of(own))
  }
  for (const [card, colours, words] of [[own, AMBER, SOLID_DELETE], [red, RED, QUIET_DELETE], [kept, AMBER, SOLID_DELETE]] as const) {
    await button(card, 'Menu').click()
    const menu = page.getByRole('menu')
    expect(await token(menu, '--primary')).toBe(colours.main)
    await page.getByRole('menuitem', { name: 'Remove' }).hover()
    await css(page.getByRole('menuitem', { name: 'Remove' }), 'color', await token(own, '--destructive'))
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await button(card, 'Popover').click()
    await css(page.getByRole('button', { name: 'Apply' }), 'background-color', colours.main)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Apply' })).toHaveCount(0)
    await button(card, 'Dialog').click()
    await css(dialog(page).getByRole('button', { name: 'Archive' }), 'background-color', colours.main)
    await css(dialog(page).getByRole('button', { name: 'Delete' }), 'color', words)
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toHaveCount(0)
  }
})

for (const palette of ['graphite-periwinkle', 'graphite-amber', 'graphite-silver', 'graphite-green']) {
  test(`axe passes on the accent's pages, with each overlay open, in ${palette}`, async ({ page }) => {
    const { pad } = await open(page, 'mixed-page', 'harbor', palette)
    await pad.press('right')
    await axe(page)
    await pad.press('start')
    await expect(dialog(page)).toBeVisible()
    await axe(page)
    await open(page, 'whole-page', 'bread', palette)
    await axe(page)
    await page.keyboard.press('m')
    await expect(page.getByRole('menuitem', { name: 'Play' })).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Added to Queue' })).toBeVisible()
    await axe(page)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Archive' })).toBeVisible()
    await axe(page)
    await page.goto(story('app-accent--cards', palette))
    await axe(page)
    await page.getByTestId('red').getByRole('button', { name: 'Dialog' }).click()
    await expect(dialog(page)).toBeVisible()
    await axe(page)
  })
}
