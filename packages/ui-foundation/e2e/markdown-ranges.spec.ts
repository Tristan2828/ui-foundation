import { expect, test } from './test'

// A range never wraps at its dash, at a phone's width, in a box as narrow
// as a dose cell: each range sits on one line, while the text around it
// still wraps at its spaces. Which dashes count is tests/markdown-ranges.test.tsx's.
const RANGES = 'http://localhost:6180/story.html?id=app-markdown--ranges'

test.use({ viewport: { width: 390, height: 800 } })

for (const box of ['ranges-inline', 'ranges-block']) {
  test(`${box}: every range is on one line, and the text wraps`, async ({ page }) => {
    await page.goto(RANGES)
    const root = page.getByTestId(box)
    await expect(root.locator('[data-range]').first()).toBeVisible()
    const lines = await root.locator('[data-range]').evaluateAll((spans) =>
      spans.map((span) => {
        const range = document.createRange()
        range.selectNodeContents(span)
        return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size
      }),
    )
    expect(lines.length).toBeGreaterThanOrEqual(3)
    for (const count of lines) expect(count).toBe(1)
    // The text itself wrapped: the box is narrower than its words.
    const height = await root.evaluate((element) => element.getBoundingClientRect().height)
    expect(height).toBeGreaterThan(60)
  })
}
