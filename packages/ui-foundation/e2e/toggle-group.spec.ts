import type { Locator, Page } from '@playwright/test'
import { waitForTransitions } from '../src/testing/transitions'
import { expect, test } from './test'

// The outline toggle's pick, alone and in a group (design-language.md "A
// picked button"): its fill clears 3:1 against an unpicked button's in both
// themes and every palette, so it reads without its colour; and hover,
// focus, disabled and invalid each still look different from it.
const LOOKS = [
  'theme=light',
  'theme=dark',
  ...['graphite-periwinkle', 'graphite-amber', 'graphite-silver', 'graphite-green'].map((palette) => `theme=dark&palette=${palette}`),
  'theme=light&palette=palm-lcd',
]

const GROUP = 'ui-togglegroup--default'
// Each place that wears the toggle's own pick: a story, and the slot its buttons are in.
const PLACES = [
  { id: GROUP, buttons: '[aria-label="Level, sm"] button' },
  { id: GROUP, buttons: '[aria-label="Level, default"] button' },
  { id: GROUP, buttons: '[aria-label="Joined"] button' },
  { id: 'ui-toggle--default', buttons: '[data-slot=toggle]:text("Show archived")' },
]

async function open(page: Page, id: string, look: string) {
  await page.goto(`http://localhost:6180/story.html?id=${id}&${look}`)
  await expect(page.locator('#root button').first()).toBeVisible()
}

// A button as painted: its fill over the page's, its border and its words, as sRGB.
function painted(button: Locator) {
  return button.evaluate((element) => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const paint = (...colours: string[]) => {
      ctx.clearRect(0, 0, 1, 1)
      for (const colour of colours) {
        ctx.fillStyle = colour
        ctx.fillRect(0, 0, 1, 1)
      }
      return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3))
    }
    const own = getComputedStyle(element)
    const page = getComputedStyle(document.body).backgroundColor
    return {
      fill: paint(page, own.backgroundColor),
      edge: paint(page, own.backgroundColor, own.borderTopColor),
      words: paint(page, own.backgroundColor, own.color),
      ring: own.boxShadow,
      opacity: own.opacity,
    }
  })
}

function contrast(a: number[], b: number[]) {
  const luminance = (rgb: number[]) => {
    const [r, g, b] = rgb.map((v) => {
      const c = v / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

for (const look of LOOKS) {
  test(`a pick's fill clears 3:1 against the button beside it (${look})`, async ({ page }) => {
    for (const { id, buttons } of PLACES) {
      await open(page, id, look)
      const on = await painted(page.locator(buttons).and(page.locator('[aria-pressed=true]')))
      const off = await painted(page.locator(buttons).and(page.locator('[aria-pressed=false]')).first())
      expect(contrast(on.fill, off.fill), `${id} ${buttons}`).toBeGreaterThanOrEqual(3)
      expect(contrast(on.words, on.fill), `${id} ${buttons}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(off.words, off.fill), `${id} ${buttons}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  test(`hover, focus, disabled and invalid each differ from rest, picked and not (${look})`, async ({ page }) => {
    await open(page, GROUP, look)
    const group = page.getByRole('group', { name: 'Level, default' })
    const on = group.getByRole('button', { name: 'Medium' })
    const off = group.getByRole('button', { name: 'Low' })
    const rest = { on: await painted(on), off: await painted(off) }

    await off.hover()
    await waitForTransitions(page)
    const hoveredOff = await painted(off)
    expect(hoveredOff.fill).not.toEqual(rest.off.fill)
    // A hovered button never passes for the picked one.
    expect(contrast(rest.on.fill, hoveredOff.fill)).toBeGreaterThanOrEqual(3)
    await on.hover()
    await waitForTransitions(page)
    const hoveredOn = await painted(on)
    expect(hoveredOn.fill).not.toEqual(rest.on.fill)
    expect(contrast(hoveredOn.words, hoveredOn.fill)).toBeGreaterThanOrEqual(4.5)
    await page.mouse.move(0, 0)

    // From the keyboard, so :focus-visible: the ring, with the pick's fill kept.
    await on.focus()
    await page.keyboard.press('ArrowLeft')
    await expect(off).toBeFocused()
    await waitForTransitions(page)
    expect((await painted(off)).ring).not.toBe(rest.off.ring)
    await page.keyboard.press('ArrowRight')
    await expect(on).toBeFocused()
    await waitForTransitions(page)
    const focused = await painted(on)
    expect(focused.ring).not.toBe(rest.on.ring)
    expect(focused.fill).toEqual(rest.on.fill)

    const disabled = page.getByRole('group', { name: 'Disabled' })
    expect(Number((await painted(disabled.getByRole('button', { name: 'Medium' }))).opacity)).toBeLessThan(1)
    const invalid = page.getByRole('group', { name: 'Invalid' })
    expect((await painted(invalid.getByRole('button', { name: 'Medium' }))).edge).not.toEqual(rest.on.edge)
  })
}

test('a click moves the fill', async ({ page }) => {
  await open(page, GROUP, 'theme=dark&palette=graphite-silver')
  const group = page.getByRole('group', { name: 'Level, sm' })
  const [low, medium] = [group.getByRole('button', { name: 'Low' }), group.getByRole('button', { name: 'Medium' })]
  const picked = (await painted(medium)).fill
  const unpicked = (await painted(low)).fill
  await low.click()
  await page.mouse.move(0, 0)
  await expect(low).toHaveAttribute('aria-pressed', 'true')
  await waitForTransitions(page)
  expect((await painted(low)).fill).toEqual(picked)
  expect((await painted(medium)).fill).toEqual(unpicked)
})

// The parts built on the outline toggle with a pick of their own keep it:
// ChoiceButtons' tint and MultiPick's muted chip, never the solid fill.
for (const { id, slot } of [
  { id: 'app-formcontrols--choice-pairs', slot: 'choice-buttons' },
  { id: 'app-multipick--chips-alone', slot: 'multi-pick' },
]) {
  test(`${slot} keeps its own quieter pick, hovered too`, async ({ page }) => {
    await open(page, id, 'theme=dark&palette=graphite-periwinkle')
    const on = page.locator(`[data-slot=${slot}] [aria-pressed=true]`).first()
    const off = page.locator(`[data-slot=${slot}] [aria-pressed=false]`).first()
    const base = (await painted(off)).fill
    expect(contrast((await painted(on)).fill, base)).toBeLessThan(2)
    await on.hover()
    await waitForTransitions(page)
    const hovered = await painted(on)
    expect(contrast(hovered.fill, base)).toBeLessThan(2)
    expect(contrast(hovered.words, hovered.fill)).toBeGreaterThanOrEqual(4.5)
  })
}
