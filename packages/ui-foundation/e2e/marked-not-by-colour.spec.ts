import type { Locator, Page } from '@playwright/test'
import { expect, test } from './test'

// What's set apart by colour has a second cue (design-language.md
// "Palettes", "A link is underlined at rest"). Under Graphite and Silver
// the link colour is a near-white beside near-white text, so a link with a
// hover-only underline, or a today heading in the link colour, reads as
// plain text. Every link outside written text is underlined at rest, its
// line 40% of its colour, full on hover; MonthCalendar's heading for today
// carries a Today pill. Checked under Silver and in the light theme.
const LOOKS = [
  { name: 'Graphite and Silver', query: 'theme=dark&palette=graphite-silver' },
  { name: 'light', query: 'theme=light' },
]

const story = (id: string, query: string) => `http://localhost:6180/story.html?id=${id}&${query}`

// The links of each place the package draws one outside written text.
const LINKS: { place: string; id: string; links: (page: Page) => Locator }[] = [
  { place: "Button's link variant", id: 'ui-button--variants', links: (page) => page.getByRole('button', { name: 'Link', exact: true }) },
  { place: "Badge's link variant", id: 'ui-badge--as-link', links: (page) => page.getByRole('link', { name: 'Food and household' }) },
  { place: "a FactList's items", id: 'app-factlist--links-box', links: (page) => page.locator('[data-slot=fact-list] a') },
  { place: "an overview's links", id: 'app-overviewpage--links', links: (page) => page.locator('[data-slot=overview-link]') },
  { place: "a related list's View All", id: 'app-datatable-tools--related', links: (page) => page.locator('[data-slot=data-table-view-all]') },
]

// The underline's colour against the words': a faint line at rest, the
// words' own colour on hover.
const lineOf = (link: Locator) =>
  link.evaluate((element) => {
    const style = getComputedStyle(element)
    return { line: style.textDecorationLine, colour: style.textDecorationColor, words: style.color }
  })

for (const look of LOOKS) {
  for (const { place, id, links } of LINKS) {
    test(`${place} are underlined at rest, fully on hover (${look.name})`, async ({ page }) => {
      await page.goto(story(id, look.query))
      const all = links(page)
      await expect(all.first()).toBeVisible()
      for (const link of await all.all()) {
        const rest = await lineOf(link)
        expect(rest.line).toContain('underline')
        expect(rest.colour).not.toBe(rest.words)
        await link.hover()
        await expect.poll(async () => (await lineOf(link)).colour).toBe(rest.words)
        await page.mouse.move(0, 0)
      }
    })
  }

  test(`MonthCalendar's heading for today carries a Today pill (${look.name})`, async ({ page }) => {
    await page.goto(story('app-monthcalendar--default', look.query))
    const day = page.locator('[data-slot=month-calendar-day]')
    const heading = day.getByRole('heading', { level: 3 })
    const pill = heading.locator('[data-slot=month-calendar-today]')
    await expect(pill).toHaveText(', Today')
    await expect(pill).toBeVisible()
    expect(await pill.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')
    // Another day's heading has no pill.
    await page.locator('[data-day="2026-11-24"]').click()
    await expect(heading.locator('[data-slot=month-calendar-today]')).toHaveCount(0)
  })
}
