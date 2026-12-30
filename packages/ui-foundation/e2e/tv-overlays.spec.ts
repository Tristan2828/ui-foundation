import type { Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'
import { fakeGamepad, type FakeGamepad } from '../src/testing/gamepad'
import { tvFocus } from '../src/testing/tv'

// The couch overlays in a real browser (TV/Overlays): where a menu and a
// dialog open, a menu's pages, what is behind them kept still, focus given
// back, and a toast's Undo by the app's action (X). Each driven with the pad
// and with the keys where the two differ.
const story = (id: string, theme: string) => `http://localhost:6180/story.html?id=tv-overlays--${id}&theme=${theme}`

type Story = 'menu' | 'menu-with-sub-pages' | 'menu-over-a-waiting-page' | 'dialog' | 'toast-with-undo'

async function open(page: Page, id: Story, { theme = 'light', width = 1920 }: { theme?: 'light' | 'dark'; width?: number } = {}) {
  await page.setViewportSize({ width, height: (width * 9) / 16 })
  const pad = await fakeGamepad(page)
  await page.goto(story(id, theme))
  const tv = tvFocus(page)
  await tv.expectKey('Harbor Light')
  await pad.connect()
  return { pad, tv, on: (label: string) => expect(tv.focused()).toContainText(label) }
}

const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', south: 'Enter', east: 'Escape', west: 'x' } as const
type Press = (...buttons: (keyof typeof KEYS)[]) => Promise<void>
const withPad = (_page: Page, pad: FakeGamepad): Press => async (...buttons) => {
  for (const button of buttons) await pad.press(button)
}
const withKeys = (page: Page): Press => async (...buttons) => {
  for (const button of buttons) await page.keyboard.press(KEYS[button])
}

const card = (page: Page, title: string) => page.locator(`[data-focus-item="${title}"]`)
const dialog = (page: Page) => page.getByRole('dialog')
const send = (page: Page, event: 'story-asks' | 'story-loaded') => page.evaluate((name) => void window.dispatchEvent(new Event(name)), event)
const did = (page: Page) => page.getByTestId('did')

for (const [name, pressing] of [
  ['the pad', withPad],
  ['the keys', withKeys],
] as const) {
  test.describe(`with ${name}`, () => {
    test('a menu opens on its first item, stops at its ends, runs one and gives focus back', async ({ page }) => {
      const { pad, tv, on } = await open(page, 'menu')
      const press = pressing(page, pad)
      await press('right', 'south')
      await expect(page.getByRole('dialog', { name: 'The Long Walk' })).toBeVisible()
      await on('Play')
      await expect(page.getByRole('menuitem', { name: 'Play' })).toBeFocused()
      // No wrap, and no way out to the cards behind.
      await press('up', 'left', 'right')
      await on('Play')
      await press('down', 'down', 'down', 'down')
      await on('Remove')
      await press('up')
      await on('Mark as Watched')
      await press('south')
      await expect(dialog(page)).toHaveCount(0)
      await expect(did(page)).toHaveText('Watched')
      await tv.expectKey('The Long Walk')
      await expect(card(page, 'The Long Walk')).toBeFocused()
    })

    test('an item that keeps the menu open runs and stays; back closes and runs nothing', async ({ page }) => {
      const { pad, tv, on } = await open(page, 'menu')
      const press = pressing(page, pad)
      await press('south', 'down', 'south')
      await expect(did(page)).toHaveText('Queue')
      await on('Add to Queue')
      await press('down', 'east')
      await expect(dialog(page)).toHaveCount(0)
      await expect(did(page)).toHaveText('Queue')
      await tv.expectKey('Harbor Light')
    })

    test('a menu whose item removes the card that opened it gives focus to its neighbour', async ({ page }) => {
      const { pad, tv } = await open(page, 'menu')
      const press = pressing(page, pad)
      await press('right', 'south', 'down', 'down', 'down', 'south')
      await expect(card(page, 'The Long Walk')).toHaveCount(0)
      await tv.expectKey('Paper Boats')
      await expect(card(page, 'Paper Boats')).toBeFocused()
    })

    test('a sub-page opens on its checked item, and back or left returns to the item it came from', async ({ page }) => {
      const { pad, tv, on } = await open(page, 'menu-with-sub-pages')
      const press = pressing(page, pad)
      await press('south', 'down', 'south')
      await expect(page.getByRole('dialog', { name: 'Speed' })).toBeVisible()
      await on('1.25×')
      await expect(page.getByRole('menuitemradio', { name: '1.25×' })).toBeFocused()
      await expect(page.getByRole('menuitemradio', { name: '1.25×' })).toBeChecked()
      // On the first page left does nothing; here it goes back, as B does.
      await press('left')
      await expect(page.getByRole('dialog', { name: 'Playback' })).toBeVisible()
      await on('Speed')
      await press('left')
      await on('Speed')

      // Two pages down: each back is one page.
      await press('down', 'south', 'down', 'down', 'down', 'south')
      await expect(page.getByRole('dialog', { name: 'Text Size' })).toBeVisible()
      await on('Medium')
      await press('east')
      await expect(page.getByRole('dialog', { name: 'Captions' })).toBeVisible()
      await on('Text Size')
      await press('east')
      await on('Captions')
      await expect(page.getByRole('dialog', { name: 'Playback' })).toBeVisible()
      await press('east')
      await expect(dialog(page)).toHaveCount(0)
      await tv.expectKey('Harbor Light')
    })

    test('a pick on a sub-page closes the menu, or moves its check and stays', async ({ page }) => {
      const { pad, on } = await open(page, 'menu-with-sub-pages')
      const press = pressing(page, pad)
      await press('south', 'down', 'south', 'down', 'south')
      await expect(dialog(page)).toHaveCount(0)
      // Afresh: its first page, with the new value.
      await press('south')
      await on('Chapters')
      await expect(page.getByRole('menuitem', { name: 'Speed' })).toContainText('1.5×')
      await press('down', 'down', 'south', 'down', 'south')
      await expect(page.getByRole('menuitemradio', { name: 'English' })).toBeChecked()
      await expect(page.getByRole('menuitemradio', { name: 'Off' })).not.toBeChecked()
      await on('English')
    })

    test('a menu opened and closed while the page waits for an item gives focus back, and the item still takes it', async ({ page }) => {
      const { pad, tv, on } = await open(page, 'menu-over-a-waiting-page')
      const press = pressing(page, pad)
      await send(page, 'story-asks')
      await press('west')
      await on('Chapters')
      await press('east')
      await expect(dialog(page)).toHaveCount(0)
      await tv.expectKey('Harbor Light')
      await send(page, 'story-loaded')
      await tv.expectKey('more')
    })

    test('a menu changes page with focus while the page behind waits for an item', async ({ page }) => {
      const { pad, tv, on } = await open(page, 'menu-over-a-waiting-page')
      const press = pressing(page, pad)
      await press('west', 'down', 'south')
      await on('1.25×')
      await send(page, 'story-asks')
      await press('east')
      await expect(page.getByRole('dialog', { name: 'Playback' })).toBeVisible()
      await on('Speed')
      await expect(page.getByRole('menuitem', { name: 'Speed' })).toBeFocused()
      await press('east')
      await expect(dialog(page)).toHaveCount(0)
      await tv.expectKey('Harbor Light')
      await send(page, 'story-loaded')
      await tv.expectKey('more')
    })

    test('a dialog opens on Cancel: a stray press and back both change nothing', async ({ page }) => {
      const { pad, tv, on } = await open(page, 'dialog')
      const press = pressing(page, pad)
      for (const way of ['south', 'east'] as const) {
        await press('south')
        await expect(page.getByRole('dialog', { name: 'Remove Harbor Light?' })).toBeVisible()
        await on('Cancel')
        await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused()
        await press(way)
        await expect(dialog(page)).toHaveCount(0)
        await tv.expectKey('Harbor Light')
      }
    })

    test('a dialog runs its action, closes, and focus goes to the neighbour of what it removed', async ({ page }) => {
      const { pad, tv, on } = await open(page, 'dialog')
      const press = pressing(page, pad)
      await press('left', 'right', 'right', 'right', 'south', 'right')
      await on('Remove')
      await press('south')
      await expect(dialog(page)).toHaveCount(0)
      await expect(card(page, 'North Ridge')).toHaveCount(0)
      await tv.expectKey('Paper Boats')
    })

    test("a toast's Undo is the app's action, the newest toast's only, and focus never goes to it", async ({ page }) => {
      const { pad, tv } = await open(page, 'toast-with-undo')
      const press = pressing(page, pad)
      const removed = page.getByTestId('removed')
      await press('south', 'right', 'south')
      await expect(page.getByText('Removed The Long Walk')).toBeVisible()
      await expect(removed).toHaveText('Harbor Light, The Long Walk')
      await press('down', 'down')
      await tv.expectKey('The Long Walk')
      await expect(card(page, 'The Long Walk')).toBeFocused()

      // Once; the one before it was retired, so the page has its action back.
      await press('west')
      await expect(removed).toHaveText('Harbor Light')
      await tv.expectKey('The Long Walk')
      await press('west')
      await expect(removed).toHaveText('Harbor Light, the page')
    })
  })
}

test('a button held across the opening activates nothing', async ({ page }) => {
  const { pad, on } = await open(page, 'dialog')
  // The dialog opens on Cancel: a second press would close it.
  await page.keyboard.down('Enter')
  await on('Cancel')
  for (let i = 0; i < 5; i++) await page.keyboard.down('Enter')
  await on('Cancel')
  await page.keyboard.up('Enter')
  await on('Cancel')
  await page.keyboard.press('Enter')
  await expect(dialog(page)).toHaveCount(0)

  await pad.hold('south')
  await on('Cancel')
  // Past a held button's first repeat, for one that had it.
  await page.waitForFunction((from) => performance.now() - from > 600, await page.evaluate(() => performance.now()))
  await on('Cancel')
  await pad.release('south')
  await on('Cancel')
})

test('nothing behind an open menu is hovered or clicked: a click there closes it', async ({ page }) => {
  const { tv, on } = await open(page, 'menu')
  await page.keyboard.press('Enter')
  await on('Play')
  const behind = (await card(page, 'North Ridge').boundingBox())!
  const [x, y] = [behind.x + behind.width / 2, behind.y + behind.height / 2]
  await page.mouse.move(x - 60, y)
  await page.mouse.move(x, y, { steps: 6 })
  await expect.poll(() => tv.mode()).toBe('mouse')
  await on('Play')
  // Straight at the card, past the backdrop: still nothing.
  await card(page, 'North Ridge').dispatchEvent('click')
  await expect(page.getByRole('dialog', { name: 'Harbor Light' })).toBeVisible()
  await on('Play')

  await page.mouse.click(x, y)
  await expect(dialog(page)).toHaveCount(0)
  await tv.expectKey('Harbor Light')
})

test('the mouse picks from a menu, and the first Escape after it only puts it away', async ({ page }) => {
  const { tv, on } = await open(page, 'menu-with-sub-pages')
  await card(page, 'Paper Boats').click()
  await page.getByRole('menuitem', { name: 'Speed' }).click()
  await on('1.25×')
  await page.keyboard.press('Escape')
  await expect.poll(() => tv.mode()).toBe('keys')
  await expect(page.getByRole('dialog', { name: 'Speed' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Playback' })).toBeVisible()
  await on('Speed')
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await tv.expectKey('Paper Boats')
})

test('a long page scrolls to the focused item and stays inside the screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const { on } = await open(page, 'menu-with-sub-pages', { width: 1280 })
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await on('Chapter 1')
  for (let i = 0; i < 23; i++) await page.keyboard.press('ArrowDown')
  await on('Chapter 24')
  await expect(page.getByRole('menuitem', { name: 'Chapter 24' })).toBeInViewport({ ratio: 0.99 })
  const box = (await dialog(page).boundingBox())!
  expect(box.y).toBeGreaterThan(0)
  expect(box.y + box.height).toBeLessThan(720)
})

test('a toast shows its button for the pad and its key for the keys, and a failed undo says so', async ({ page }) => {
  const { pad } = await open(page, 'toast-with-undo')
  await pad.press('south')
  const toasts = page.locator('[data-sonner-toast]').filter({ hasText: 'Removed Harbor Light' })
  await expect(toasts.getByRole('img', { name: 'X button' })).toBeVisible()
  await expect(toasts).not.toHaveAttribute('tabindex')
  // A press on a toast takes nothing from the card.
  await toasts.click()
  await expect(card(page, 'Harbor Light')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(toasts.locator('kbd')).toHaveText('X')
  await expect(toasts.getByRole('img')).toHaveCount(0)

  await card(page, 'fails').click()
  await expect(page.getByText('Moved Paper Boats')).toBeVisible()
  // The first press only puts the mouse away.
  await page.keyboard.press('x')
  await page.keyboard.press('x')
  await expect(page.getByText("Couldn't undo: the server didn’t answer.")).toBeVisible()
})

test('a toast with nothing to undo leaves the action to the page', async ({ page }) => {
  const { tv } = await open(page, 'toast-with-undo')
  await card(page, 'plain').click()
  const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Added' })
  await expect(toast).toHaveText('Added to Queue')
  await page.keyboard.press('x')
  await page.keyboard.press('x')
  await expect(page.getByTestId('removed')).toHaveText('the page')
  await tv.expectKey('plain')
})

for (const theme of ['light', 'dark'] as const) {
  test(`axe passes with each overlay open, ${theme}`, async ({ page }) => {
    const check = async () => {
      // Its entrance over, so colours aren't measured half faded.
      await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {}))))
      const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect(results.violations).toEqual([])
    }
    const pages: [Story, number][] = [
      ['menu', 3],
      ['menu-with-sub-pages', 1],
      ['dialog', 0],
      ['toast-with-undo', 0],
    ]
    for (const [id, down] of pages) {
      const { on } = await open(page, id, { theme })
      await page.keyboard.press('Enter')
      if (id === 'toast-with-undo') await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Removed' })).toBeVisible()
      else await expect(dialog(page)).toBeVisible()
      await check()
      for (let i = 0; i < down; i++) await page.keyboard.press('ArrowDown')
      if (id === 'menu') await on('Remove')
      if (id === 'menu-with-sub-pages') {
        await on('Speed')
        await page.keyboard.press('Enter')
        await on('1.25×')
      }
      if (down > 0) await check()
    }
  })
}
