import type { Locator, Page } from '@playwright/test'
import { waitForTransitions } from '../src/testing/transitions'
import { expect, test } from './test'

// Edge to edge on a phone (`viewport-fit=cover`): the browser's own
// env(safe-area-inset-*) values set over CDP, and what's pinned to the
// screen's edges checked clear of them. Portrait has a notch over the top
// and a home bar; landscape a notch at the side (iOS insets both) and a
// home bar. A big phone on its side is wider than 48rem, so it gets the
// laptop's layout: the fixed sidebar, no bottom bar. A small one keeps
// the phone's. Each check also holds the exact size, so an inset padded
// twice fails too.
const story = (id: string) => `http://localhost:6180/story.html?id=${id}`

type Insets = { top: number; right: number; bottom: number; left: number }
type Phone = { width: number; height: number; insets: Insets }

const PORTRAIT: Phone = { width: 393, height: 852, insets: { top: 59, right: 0, bottom: 34, left: 0 } }
const LANDSCAPE: Phone = { width: 852, height: 393, insets: { top: 0, right: 59, bottom: 21, left: 59 } }
const SMALL_LANDSCAPE: Phone = { width: 740, height: 360, insets: { top: 0, right: 40, bottom: 21, left: 44 } }

async function open(page: Page, id: string, phone: Phone) {
  await page.setViewportSize({ width: phone.width, height: phone.height })
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: phone.insets })
  await page.goto(story(id))
  // The state at the window's own edges, without the harness's padding.
  await page.addStyleTag({ content: '#root > div, #root > div > div { padding: 0 !important }' })
  // The override took: without it every check below would pass on zeros.
  const top = await page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.cssText = 'position:fixed;height:env(safe-area-inset-top);width:env(safe-area-inset-left)'
    document.body.append(probe)
    const box = probe.getBoundingClientRect()
    probe.remove()
    return { top: box.height, left: box.width }
  })
  expect(top).toEqual({ top: phone.insets.top, left: phone.insets.left })
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error(`no box: ${locator}`)
  return { ...box, right: box.x + box.width, bottom: box.y + box.height }
}

/** Every one of these on screen is inside the insets. */
async function expectClear(locator: Locator, { width, height, insets }: Phone) {
  await expect(locator.filter({ visible: true }).first()).toBeVisible()
  await waitForTransitions(locator.page())
  let checked = 0
  for (const each of await locator.all()) {
    if (!(await each.isVisible())) continue
    const box = await boxOf(each)
    checked++
    const what = `${each}`
    expect(box.x, `left of ${what}`).toBeGreaterThanOrEqual(insets.left - 0.5)
    expect(box.right, `right of ${what}`).toBeLessThanOrEqual(width - insets.right + 0.5)
    expect(box.y, `top of ${what}`).toBeGreaterThanOrEqual(insets.top - 0.5)
    expect(box.bottom, `bottom of ${what}`).toBeLessThanOrEqual(height - insets.bottom + 0.5)
  }
  expect(checked).toBeGreaterThan(0)
}

const header = (page: Page) => page.locator('[data-slot=app-shell-column] > header')
const bar = (page: Page) => page.getByRole('navigation', { name: 'Bottom Bar' })
const controls = (within: Locator) => within.locator('a, button')

test.describe('AppShell', () => {
  for (const [name, phone] of [
    ['portrait', PORTRAIT],
    ['landscape', LANDSCAPE],
    ['a small phone, landscape', SMALL_LANDSCAPE],
  ] as const) {
    test(`the header clears the insets, once: ${name}`, async ({ page }) => {
      await open(page, 'app-appshell--bottom-bar', phone)
      await expectClear(controls(header(page)), phone)
      const box = await boxOf(header(page))
      expect(box.y).toBe(0)
      expect(box.height).toBe(56 + phone.insets.top)
      // Its own edge is the screen's; its last control 16px inside the inset.
      expect(box.right).toBe(phone.width)
      const last = await boxOf(controls(header(page)).last())
      expect(phone.width - phone.insets.right - last.right).toBeCloseTo(16, 0)
    })

    test(`the page's words clear the sides, once: ${name}`, async ({ page }) => {
      await open(page, 'app-appshell--bottom-bar', phone)
      const padded = page.locator('[data-slot=app-shell-page]')
      const box = await boxOf(padded)
      expect(box.right).toBe(phone.width - phone.insets.right)
      const beside = phone.width < 768 ? phone.insets.left : 256 + phone.insets.left
      expect(box.x).toBe(beside)
    })
  }

  for (const [name, phone] of [
    ['portrait', PORTRAIT],
    ['a small phone, landscape', SMALL_LANDSCAPE],
  ] as const) {
    test(`the bottom bar and its sheet clear the insets, once: ${name}`, async ({ page }) => {
      await open(page, 'app-appshell--bottom-bar', phone)
      await expectClear(controls(bar(page)), phone)
      const box = await boxOf(bar(page))
      // The bar's fill reaches the edges.
      expect([box.x, box.right, box.bottom]).toEqual([0, phone.width, phone.height])
      expect(box.height).toBe(65 + phone.insets.bottom)
      const padding = await page.locator('[data-slot=app-shell-page]').evaluate((element) => parseFloat(getComputedStyle(element).paddingBottom))
      expect(padding).toBe(24 + 65 + phone.insets.bottom)

      await bar(page).getByRole('button', { name: 'Household' }).click()
      const sheet = page.getByRole('dialog', { name: 'Home and money' })
      await expect(sheet).toBeVisible()
      await waitForTransitions(page)
      await expectClear(sheet.getByRole('button'), phone)
      const sheetBox = await boxOf(sheet)
      expect(sheetBox.bottom).toBe(phone.height)
      const list = await boxOf(sheet.getByRole('navigation'))
      expect(phone.height - phone.insets.bottom - list.bottom).toBeCloseTo(16, 0)
      expect(list.x).toBeGreaterThanOrEqual(phone.insets.left)
      expect(list.right).toBeLessThanOrEqual(phone.width - phone.insets.right)
    })

    test(`the sidebar's sheet clears the insets: ${name}`, async ({ page }) => {
      await open(page, 'app-appshell--standard-no-bar', phone)
      await page.getByRole('button', { name: 'Toggle Sidebar' }).click()
      const sheet = page.getByRole('dialog', { name: 'Sidebar' })
      await expect(sheet).toBeVisible()
      await expectClear(sheet.locator('[data-slot=sidebar-header], [data-slot=sidebar-content], [data-slot=sidebar-footer]'), phone)
      const box = await boxOf(sheet)
      expect([box.x, box.y, box.bottom]).toEqual([0, 0, phone.height])
    })
  }

  for (const id of ['app-appshell--standard', 'app-appshell--standard-rail']) {
    test(`landscape on a big phone: the fixed sidebar clears the notch and the home bar (${id})`, async ({ page }) => {
      await open(page, id, LANDSCAPE)
      await expect(bar(page)).toBeHidden()
      const sidebar = page.locator('[data-slot=sidebar-container]')
      await expectClear(sidebar.locator('[data-slot=sidebar-header], [data-slot=sidebar-content], [data-slot=sidebar-footer]'), LANDSCAPE)
      const box = await boxOf(sidebar)
      expect([box.x, box.bottom]).toEqual([0, LANDSCAPE.height])
      expect(box.width).toBe((id.endsWith('rail') ? 48 : 256) + LANDSCAPE.insets.left)
      // The page starts where the sidebar ends, not under it.
      expect((await boxOf(header(page))).x).toBe(box.right)
    })
  }

  test("without a bottom bar, the page's last row clears the home bar", async ({ page }) => {
    await open(page, 'app-appshell--standard-no-bar', PORTRAIT)
    const padding = await page.locator('[data-slot=app-shell-page]').evaluate((element) => parseFloat(getComputedStyle(element).paddingBottom))
    expect(padding).toBe(PORTRAIT.insets.bottom)
  })

  test('a bare shell clears the top and the sides', async ({ page }) => {
    for (const phone of [PORTRAIT, LANDSCAPE]) {
      await open(page, 'app-appshell--bare', phone)
      const main = await boxOf(page.getByRole('main'))
      expect([main.x, main.y, main.right]).toEqual([phone.insets.left, phone.insets.top, phone.width - phone.insets.right])
    }
  })

  test('a banner above the router takes the top inset, and the header under it none', async ({ page }) => {
    await open(page, 'app-banners--default', PORTRAIT)
    const banners = page.getByRole('status')
    await expect(banners).toHaveCount(2)
    expect((await boxOf(banners.first())).height).toBe(36 + PORTRAIT.insets.top)
    expect((await boxOf(banners.last())).height).toBe(36)
    await expectClear(banners.first().locator('svg'), PORTRAIT)

    await open(page, 'app-appshell--bottom-bar', PORTRAIT)
    await page.evaluate(() => {
      const banner = document.createElement('div')
      banner.setAttribute('data-top-banner', '')
      document.body.prepend(banner)
    })
    await expect.poll(async () => (await boxOf(header(page))).height).toBe(56)
  })
})

test.describe('sheets', () => {
  for (const phone of [PORTRAIT, SMALL_LANDSCAPE]) {
    test(`the emoji and icon fields' sheets (${phone.width}px)`, async ({ page }) => {
      for (const id of ['app-emojifield--open', 'app-iconfield--open']) {
        await open(page, id, phone)
        const sheet = page.getByRole('dialog')
        await expect(sheet).toBeVisible()
        await expectClear(sheet.getByRole('button', { name: 'Close', exact: true }), phone)
        const padding = await sheet.evaluate((element) => {
          const style = getComputedStyle(element)
          return [style.paddingBottom, style.paddingLeft]
        })
        expect(padding).toEqual([`${16 + phone.insets.bottom}px`, '16px'])
        const box = await boxOf(sheet)
        expect([box.x, box.right, box.bottom]).toEqual([phone.insets.left, phone.width - phone.insets.right, phone.height])
      }
    })
  }

  test('a sheet with no padding of its own clears the insets by itself', async ({ page }) => {
    // From the right (ui/Sheet), and from the bottom (SecondaryFilters).
    for (const phone of [PORTRAIT, LANDSCAPE]) {
      await open(page, 'ui-sheet--default', phone)
      if (!(await page.getByRole('dialog').isVisible())) await page.getByRole('button').first().click()
      await expectClear(page.getByRole('dialog').locator('a, button, input, h2'), phone)
    }
    await open(page, 'app-filter-chips--secondary-alone', PORTRAIT)
    await page.getByRole('button', { name: /Filters/ }).first().click()
    await expectClear(page.getByRole('dialog').getByRole('button', { name: 'Done' }), PORTRAIT)
  })
})

test.describe('dialogs over the whole screen', () => {
  for (const phone of [PORTRAIT, LANDSCAPE, SMALL_LANDSCAPE]) {
    test(`FormDialog's title, close and buttons (${phone.width}px)`, async ({ page }) => {
      await open(page, 'app-formdialog--long', phone)
      const dialog = page.getByRole('dialog', { name: 'New Book' })
      await expectClear(dialog.locator('[data-slot=dialog-title], [data-slot=dialog-close], [data-slot=form-dialog-bar] button'), phone)
      const body = page.locator('[data-slot=form-dialog-body]')
      const box = await boxOf(body)
      expect(box.x).toBeGreaterThanOrEqual(phone.insets.left)
      expect(box.right).toBeLessThanOrEqual(phone.width - phone.insets.right)
      if (phone.width < 768) {
        const barPadding = await page.locator('[data-slot=form-dialog-bar]').evaluate((element) => getComputedStyle(element).paddingBottom)
        expect(barPadding).toBe(`${12 + phone.insets.bottom}px`)
      }
    })

    test(`a record's dialog (${phone.width}px)`, async ({ page }) => {
      await open(page, 'app-recorddialog--open', phone)
      const dialog = page.getByRole('dialog')
      await expect(dialog.getByRole('heading', { level: 1 })).toBeVisible()
      await waitForTransitions(page)
      await expectClear(dialog, phone)
    })
  }

  test("a record's card is a sheet over the home bar, padded once", async ({ page }) => {
    await open(page, 'app-recorddialog--card', PORTRAIT)
    if (!(await page.getByRole('dialog').isVisible())) await page.getByRole('row').nth(1).getByRole('cell').first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await waitForTransitions(page)
    expect((await boxOf(dialog)).bottom).toBe(PORTRAIT.height)
    const padding = await dialog.locator('[data-slot=record-dialog-body]').evaluate((element) => getComputedStyle(element).paddingBottom)
    expect(padding).toBe(`${16 + PORTRAIT.insets.bottom}px`)
  })

  for (const phone of [PORTRAIT, LANDSCAPE]) {
    test(`SessionView and ImageViewer fill the screen, their controls inside (${phone.width}px)`, async ({ page }) => {
      for (const id of ['app-sessionview--timer', 'app-sessionview--dark-stage', 'app-sessionview--reader', 'app-imageviewer--default']) {
        await open(page, id, phone)
        const dialog = page.getByRole('dialog')
        await expect(dialog).toBeVisible()
        await waitForTransitions(page)
        const box = await boxOf(dialog)
        expect([box.x, box.y, box.width, box.height]).toEqual([0, 0, phone.width, phone.height])
        await expectClear(dialog.getByRole('button', { name: 'Close', exact: true }), phone)
        // Once: the dialog pads by exactly the insets. The reader's header
        // lies over the content, so it adds no inset below its own.
        const padding = await dialog.evaluate((element) => {
          const style = getComputedStyle(element)
          return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(parseFloat)
        })
        const { top, right, bottom, left } = phone.insets
        expect(padding).toEqual([top, right, bottom, left])
      }
    })
  }
})

test("EntityForm's stuck bar clears the home bar, once", async ({ page }) => {
  await open(page, 'app-entityform--sections', PORTRAIT)
  const formBar = page.locator('[data-slot=entity-form-bar]')
  await expectClear(formBar.getByRole('button'), PORTRAIT)
  expect((await boxOf(formBar)).bottom).toBe(PORTRAIT.height)
  expect(await formBar.evaluate((element) => getComputedStyle(element).paddingBottom)).toBe(`${12 + PORTRAIT.insets.bottom}px`)
})

test.describe('the rich-text editor on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true })

  test('its row, its panel and full screen clear the insets', async ({ page }) => {
    await open(page, 'app-richtexteditor--default', PORTRAIT)
    const field = page.locator('[data-slot=rich-text-editor]')
    await field.locator('.ProseMirror').click()
    const row = page.getByRole('toolbar', { name: 'Formatting' })
    await expectClear(row.getByRole('button', { name: 'Hide Keyboard' }), PORTRAIT)
    expect((await boxOf(row)).height).toBe(48 + PORTRAIT.insets.bottom)

    await row.getByRole('button', { name: 'All Formats' }).click()
    const panel = page.getByRole('group', { name: 'All Formats' })
    // Over the panel the row is its own 48px again.
    await expect.poll(async () => (await boxOf(row)).height).toBe(48)
    await panel.evaluate((element) => element.scrollTo(0, element.scrollHeight))
    await expectClear(panel.getByRole('button', { name: 'Full Screen' }), PORTRAIT)

    await panel.getByRole('button', { name: 'Full Screen' }).click()
    await expect(field).toHaveAttribute('data-full-screen')
    const padding = await field.evaluate((element) => {
      const style = getComputedStyle(element)
      return [style.paddingTop, style.paddingBottom]
    })
    expect(padding).toEqual([`${PORTRAIT.insets.top}px`, `${PORTRAIT.insets.bottom}px`])
  })

  test('the room under a long note follows the row as the keyboard hides and the row grows over the home bar', async ({ page }) => {
    // The visible area, with a keyboard the test puts up and down.
    await page.addInitScript(() => {
      let keyboard = 300
      const viewport = Object.defineProperties(new EventTarget(), {
        offsetTop: { value: 0 },
        offsetLeft: { value: 0 },
        pageTop: { get: () => window.scrollY },
        pageLeft: { value: 0 },
        scale: { value: 1 },
        width: { get: () => window.innerWidth },
        height: { get: () => window.innerHeight - keyboard },
      })
      Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => viewport })
      window.addEventListener('test-keyboard-down', () => {
        keyboard = 0
        viewport.dispatchEvent(new Event('resize'))
      })
    })
    await open(page, 'app-editinplacescope--filled-long-page', PORTRAIT)
    const text = page.getByRole('textbox', { name: 'Long Note' })
    await text.locator('p').last().tap()
    const row = page.getByRole('toolbar', { name: 'Formatting' })
    const room = page.locator('[data-slot=rich-text-keyboard-room]')
    await expect(row).toBeVisible()
    expect((await boxOf(row)).height).toBe(48)
    expect((await boxOf(room)).height).toBe(48)

    await page.evaluate(() => window.dispatchEvent(new Event('test-keyboard-down')))
    await expect.poll(async () => (await boxOf(row)).height).toBe(48 + PORTRAIT.insets.bottom)
    await expect.poll(async () => (await boxOf(room)).height).toBe(48 + PORTRAIT.insets.bottom)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect.poll(async () => (await boxOf(text.locator('p').last())).bottom - (await boxOf(row)).y).toBeLessThanOrEqual(0)
  })
})
