import type { Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'
import { fakeGamepad } from '../src/testing/gamepad'
import { tvFocus } from '../src/testing/tv'

// Typing from a couch (TV/Typing): both layouts of the on-screen keyboard
// driven with the pad, and TextEntry turning from the key grid to a text box
// and back as the pad and a real keyboard take turns. What a key types is
// tests/tv-typing-keys.test.ts's too.
const story = (id: string, theme = 'light') => `http://localhost:6180/story.html?id=tv-typing--${id}&theme=${theme}`

const grid = (page: Page) => page.getByRole('group', { name: 'On-screen keyboard' })
const key = (page: Page, name: string) => grid(page).getByRole('button', { name, exact: true })
const cell = (page: Page, id: string) => page.locator(`[data-focus-item="${id}"]`)
const field = (page: Page, name: string) => page.getByRole('textbox', { name })
const display = (page: Page) => page.locator('[data-slot="tv-text-display"] > span')
const ended = (page: Page) => page.getByTestId('ended')
const mode = (page: Page) => page.locator('html')

async function openSearch(page: Page, theme?: string) {
  const pad = await fakeGamepad(page)
  await page.goto(story('search-layout', theme))
  const tv = tvFocus(page)
  await tv.expectKey('keys:0:0')
  await pad.connect()
  return { pad, tv }
}

async function openEntry(page: Page, theme?: string) {
  const pad = await fakeGamepad(page)
  await page.goto(story('full-layout', theme))
  const tv = tvFocus(page)
  await tv.expectKey('rename')
  await pad.connect()
  await pad.press('south')
  await tv.expectKey('text-entry:keys:1:0')
  return { pad, tv }
}

test.describe('the search layout', () => {
  test('shows capitals, types lower case, and its results are beside it', async ({ page }) => {
    const { pad, tv } = await openSearch(page)
    await expect(grid(page).getByRole('button')).toHaveText([
      ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
      'Space',
      'Delete',
      'Clear',
      'Search',
    ])
    await expect(display(page)).toHaveText('Search titles')
    await pad.press('south')
    await expect(display(page)).toHaveText('a')
    // Down a row: J.
    await pad.press('down')
    await pad.press('south')
    await expect(display(page)).toHaveText('aj')
    await expect(cell(page, 'Harbor Light')).toHaveCount(0)
    await pad.press('east')
    await expect(display(page)).toHaveText('a')
    // Right off the end of the row is the results; back to the left, the first letter again.
    for (let i = 0; i < 9; i++) await pad.press('right')
    await expect(tv.focused()).not.toHaveAttribute('data-focus-item', /^keys/)
    await pad.press('left')
    await tv.expectKey('keys:0:0')
  })

  test('the bottom row and the shortcuts: space, delete, clear and search', async ({ page }) => {
    const { pad, tv } = await openSearch(page)
    await pad.press('south')
    await pad.press('north')
    await pad.press('south')
    await expect(display(page)).toHaveText('a a')
    for (let i = 0; i < 4; i++) await pad.press('down')
    await tv.expectKey('keys:space')
    await pad.press('south')
    await pad.press('right')
    await tv.expectKey('keys:delete')
    await pad.press('south')
    await pad.press('south')
    await expect(display(page)).toHaveText('a ', { useInnerText: true })
    await pad.press('start')
    await expect(page.getByTestId('searched')).toHaveText('a')
    await pad.press('right')
    await pad.press('south')
    await expect(display(page)).toHaveText('Search titles')
    await pad.press('right')
    await tv.expectKey('keys:submit')
    await pad.press('south')
    await expect(page.getByTestId('searched')).toHaveText('')
  })

  test('with the keys the field is a text box with focus, and up and down leave it', async ({ page }) => {
    const { tv } = await openSearch(page)
    await page.keyboard.press('ArrowRight')
    await expect(field(page, 'Search')).toBeFocused()
    await page.keyboard.type('night f')
    await expect(field(page, 'Search')).toHaveValue('night f')
    await page.keyboard.press('Backspace')
    await expect(field(page, 'Search')).toHaveValue('night ')
    await expect(cell(page, 'Night Ferry')).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await expect(tv.focused()).toHaveAttribute('data-focus-item', /^keys:/)
    await page.keyboard.press('ArrowUp')
    await expect(field(page, 'Search')).toBeFocused()
  })
})

test.describe('the full layout', () => {
  test('types what its keys show, and Shift goes from off to the next letter to locked', async ({ page }) => {
    const { pad, tv } = await openEntry(page)
    // An empty name starts with a capital, which the first letter uses up.
    await expect(key(page, 'Q')).toBeVisible()
    await pad.press('south')
    await expect(key(page, 'q')).toBeVisible()
    await pad.press('south')
    await expect(display(page)).toHaveText('Qq')
    await expect(key(page, 'Shift')).toBeVisible()
    await pad.press('l2')
    await expect(key(page, 'Shift, next letter')).toBeVisible()
    // A digit doesn't use it up.
    await pad.press('up')
    await pad.press('south')
    await pad.press('down')
    await tv.expectKey('text-entry:keys:1:0')
    await pad.press('south')
    await pad.press('south')
    await expect(display(page)).toHaveText('Qq1Qq')
    await pad.press('l2')
    await pad.press('l2')
    await expect(key(page, 'Shift, locked')).toHaveText('CAPS')
    await pad.press('south')
    await pad.press('south')
    await expect(display(page)).toHaveText('Qq1QqQQ')
    await pad.press('l2')
    await expect(key(page, 'q')).toBeVisible()
    // Emptied, it is a new name again.
    await cell(page, 'text-entry:keys:clear').evaluate((el: HTMLElement) => el.click())
    await expect(display(page)).toHaveText('')
    await expect(key(page, 'Q')).toBeVisible()
  })

  test('the symbols page keeps the focused key, and a symbol goes back to letters where a digit does not', async ({ page }) => {
    const { pad, tv } = await openEntry(page)
    await pad.press('right')
    await tv.expectKey('text-entry:keys:1:1')
    await pad.press('r2')
    await tv.expectKey('text-entry:keys:1:1')
    await expect(tv.focused()).toHaveText('?')
    await pad.press('up')
    await pad.press('south')
    await expect(key(page, 'Letters')).toBeVisible()
    await pad.press('down')
    await pad.press('south')
    await expect(display(page)).toHaveText('2?')
    await tv.expectKey('text-entry:keys:1:1')
    await expect(tv.focused()).toHaveText('W')
    await expect(key(page, 'Symbols')).toBeVisible()
  })

  test('back deletes while the text has changed, then cancels with the text it opened with', async ({ page }) => {
    const { pad, tv } = await openEntry(page)
    await pad.press('south')
    await pad.press('south')
    await pad.press('start')
    await expect(ended(page)).toHaveText('Saved "Qq"')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await tv.expectKey('rename')
    await pad.press('south')
    await tv.expectKey('text-entry:keys:1:0')
    await expect(display(page)).toHaveText('Qq')
    await pad.press('south')
    await expect(display(page)).toHaveText('Qqq')
    await pad.press('east')
    await expect(display(page)).toHaveText('Qq')
    await pad.press('east')
    await expect(ended(page)).toHaveText('Cancelled "Qq"')
    await tv.expectKey('rename')
    // Deleted past where it opened, it still gets out, with the text as it was.
    await pad.press('south')
    await tv.expectKey('text-entry:keys:1:0')
    await cell(page, 'text-entry:keys:clear').evaluate((el: HTMLElement) => el.click())
    await expect(display(page)).toHaveText('')
    await pad.press('east')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(ended(page)).toHaveText('Cancelled "Qq"')
  })

  test('a button held across the opening types nothing', async ({ page }) => {
    await page.clock.install()
    const pad = await fakeGamepad(page)
    await page.goto(story('full-layout'))
    const tv = tvFocus(page)
    await tv.expectKey('rename')
    await pad.connect()
    await pad.hold('south')
    await tv.expectKey('text-entry:keys:1:0')
    // Well past the time a held button takes to repeat.
    await page.clock.runFor(2_000)
    await expect(display(page)).toHaveText('')
    await pad.release('south')
    await page.clock.runFor(100)
    await expect(display(page)).toHaveText('')
    // Pressed afresh, it types.
    await pad.hold('south')
    await page.clock.runFor(100)
    await expect(display(page)).toHaveText('Q')
  })

  test('a key held across the opening types nothing', async ({ page }) => {
    await fakeGamepad(page)
    await page.goto(story('full-layout'))
    await tvFocus(page).expectKey('rename')
    await page.keyboard.down('Enter')
    await expect(field(page, 'Shelf Name')).toBeFocused()
    await page.keyboard.down('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.up('Enter')
    // A repeat whose first press the box never had.
    await field(page, 'Shelf Name').evaluate((el) => {
      const held = new KeyboardEvent('keydown', { key: 'x', repeat: true, bubbles: true, cancelable: true })
      el.dispatchEvent(held)
      el.setAttribute('data-held-prevented', String(held.defaultPrevented))
    })
    await expect(field(page, 'Shelf Name')).toHaveAttribute('data-held-prevented', 'true')
  })
})

test.describe('the look follows what is in use', () => {
  test('a typed character is typed as the grid turns into a text box; the pad brings the grid back with the text', async ({ page }) => {
    const { pad, tv } = await openEntry(page)
    await pad.press('south')
    await pad.press('south')
    // y is the app's own key for a space: it types itself, once.
    await page.keyboard.press('y')
    await expect(mode(page)).toHaveAttribute('data-input', 'keys')
    await expect(grid(page)).toHaveCount(0)
    await expect(field(page, 'Shelf Name')).toBeFocused()
    await expect(field(page, 'Shelf Name')).toHaveValue('Qqy')
    await page.keyboard.type(' two')
    await expect(field(page, 'Shelf Name')).toHaveValue('Qqy two')
    // The pad's first press only turns it back.
    await pad.press('south')
    await tv.expectKey('text-entry:keys:1:0')
    await expect(display(page)).toHaveText('Qqy two')
    await pad.press('east')
    await expect(display(page)).toHaveText('Qqy tw')
    await page.keyboard.press('Backspace')
    await expect(field(page, 'Shelf Name')).toHaveValue('Qqy t')
  })

  for (const press of ['Enter', 'ArrowDown', 'Escape', 'F2']) {
    test(`${press} on the grid only turns it into the text box`, async ({ page }) => {
      const { pad } = await openEntry(page)
      await pad.press('south')
      await page.keyboard.press(press)
      await expect(field(page, 'Shelf Name')).toBeFocused()
      await expect(field(page, 'Shelf Name')).toHaveValue('Q')
      await expect(ended(page)).toHaveText('nothing')
    })
  }

  for (const button of ['down', 'east', 'start'] as const) {
    test(`${button} on the pad only turns the text box into the grid`, async ({ page }) => {
      const { pad, tv } = await openEntry(page)
      await page.keyboard.type('ab')
      await expect(field(page, 'Shelf Name')).toHaveValue('ab')
      await pad.press(button)
      await tv.expectKey('text-entry:keys:1:0')
      await expect(display(page)).toHaveText('ab')
      await expect(ended(page)).toHaveText('nothing')
    })
  }

  test('the text box: down to its button, which submits', async ({ page }) => {
    const { tv } = await openEntry(page)
    await page.keyboard.type('Paper Comets')
    await page.keyboard.press('ArrowDown')
    await tv.expectKey('text-entry:submit')
    await page.keyboard.press('ArrowUp')
    await expect(field(page, 'Shelf Name')).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(ended(page)).toHaveText('Saved "Paper Comets"')
    await tv.expectKey('rename')
  })

  test('with the mouse: a text box, and its button by a click', async ({ page }) => {
    await openEntry(page)
    await page.mouse.move(300, 300)
    await page.mouse.move(360, 330, { steps: 5 })
    await expect(mode(page)).toHaveAttribute('data-input', 'mouse')
    await expect(field(page, 'Shelf Name')).toBeFocused()
    await page.keyboard.type('Rain')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(ended(page)).toHaveText('Saved "Rain"')
  })
})

test('text longer than the field keeps its end in view', async ({ page }) => {
  const { pad } = await openEntry(page)
  await page.keyboard.type('a very long name for a shelf that will not fit in the field it is typed in, whatever is done')
  await pad.press('south')
  await expect(grid(page)).toBeVisible()
  const past = await page.locator('[data-slot="tv-text-display"]').evaluate((el) => {
    const text = el.firstElementChild!.getBoundingClientRect()
    const box = el.getBoundingClientRect()
    return { right: box.right - text.right, left: text.left - box.left }
  })
  expect(past.right).toBeGreaterThan(0)
  expect(past.left).toBeLessThan(0)
})

for (const width of [1920, 1280]) {
  test(`nothing is cut off at ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: (width * 9) / 16 })
    const cutOff = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>('[data-slot="on-screen-keyboard"] button'))
          .filter((el) => {
            const box = el.getBoundingClientRect()
            return el.scrollWidth > el.clientWidth || box.right > innerWidth || box.bottom > innerHeight || box.left < 0 || box.top < 0
          })
          .map((el) => el.textContent),
      )
    await openSearch(page)
    expect(await cutOff()).toEqual([])
    await openEntry(page)
    expect(await cutOff()).toEqual([])
  })
}

for (const theme of ['light', 'dark'] as const) {
  test(`axe passes on both layouts and the text box, ${theme}`, async ({ page }) => {
    const check = async () => {
      // The dialog has faded in.
      await page.waitForFunction(() => document.getAnimations().every((one) => one.effect?.getTiming().iterations === Infinity || one.playState === 'finished'))
      const results = await new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
      expect(results.violations).toEqual([])
    }
    const { pad } = await openSearch(page, theme)
    await check()
    await pad.press('south')
    await check()
    await openEntry(page, theme)
    await pad.press('l2')
    await check()
    await page.keyboard.type('a')
    await expect(field(page, 'Shelf Name')).toBeFocused()
    await check()
  })
}
