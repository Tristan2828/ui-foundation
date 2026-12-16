import type { Locator, Page } from '@playwright/test'
import { expect, test } from './test'

// EqualItems' stepper and MarkedScale at a phone's width (390px): nothing
// hidden at an edge. A stepper too long for its steps' names shows every
// step as its mark, none cut off and nothing scrolling, with the shown
// step's place under the row; on a laptop it keeps its names. A scale
// keeps every mark's value and name, moving a label that would collide
// down a line, with no two labels overlapping. Axe for both stories is
// e2e/fixtures-visual.spec.ts's, in both themes and each palette.
const story = (id: string) => `http://localhost:6180/story.html?id=${id}`

const PHONE = { width: 390, height: 844 }
const LAPTOP = { width: 1280, height: 900 }

const noPageScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)

type Box = { left: number; right: number; top: number; bottom: number }

const boxes = (locator: Locator) =>
  locator.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect()
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
    }),
  )

const overlap = (a: Box, b: Box) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5

test.describe('the stepper on a phone', () => {
  for (const [id, name, count, shown] of [
    ['app-equalitems--nine-steps', 'Garden plan', 9, 5],
    ['app-equalitems--seven-items', 'Seven items, stepper', 7, 4],
  ] as const) {
    test(`${name}: every step in view, none cut off, nothing scrolls`, async ({ page }) => {
      await page.setViewportSize(PHONE)
      await page.goto(story(id))
      const steps = page.getByRole('tablist', { name, exact: true })
      await expect(steps.getByRole('tab')).toHaveCount(count)
      expect(await noPageScroll(page)).toBe(true)
      // The row doesn't scroll in its own box either: every step is in it.
      expect(await steps.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
      const row = (await boxes(steps))[0]!
      const tabs = await boxes(steps.getByRole('tab'))
      for (const [i, tab] of tabs.entries()) {
        expect(tab.left, `step ${i + 1}`).toBeGreaterThanOrEqual(row.left - 1)
        expect(tab.right, `step ${i + 1}`).toBeLessThanOrEqual(row.right + 1)
        expect(tab.bottom - tab.top, `step ${i + 1}`).toBeGreaterThanOrEqual(44)
        if (i > 0) expect(overlap(tabs[i - 1]!, tab)).toBe(false)
      }
      // Each mark shows; each step's name is still read.
      for (const mark of await steps.locator('[data-slot="equal-item-step-mark"]').all()) await expect(mark).toBeVisible()
      await expect(steps.getByRole('tab', { name: new RegExp(`^Step ${shown}: `) })).toHaveAttribute('aria-selected', 'true')
      const place = page.locator('[data-slot="equal-items-stepper-place"]').first()
      await expect(place).toHaveText(`Step ${shown} of ${count}`)
      // Picking another step moves the place and the panel with it.
      await steps.getByRole('tab', { name: new RegExp(`^Step ${count}: `) }).click()
      await expect(place).toHaveText(`Step ${count} of ${count}`)
    })
  }

  test('on a laptop the same steps keep their names side by side', async ({ page }) => {
    await page.setViewportSize(LAPTOP)
    await page.goto(story('app-equalitems--nine-steps'))
    const stepper = page.locator('[data-slot="equal-items-stepper"]')
    await expect(stepper).not.toHaveAttribute('data-compact')
    await expect(page.locator('[data-slot="equal-items-stepper-place"]')).toHaveCount(0)
    const steps = page.getByRole('tablist', { name: 'Garden plan' })
    await expect(steps.getByText('Digging in compost')).toBeVisible()
    const tops = await steps.getByRole('tab').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)))
    expect(new Set(tops).size).toBe(1)
  })
})

test.describe('the scale on a phone', () => {
  for (const [width, size] of [['phone', PHONE], ['laptop', LAPTOP]] as const) {
    test(`every mark keeps its value and name, and no labels overlap (${width})`, async ({ page }) => {
      await page.setViewportSize(size)
      await page.goto(story('app-markedscale--long-names'))
      for (const [name, words] of [
        ['Water temperature', ['50°F Too cold to swim', '65°F Comfortable for most', '70°F Warm enough for a long swim', '78°F Heater switches off']],
        ['Crowded long names', ['10% Running low now', '18% Order some more', '50% Half way there', '70% Nearly full up', '90% Stop filling it']],
      ] as const) {
        const scale = page.locator('[data-slot="marked-scale"]').filter({ has: page.getByRole('meter', { name, exact: true }) })
        const labels = scale.locator('[data-slot="marked-scale-label"]')
        expect(await labels.evaluateAll((els) => els.map((el) => (el as HTMLElement).innerText.replace(/\s+/g, ' ').trim())), name).toEqual(words)
        await expect(scale.locator('[data-slot="marked-scale-tick"]')).toHaveCount(words.length)
        const outer = (await boxes(scale))[0]!
        const each = await boxes(labels)
        for (const [i, a] of each.entries()) {
          expect(a.left, `${name} ${i}`).toBeGreaterThanOrEqual(outer.left - 1)
          expect(a.right, `${name} ${i}`).toBeLessThanOrEqual(outer.right + 1)
          expect(a.bottom, `${name} ${i}`).toBeLessThanOrEqual(outer.bottom + 1)
          for (const b of each.slice(i + 1)) expect(overlap(a, b), `${name}: ${i} overlaps another`).toBe(false)
        }
      }
      expect(await noPageScroll(page)).toBe(true)
    })
  }

  test('the value on a mark leaves that mark labelled', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await page.goto(story('app-markedscale--long-names'))
    await expect(page.getByRole('meter', { name: 'Water temperature' })).toHaveAttribute(
      'aria-valuetext',
      '70°F, at 70°F Warm enough for a long swim',
    )
    const scale = page.locator('[data-slot="marked-scale"]').first()
    await expect(scale.locator('[data-slot="marked-scale-label"]').filter({ hasText: 'Warm enough for a long swim' })).toBeVisible()
  })
})
