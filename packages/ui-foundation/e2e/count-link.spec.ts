import { expect, test } from './test'

// <CountLink> on a touch screen: the digit alone is a few pixels wide, so
// an invisible box at least 24px square (WCAG's minimum target size) is
// centred on it. It stays inside the count's own cell at every density,
// so a tap never lands on the neighbouring count, and with a mouse
// there's no box at all. The links' names and addresses are
// fixtures-visual.spec.ts's "count link".
const STORY = 'http://localhost:6180/story.html?id=app-countlink--in-a-table&theme=light'
const DENSITIES = ['default', 'compact', 'comfortable', 'large', 'extra-large']

type Box = { left: number; top: number; right: number; bottom: number }

// The link's ::after box, from its computed size and the link's centre.
const targetOf = (link: import('@playwright/test').Locator) =>
  link.evaluate((node) => {
    const style = getComputedStyle(node, '::after')
    const rect = node.getBoundingClientRect()
    const width = style.position === 'absolute' ? parseFloat(style.width) : 0
    const height = style.position === 'absolute' ? parseFloat(style.height) : 0
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    return { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2, width, height }
  })
const rectOf = (locator: import('@playwright/test').Locator) =>
  locator.evaluate((node) => {
    const { left, top, right, bottom } = node.getBoundingClientRect()
    return { left, top, right, bottom } as Box
  })

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 375, height: 700 }, isMobile: true, hasTouch: true })

  for (const density of DENSITIES) {
    test(`each count is a 24px target inside its own cell (${density})`, async ({ page }) => {
      await page.goto(`${STORY}&density=${density}`)
      if (density !== 'default') await expect(page.locator('html')).toHaveAttribute('data-density', density)
      const links = page.locator('[data-slot=count-link]')
      await expect(links).toHaveCount(8)
      for (const link of await links.all()) {
        const target = await targetOf(link)
        expect(target.width).toBeGreaterThanOrEqual(24)
        expect(target.height).toBeGreaterThanOrEqual(24)
        const cell = await rectOf(link.locator('xpath=ancestor::td[1]'))
        expect(target.left).toBeGreaterThanOrEqual(cell.left - 0.5)
        expect(target.right).toBeLessThanOrEqual(cell.right + 0.5)
        expect(target.top).toBeGreaterThanOrEqual(cell.top - 0.5)
        expect(target.bottom).toBeLessThanOrEqual(cell.bottom + 0.5)
        // A tap near the target's corner, off the digit, lands on the link.
        const hit = await page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-slot=count-link]')?.getAttribute('aria-label') ?? null,
          { x: target.left + 1.5, y: target.top + 1.5 },
        )
        expect(hit).toBe(await link.getAttribute('aria-label'))
      }
    })
  }

  test('a tap off the digit opens the filtered list', async ({ page }) => {
    await page.goto(STORY)
    const one = page.getByRole('link', { name: '1 print in Kitchen', exact: true })
    const target = await targetOf(one)
    const digit = await rectOf(one)
    // Left of the digit, inside the target.
    expect(target.left + 2).toBeLessThan(digit.left)
    await page.touchscreen.tap(target.left + 2, (target.top + target.bottom) / 2)
    await expect(page.getByText('Opened /prints?area=1')).toBeVisible()
  })
})

test('with a mouse, no target box', async ({ page }) => {
  await page.goto(STORY)
  const link = page.locator('[data-slot=count-link]').first()
  expect((await targetOf(link)).width).toBe(0)
})
