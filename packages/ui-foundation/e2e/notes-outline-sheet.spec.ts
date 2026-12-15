import type { Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'

// NotesOutlineSheet on the FoldingSheet story of <Markdown>: the outline
// in a sheet, opened from a button shown while useOutlineHeadings lists
// something, with tall space above the text so a jump has to scroll the
// page. A modal sheet's scroll lock puts the page back where it was as it
// closes, so the jump has to land after it has gone.
const STORY = 'http://localhost:6180/story.html?id=app-markdown--folding-sheet'

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Headings' })
const outline = (page: Page) => sheet(page).getByRole('navigation', { name: 'Outline' })
const fold = (page: Page, name: string) => page.locator('[data-slot="fold-button"]').and(page.getByRole('button', { name, exact: true, includeHidden: true }))
const settled = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {}))))

async function inView(page: Page, name: string) {
  const box = await page.getByRole('heading', { name, exact: true }).boundingBox()
  const viewport = page.viewportSize()!
  return box !== null && box.y >= 0 && box.y < viewport.height
}

test('useOutlineHeadings lists what the outline lists', async ({ page }) => {
  await page.goto(STORY)
  await expect(page.getByTestId('listed')).toHaveText('Garden plan, Beds, Watering, Harvest, Shopping list')
})

test('the sheet holds the outline; Esc closes it without a jump', async ({ page }) => {
  await page.goto(STORY)
  await page.getByRole('button', { name: 'Headings', exact: true }).click()
  await expect(outline(page).getByRole('listitem')).toHaveText(['Garden plan', 'Beds', 'Watering', 'Harvest', 'Shopping list'])
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toBeHidden()
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await expect(page.getByRole('button', { name: 'Headings', exact: true })).toBeFocused()
})

for (const side of ['right', 'bottom'] as const) {
  test(`picking a heading closes the sheet, then jumps: the page stays there and the heading's button has focus (${side})`, async ({ page }) => {
    if (side === 'bottom') await page.setViewportSize({ width: 393, height: 852 })
    await page.goto(STORY)
    await page.getByRole('button', { name: side === 'right' ? 'Headings' : 'Headings Below', exact: true }).click()
    await outline(page).getByRole('button', { name: 'Fold All' }).click()
    await outline(page).getByRole('button', { name: 'Harvest' }).click()
    await expect(sheet(page)).toBeHidden()
    await expect(fold(page, 'Harvest')).toBeFocused()
    await expect(fold(page, 'Garden plan')).toHaveAttribute('aria-expanded', 'true')
    await expect.poll(() => inView(page, 'Harvest')).toBe(true)
    // Still there once the sheet has gone and everything has settled: nothing put the page back.
    await expect(page.locator('[data-slot="sheet-content"]')).toHaveCount(0)
    await settled(page)
    expect(await inView(page, 'Harvest')).toBe(true)
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0)
  })
}

for (const theme of ['light', 'dark'] as const) {
  test(`zero axe violations with the sheet open (${theme})`, async ({ page }) => {
    await page.goto(`${STORY}&theme=${theme}`)
    await page.getByRole('button', { name: 'Headings', exact: true }).click()
    await expect(sheet(page)).toBeVisible()
    await settled(page)
    // A story's page has no <h1> of its own (the app's screens do).
    const axe = await new AxeBuilder({ page }).disableRules(['page-has-heading-one']).exclude('[data-base-ui-focus-guard]').analyze()
    expect(axe.violations).toEqual([])
  })
}
