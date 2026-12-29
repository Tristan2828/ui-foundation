import AxeBuilder from './axe'
import { expect, test } from './test'
import { defineA11ySuite, expectNoAxeViolations } from '../src/testing'

// defineA11ySuite's view check on a page with `<ModuleStrip mobile="row">`,
// at a phone's width. On a phone each ModuleCard is hidden
// beside its chip and both carry `data-state="success"`; the card comes
// first, so expectDataViewsLoaded waited for a hidden element and every
// view check on such a page timed out. The page is the Row page fixture,
// whose only visible data state is a chip. The same page is checked at a
// desktop width too, where the chips are the hidden ones.
test.use({ baseURL: 'http://localhost:6180' })

const ROW_PAGE = '/story.html?id=app-modulecard--row-page'

test.describe('a ModuleStrip mobile="row" page, on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  defineA11ySuite({ nav: [], checkSidebar: false, formRoutes: [], viewRoutes: [ROW_PAGE] })
})

test.describe('a ModuleStrip mobile="row" page, at a desktop width', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  defineA11ySuite({ nav: [], checkSidebar: false, formRoutes: [], viewRoutes: [ROW_PAGE] })
})

// The sidebar is read from `sidebarRoute`: the harness's own `/` has none.
const OWN_ADDRESS = '/story.html?id=app-appshell--own-address'

test.describe('an app whose / has no sidebar', () => {
  defineA11ySuite({ nav: [{ to: OWN_ADDRESS, label: 'This Page', icon: () => null }], sidebarRoute: OWN_ADDRESS, formRoutes: [] })
})

// A scan runs axe inside the page (legacy mode) and opens no other page.
// axe's default mode finishes each scan in a fresh blank page, and when
// several browsers started at once, starting that page stalled single-scan
// tests past their 30 s.
test('an axe scan opens no page', async ({ page }) => {
  await page.goto(ROW_PAGE)
  let opened = 0
  page.context().on('page', () => opened++)
  await expectNoAxeViolations(page)
  expect(opened).toBe(0)
})

// The same for the builder this package's own specs use (e2e/axe.ts).
test("the specs' own axe builder opens no page", async ({ page }) => {
  await page.goto(ROW_PAGE)
  let opened = 0
  page.context().on('page', () => opened++)
  await new AxeBuilder({ page }).analyze()
  expect(opened).toBe(0)
})
