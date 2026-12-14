import type { Page } from '@playwright/test'
import { expect, test } from './test'

// EntityView's facts rail arriving after the record is on screen (app/EntityView
// Facts rail, arriving after load): the view's room grows past the rail's line
// 150ms after load. The rail's arrival moves the open tab beside it without
// remounting it, so a field opened before it keeps its editor and its focus.
const STORY = 'http://localhost:6180/story.html?id=app-entityview--facts-rail-arrives'

const rail = (page: Page) => page.getByRole('complementary', { name: 'Office move facts' })
const notes = (page: Page) => page.getByRole('region', { name: 'Notes', exact: true })
const mounts = (page: Page) => page.evaluate(() => document.body.dataset.panelMounts ?? '0')

test("the rail's arrival remounts none of the open tab's sections", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(STORY)
  await expect(rail(page)).toBeVisible()
  // The tab's own sections are beside the rail, and mounted once.
  await expect(page.getByText('Mounted with the tab.')).toBeVisible()
  // eslint-disable-next-line no-restricted-properties -- checks no second mount follows the rail: nothing to wait on
  await page.waitForTimeout(200)
  expect(await mounts(page)).toBe('1')
})

for (const { width, withRail } of [
  { width: 1440, withRail: true },
  { width: 390, withRail: false },
]) {
  test(`notes opened at load stay open and focused (${width}px${withRail ? ', the rail arriving after the click' : ', no rail'})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(STORY)
    // Clicked the moment they show: before the rail arrives at 150ms.
    await notes(page).getByText('Book the lift for the second morning.').click()
    const editor = notes(page).getByRole('textbox', { name: 'Notes' })
    if (withRail) await expect(rail(page)).toBeVisible()
    else await expect(rail(page)).toHaveCount(0)
    // Past the rail's arrival and the editor's load.
    await expect(notes(page).locator('[data-slot=rich-text-editor][data-state=loading]')).toHaveCount(0)
    // eslint-disable-next-line no-restricted-properties -- checks nothing takes the focus after the rail and the load: nothing to wait on
    await page.waitForTimeout(300)
    await expect(editor).toBeFocused()
    await page.keyboard.type(' Typed at once.')
    await expect(editor).toContainText('Typed at once.')
  })
}
