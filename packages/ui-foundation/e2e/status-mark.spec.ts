import type { Page } from '@playwright/test'
import { expect, test } from './test'

// StatusMark in a real browser: an icon-only mark shows its word in a
// tooltip on keyboard focus and hover, and a legend names the kinds; the
// ended, next and again kinds draw in their own tokens in every theme and
// palette, ended not in attention's. Axe and the 3:1 glyph check are fixtures-visual.spec.ts's
// (app-statusmark--icon-alone, --icon-only-with-legend); the tones'
// distance apart is tests/status-tones.test.ts.
const HARNESS = 'http://localhost:6180/story.html?id='
const THEMES = [
  'theme=light',
  'theme=dark',
  ...['graphite-periwinkle', 'graphite-amber', 'graphite-silver', 'graphite-green'].map((palette) => `theme=dark&palette=${palette}`),
  'theme=light&palette=palm-lcd',
]

const tokenColour = (page: Page, token: string) =>
  page.evaluate((token) => {
    const probe = document.createElement('div')
    probe.style.color = `var(${token})`
    document.body.append(probe)
    const colour = getComputedStyle(probe).color
    probe.remove()
    return colour
  }, token)

test('an icon-only mark shows its word on keyboard focus and on hover', async ({ page }) => {
  await page.goto(`${HARNESS}app-statusmark--icon-only-with-legend&theme=light`)
  const table = page.getByRole('table')
  const first = table.locator('[data-icon-only]').first()
  await expect(first).toHaveAttribute('data-kind', 'active')
  // The word is in the page for a screen reader, not drawn beside the icon.
  await expect(first.locator('.sr-only')).toHaveText('Active')
  await page.getByText('Repaint the fence').click()
  await page.keyboard.press('Tab')
  await expect(first).toBeFocused()
  await expect(page.locator('[data-slot=tooltip-content][data-open]')).toHaveText('Active')
  await page.keyboard.press('Escape')
  await table.locator('[data-icon-only][data-kind="attention"]').first().hover()
  await expect(page.locator('[data-slot=tooltip-content][data-open]')).toHaveText('Needs Attention')
})

test('the legend names each kind with its icon and word', async ({ page }) => {
  await page.goto(`${HARNESS}app-statusmark--icon-only-with-legend&theme=light`)
  const legend = page.getByRole('list', { name: 'Status key', exact: true })
  await expect(legend.getByRole('listitem')).toHaveText([
    'Active',
    'Up Next',
    'Planned',
    'Again',
    'Paused',
    'Done',
    'Ended',
    'Needs Attention',
  ])
  await expect(page.getByRole('list', { name: 'Status key on a card' }).getByRole('listitem')).toContainText(['Dropped', 'Overdue'])
})

for (const theme of THEMES) {
  test(`ended draws in its own colour, apart from attention's (${theme})`, async ({ page }) => {
    await page.goto(`${HARNESS}app-statusmark--icon-alone&${theme}`)
    const ended = page.locator('[data-slot=status-icon][data-kind="ended"]').first()
    const attention = page.locator('[data-slot=status-icon][data-kind="attention"]').first()
    const [endedColour, attentionColour] = await Promise.all([
      ended.evaluate((node) => getComputedStyle(node).color),
      attention.evaluate((node) => getComputedStyle(node).color),
    ])
    expect(endedColour).toBe(await tokenColour(page, '--status-ended-text'))
    expect(attentionColour).toBe(await tokenColour(page, '--destructive-text'))
    expect(endedColour).not.toBe(attentionColour)
  })

  test(`next and again draw in their own colours (${theme})`, async ({ page }) => {
    await page.goto(`${HARNESS}app-statusmark--icon-alone&${theme}`)
    for (const kind of ['next', 'again']) {
      const icon = page.locator(`[data-slot=status-icon][data-kind="${kind}"]`).first()
      const colour = await icon.evaluate((node) => getComputedStyle(node).color)
      expect(colour).toBe(await tokenColour(page, `--status-${kind}-text`))
      // A token that isn't set falls back to the text's own colour.
      expect(colour).not.toBe(await tokenColour(page, '--foreground'))
    }
  })
}
