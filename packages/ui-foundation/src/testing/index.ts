// `@tristan2828/ui-foundation/testing` — Playwright helpers and suites for
// what every app built on the foundation must keep true. An app's spec file
// calls a suite with its own routes, instead of carrying a copy of the spec
// to edit (each of these was forked by the first real app for exactly that).
//
// Call a suite inside the spec file's own `test.describe(...)`. Playwright
// locates a test where test() is called, which for a suite is this package;
// a file argument (`playwright test e2e/a11y.spec.ts`) keeps a test only if
// it or an enclosing describe is located in that file. Without the app's
// own describe, selecting the spec by file runs nothing.
//
// Runs in Node, inside Playwright: @playwright/test and @axe-core/playwright
// are optional peer dependencies, needed only by apps that import this.
import AxeBuilder from '@axe-core/playwright'
import { expect, test as base, type Locator, type Page, type Request, type Response } from '@playwright/test'
import { navPathname, navTargets, type NavEntry } from '../components/app/app-shell-nav'
import { PALETTE_STORAGE_KEY, paletteColorScheme, type AppPaletteName } from '../lib/palettes'
import type { MswOverride } from '../mocks/override'
import { watchPageErrors, type PageErrorsOption } from './page-errors'
import { waitForTransitions } from './transitions'

export type { MswHandle, MswOverride } from '../mocks/override'
export { fakeGamepad, type FakeGamepad, type FakeGamepadOptions, type FakeStick } from './gamepad'
export { pressOnClock, tvFocus, type TvFocus } from './tv'
export { watchPageErrors, type PageErrorsOption, type PageErrorsWatch } from './page-errors'
export { expect }

// This module runs in Node (Playwright), but the package builds without
// Node's types; this is the one global it reads.
declare const process: { env: Record<string, string | undefined> }

// A page load returns at the load event, but the app isn't up yet: React
// renders only after MSW's worker.start(), which took up to 2.4 s past
// load in a busy run, and a test's first 5 s expect then failed on an
// empty page. Under the same load `vite preview` sometimes refuses a
// connection (about 1 page in 1500): one of the entry's chunks fails, the
// browser never retries a module script, and the page stays empty until
// the test's timeout. Both were seen as "never rendered" in every suite.
const REFUSED = /ERR_CONNECTION_(REFUSED|RESET)/

// The app's first render into the template's `<div id="root">`, which is
// the boot in a mock build (after MSW's start) and a real one alike. A
// page without one (another site, about:blank) has nothing to wait for.
const rendered = (page: Page) =>
  page.waitForFunction(() => {
    const root = document.getElementById('root')
    return !root || root.hasChildNodes()
  })

async function boot(page: Page, load: () => Promise<Response | null>, again: () => Promise<Response | null>) {
  for (let attempt = 1; ; attempt++) {
    let onFailed: (request: Request) => void = () => {}
    const refused = new Promise<string>((resolve) => {
      onFailed = (request) => {
        const url = new URL(request.url())
        const own = url.origin === new URL(page.url()).origin
        if (own && REFUSED.test(request.failure()?.errorText ?? '')) resolve(url.pathname)
      }
      page.on('requestfailed', onFailed)
    })
    try {
      const response = await (attempt === 1 ? load() : again())
      const file = await Promise.race([rendered(page).then(() => null), refused])
      if (file === null) return response
      if (attempt === 2) throw new Error(`The server refused ${file} twice: the app never booted`)
    } finally {
      page.off('requestfailed', onFailed)
    }
  }
}

// The settle wait before a navigation (why: `withBootWait`'s JSDoc). Quiet for
// SETTLE_QUIET_MS, at most SETTLE_CAP_MS; the cap only bounds the wait (a
// request that never ends, a stream) and never fails the test.
const SETTLE_QUIET_MS = 150
const SETTLE_CAP_MS = 3000
const SETTLE_POLL_MS = 25

type ApiTracker = { settle: () => Promise<void> }
const trackers = new WeakMap<Page, ApiTracker>()

const isOwnApi = (page: Page, request: Request) => {
  const url = new URL(request.url())
  if (!url.pathname.startsWith('/api/')) return false
  const pageUrl = page.url()
  return !/^https?:/.test(pageUrl) || url.origin === new URL(pageUrl).origin
}

// The page's own /api/ requests in flight, from `request` until
// `requestfinished` or `requestfailed`, and since when none has been.
function trackApi(page: Page): ApiTracker {
  const known = trackers.get(page)
  if (known) return known
  const inFlight = new Set<Request>()
  let quietSince = -Infinity
  page.on('request', (request) => {
    if (isOwnApi(page, request)) inFlight.add(request)
  })
  const done = (request: Request) => {
    if (inFlight.delete(request) && inFlight.size === 0) quietSince = Date.now()
  }
  page.on('requestfinished', done)
  page.on('requestfailed', done)
  const settle = async () => {
    const deadline = Date.now() + SETTLE_CAP_MS
    for (;;) {
      const now = Date.now()
      if (inFlight.size === 0 && now - quietSince >= SETTLE_QUIET_MS) return
      if (now >= deadline) return
      const wait = inFlight.size === 0 ? quietSince + SETTLE_QUIET_MS - now : SETTLE_POLL_MS
      await new Promise((resolve) => setTimeout(resolve, Math.max(1, Math.min(wait, deadline - now))))
    }
  }
  const tracker = { settle }
  trackers.set(page, tracker)
  return tracker
}

/**
 * Makes the page's `goto()` and `reload()` wait first until none of the
 * page's own `/api/` requests has been in flight for 150 ms (at most 3 s,
 * and reaching that never fails the test). Why: a save's answer comes from
 * the mocks, but its follow-up refresh is sent by the page as it unloads,
 * after MSW 2's client has told the worker the page is gone, so the worker
 * passes it to the network and the bypass check fails the test (about 1 run
 * in 20 in one app; MSW 3's client says so only once the page has gone).
 * Waiting lets the page that sent the refresh get its answer on the mocks.
 * They then return once the app has booted (its first render into `#root`),
 * not at the load event, and load the page once more when one of the app's
 * own files is refused before then; a second refusal fails naming the file.
 * The wait is bounded by the test's timeout like any navigation, and the
 * page's own expects keep their time from there. The `test` exported here
 * applies it to every test's `page`; this is for a page an app's own
 * fixture opens.
 */
export function withBootWait(page: Page): Page {
  const goto = page.goto.bind(page)
  const reload = page.reload.bind(page)
  const api = trackApi(page)
  page.goto = async (url, options) => {
    await api.settle()
    return boot(page, () => goto(url, options), () => reload(options))
  }
  page.reload = async (options) => {
    await api.settle()
    return boot(page, () => reload(options), () => reload(options))
  }
  return page
}

export type MswBypassOptions = {
  /**
   * Whether this run's app is MSW-backed. Defaults to
   * `process.env.VITE_API !== 'real'`; against a real API every response
   * comes from the network and nothing is checked.
   */
  mockMode?: boolean
}

export type MswBypassWatch = {
  /** What went past MSW and was never answered by it, one line per request. */
  bypassed: () => string[]
  /** Whether the test answers requests itself (`page.route`, `context.route`, or from a HAR). */
  routed: () => boolean
  /** Throws naming every bypassed request, unless the test routes requests itself or the app isn't on MSW. */
  check: () => void
}

/**
 * Watches the page's own `/api/` responses for any that didn't come from
 * the mock service worker (`response.fromServiceWorker()` false), which
 * means the request went to the network: to the preview server's proxy,
 * and from there to whatever listens on its port. A test that passed on
 * data from there didn't test the mocks.
 *
 * A bypass the app healed doesn't count: since the rejoin in
 * `startMockWorker`, a page whose worker forgot it makes the request again
 * once the worker knows it, so a later answer from the worker to the same
 * method and URL settles it. A test that routes requests itself is left
 * alone: its routed answers aren't the worker's either.
 *
 * The `test` exported here runs it on every test's `page`; this is for a
 * page an app's own fixture opens. Call `check()` after the test.
 */
export function watchMswBypass(page: Page, { mockMode = process.env.VITE_API !== 'real' }: MswBypassOptions = {}): MswBypassWatch {
  const pending: { key: string; line: string }[] = []
  let routed = false

  page.on('response', (response) => {
    const url = new URL(response.url())
    const pageUrl = page.url()
    if (!url.pathname.startsWith('/api/')) return
    if (/^https?:/.test(pageUrl) && url.origin !== new URL(pageUrl).origin) return
    const method = response.request().method()
    const key = `${method} ${url.href}`
    if (response.fromServiceWorker()) {
      // The same request answered by the worker after it went past: healed.
      const healed = pending.findIndex((entry) => entry.key === key)
      if (healed !== -1) pending.splice(healed, 1)
      return
    }
    pending.push({ key, line: `${method} ${url.pathname}${url.search} answered ${response.status()} without MSW` })
  })

  const flagRoutes = <T extends object>(target: T, names: readonly (keyof T)[]) => {
    for (const name of names) {
      const original = target[name]
      if (typeof original !== 'function') continue
      target[name] = ((...args: unknown[]) => {
        routed = true
        return (original as (...args: unknown[]) => unknown).apply(target, args)
      }) as T[keyof T]
    }
  }
  flagRoutes(page, ['route', 'routeFromHAR'])
  flagRoutes(page.context(), ['route', 'routeFromHAR'])

  const bypassed = () => pending.map((entry) => entry.line)
  return {
    bypassed,
    routed: () => routed,
    check: () => {
      if (!mockMode || routed || pending.length === 0) return
      throw new Error(
        `${pending.length} API request(s) went past the mock service worker, so this test didn't run on the mocks:\n` +
          bypassed().map((line) => `  ${line}`).join('\n') +
          '\nSee docs/consuming.md "End-to-end tests on the mocks". A test that answers requests itself (page.route) is exempt; ' +
          "one that expects this can opt out with test.use({ mswBypass: 'allow' }).",
      )
    },
  }
}

/**
 * Playwright's `test`, with a `page` whose `goto()` and `reload()` wait
 * for the app's boot (`withBootWait`), and which fails a test whose page
 * got an `/api/` answer from anywhere but the mock service worker
 * (`watchMswBypass`), or that threw an uncaught error or logged a
 * `console.error` (`watchPageErrors`). Import `test` and `expect` from here
 * instead of '@playwright/test'; the suites below use it too.
 *
 * `test.use({ mswBypass: 'allow' })` turns the MSW check off for a file or
 * a describe; a test that routes requests itself (`page.route`) and a run
 * against the real API (`VITE_API=real`) are never checked.
 * `test.use({ pageErrors: { allow: [/pattern/] } })` allows the errors a
 * test causes on purpose, by their text; `pageErrors: 'allow'` checks none.
 */
export const test = base.extend<{ mswBypass: 'fail' | 'allow'; pageErrors: PageErrorsOption }>({
  mswBypass: ['fail', { option: true }],
  pageErrors: ['fail', { option: true }],
  page: async ({ page, mswBypass, pageErrors }, provide) => {
    const watch = mswBypass === 'fail' ? watchMswBypass(page) : null
    const errors = watchPageErrors(page, pageErrors)
    await provide(withBootWait(page))
    watch?.check()
    errors.check()
  },
})

export type MswOverrideOptions = {
  /**
   * Holds every matching request until the test calls `release()` (or
   * `releaseMswOverride(page)`): the way to test a loading state. The
   * skeleton is there for as long as the test needs, however slow the run,
   * with no time to tune. `delayMs`, if set too, starts counting at the
   * release.
   */
  hold?: boolean
}

export type MswOverrideControl = {
  /** Lets the held requests answer, and every later one answer at once (this page and any it loads next). */
  release: () => Promise<void>
}

/**
 * Forces a response for the page's *first* load: set before navigation, so
 * it wins the race against the app's own first fetch. For states forced
 * after load, use `waitForMswReady` and then `window.__msw.worker.use(...)`.
 * The override applies to every page the test loads after, reloads included.
 *
 * `{ hold: true }` holds the requests until the test releases them, for a
 * loading state (`tasksList` here is the list's `MswOverride`):
 *
 *     const list = await forceMswOverride(page, tasksList, { hold: true })
 *     await page.goto('/tasks')
 *     await expect(page.locator('[data-state="loading"]')).toBeVisible()
 *     await list.release()
 *     await expect(page.getByText('Water the ferns')).toBeVisible()
 *
 * Release before the test navigates again: `goto()` and `reload()` first
 * wait for the page's `/api/` requests to settle, and a held one doesn't.
 *
 * A screen's loading, empty, error and not-found states are
 * `defineStateSuite`'s: use this for everything else (a flow, a
 * validation, a state the suite doesn't cover).
 */
export async function forceMswOverride(
  page: Page,
  override: MswOverride,
  { hold = false }: MswOverrideOptions = {},
): Promise<MswOverrideControl> {
  await page.addInitScript((spec) => {
    window.__E2E_MSW_OVERRIDE__ = spec
  }, hold ? { ...override, hold } : override)
  return { release: () => releaseMswOverride(page) }
}

/**
 * Releases a held override (`forceMswOverride(page, ..., { hold: true })`):
 * the requests held so far answer, and later ones answer at once, on this
 * page and every page the test loads after. Releasing twice, or an
 * override that wasn't held, does nothing.
 */
export async function releaseMswOverride(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__E2E_MSW_RELEASED__ = true
  })
  await page.evaluate(() => {
    window.__E2E_MSW_RELEASED__ = true
    window.__E2E_MSW_RELEASE__?.()
  })
}

/** `window.__msw` is set only once the app's mocking has started — page.goto's load event doesn't wait for it. */
export async function waitForMswReady(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__msw !== undefined)
}

/** Starts the page logged out: GET /auth/me answers 401 on first load. */
export async function forceLoggedOut(page: Page): Promise<void> {
  await forceMswOverride(page, {
    method: 'get',
    path: '*/api/auth/me',
    status: 401,
    body: { detail: 'Not authenticated' },
  })
}

/**
 * Ends the mock sign-in in a page that's open, as an expiry, a password
 * changed on another device or a sign-out in another tab does: from here
 * every request answers 401, until someone signs in again. The page learns
 * of it from its next request (type, or save something), and AppShell asks
 * for the password over it:
 *
 *     await endSignIn(page)
 *     await page.keyboard.type(' and the rest')
 *     const box = page.getByRole('dialog', { name: 'Your Sign-In Ended' })
 *     await expect(box.getByLabel('Password', { exact: true })).toBeFocused()
 *     await page.keyboard.type(MOCK_PASSWORD)
 *     await page.keyboard.press('Enter')
 *     await expect(box).toBeHidden()
 *
 * Wait for the focus before typing: the password box takes it only once no
 * key has been pressed for a moment. Against the real API, clear the
 * browser's cookies instead (`page.context().clearCookies()`).
 */
export async function endSignIn(page: Page): Promise<void> {
  await waitForMswReady(page)
  await page.evaluate(() => window.__msw.endSignIn())
}

/**
 * Leaves an open popup's own scaffolding out of an axe run: Base UI's
 * focus guards, invisible `aria-hidden` sentinels that hand focus back
 * when you tab past a non-modal list. Hidden yet focusable is their job;
 * they're never read out.
 */
export const POPUP_FOCUS_GUARDS = '[data-base-ui-focus-guard]'


/**
 * axe on the page as it is now, once its transitions have finished. The
 * options are for a state whose structure a rule doesn't fit, said where
 * they're used: a list open in a portal sits outside the page's landmarks
 * by design (`disableRules: ['region']`) and brings focus guards
 * (`exclude: [POPUP_FOCUS_GUARDS]`), while every other rule, contrast
 * included, still checks the list.
 *
 * It scans in axe's legacy mode: axe runs inside the page and opens no
 * other. The default mode finishes each scan in a fresh blank page, and
 * starting that page's renderer stalled scans past a test's 30 s when
 * several browsers started together (a run's first wave, or the fresh
 * workers after a failure). The cost: cross-origin frames aren't scanned;
 * same-origin frames still are.
 */
export async function expectNoAxeViolations(
  page: Page,
  options: { disableRules?: string[]; exclude?: string[] } = {},
): Promise<void> {
  await waitForTransitions(page)
  const builder = new AxeBuilder({ page }).setLegacyMode(true)
  if (options.disableRules?.length) builder.disableRules(options.disableRules)
  for (const selector of options.exclude ?? []) builder.exclude(selector)
  const results = await builder.analyze()
  expect(results.violations).toEqual([])
}

/**
 * `part` lies wholly inside `container`: every edge of its box within the
 * container's, to `tolerance` px (default 1, for sub-pixel layout). The check
 * that a timed screen fits: its time, the line under it and its controls
 * against the stage, on the fullest step the screen can show, at each screen
 * size. It reads the boxes once, so set the viewport and reach the state first.
 *
 *     await expectInside(page.getByRole('timer'), page.locator('[data-slot=session-stage]'))
 *
 * A failure names each edge that is out, with both numbers.
 */
export async function expectInside(part: Locator, container: Locator, { tolerance = 1 }: { tolerance?: number } = {}): Promise<void> {
  await expect(part).toBeVisible()
  await expect(container).toBeVisible()
  const inner = await part.boundingBox()
  const outer = await container.boundingBox()
  if (!inner || !outer) throw new Error(`expectInside: ${inner ? container : part} has no box on the page`)
  const px = (value: number) => `${Math.round(value * 10) / 10}px`
  const out = (
    [
      ['left', inner.x, outer.x, outer.x - inner.x],
      ['top', inner.y, outer.y, outer.y - inner.y],
      ['right', inner.x + inner.width, outer.x + outer.width, inner.x + inner.width - outer.x - outer.width],
      ['bottom', inner.y + inner.height, outer.y + outer.height, inner.y + inner.height - outer.y - outer.height],
    ] as const
  )
    .filter(([, , , past]) => past > tolerance)
    .map(([edge, of, limit, past]) => `  ${edge}: ${px(of)}, ${px(past)} past the container's ${px(limit)}`)
  if (out.length > 0) throw new Error(`${part} is not inside ${container}:\n${out.join('\n')}`)
}

// The app's own pages, read from the Primary nav: each link's path and
// query string, as it would be visited. Below the sidebar's
// mobile breakpoint the nav renders into an off-canvas Sheet *portaled to
// document.body*, outside the <nav aria-label="Primary"> landmark, so the
// links are read from the sheet there. Keyed off the `isMobile` fixture,
// deliberately not a link count: count() doesn't retry, so on a slow first
// paint it read 0 on desktop too, clicked the trigger (which collapses the
// desktop sidebar) and then waited for a sheet that never came.
async function navRoutes(page: Page, isMobile: boolean | undefined, sidebarRoute: string): Promise<string[]> {
  await page.goto(sidebarRoute)
  const nav = isMobile
    ? (await page.getByRole('button', { name: 'Toggle Sidebar' }).first().click(), page.getByRole('dialog'))
    : page.getByRole('navigation', { name: 'Primary' })

  await expect(nav.getByRole('link').first()).toBeVisible()
  // By element, not role: a link inside a folded sidebar section is hidden
  // (AppShell's collapsible sections) and role queries skip it.
  const hrefs = await nav
    .locator('a[href]')
    .evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href))
  // Only this app's pages: a sidebarExtra group may link to other sites.
  const origin = new URL(page.url()).origin
  const own = hrefs.map((href) => new URL(href)).filter((url) => url.origin === origin)
  return [...new Set(own.map((url) => `${url.pathname}${url.search}`))]
}

// The pages a list of routes names, by path: a `to` that opens a list on a
// saved view ('/widgets?status=active') is the /widgets page.
const pagePaths = (routes: readonly string[]) => [...new Set(routes.map(navPathname))].sort()

export type A11ySuiteOptions = {
  /**
   * Form screens, which aren't in the sidebar: each entity's create route,
   * plus an edit route when the form shows something only existing data has.
   */
  formRoutes: readonly string[]
  /**
   * Record views (`/<entity>/:id`, built on EntityView), which aren't in
   * the sidebar either: each entity's view of a full record, plus its
   * sparse one, so both filled values and "not set" labels are checked.
   */
  viewRoutes?: readonly string[]
  /**
   * Screens outside the app shell, e.g. '/login' (and '/register' if the
   * app has it). An app with several a11y spec files lists them in one.
   */
  loggedOutRoutes?: readonly string[]
  /**
   * The app's nav, the same `NavEntry[]` passed to `AppShell` (`src/nav.ts`).
   * Given, each page in it is a test of its own, so the suite's time per
   * test stays flat as the app grows, and one more test checks the
   * rendered sidebar links exactly those pages. Left out, the pages are
   * found in the sidebar at run time, in one test whose timeout grows with
   * their number.
   */
  nav?: readonly NavEntry[]
  /**
   * Whether to check that the rendered sidebar links exactly `nav`'s pages
   * (default true). An app with one a11y spec per module passes each
   * module's own entries as `nav` with `checkSidebar: false`, and keeps
   * the check in one file that passes the whole nav.
   */
  checkSidebar?: boolean
  /**
   * The page the sidebar is read from (default `/`), to check it against
   * `nav` or to find the pages without one. For an app whose `/` has no
   * sidebar: any page that has it.
   */
  sidebarRoute?: string
  /**
   * For an app with a palette (`<FoundationProviders palette>`), which
   * forces its theme: the palettes to check instead of light and dark, each
   * saved as the device's choice before the page loads and checked in the
   * theme it forces (dark, or light for `'palm-lcd'`). Pass the app's
   * default on every spec and, with the picker, all of `PALETTES` on one
   * (the shell's).
   */
  palettes?: readonly AppPaletteName[]
  /**
   * With `palettes`: also check every screen in the plain light and dark
   * themes, the look of an app without a palette. The palette is kept off
   * the page and the theme follows the OS setting, whatever the app's
   * `FoundationProviders` forces. The template passes it, so the
   * foundation's plain tokens are checked on whole screens; an app with a
   * palette has no need to.
   */
  plainThemes?: boolean
}

/**
 * One look a suite checks: light or dark, or (for an app with a palette)
 * one palette, in the theme it forces. `plain` is light or dark on an app
 * with a palette, the palette kept off the page.
 */
type A11yTheme = { label: string; colorScheme: 'light' | 'dark'; palette?: AppPaletteName; plain?: boolean }

function a11yThemes(palettes: readonly AppPaletteName[] | undefined, plainThemes = false): A11yTheme[] {
  const plain: A11yTheme[] = [
    { label: 'light', colorScheme: 'light' },
    { label: 'dark', colorScheme: 'dark' },
  ]
  if (!palettes?.length) return plain
  return [
    ...palettes.map((palette): A11yTheme => ({ label: palette, colorScheme: paletteColorScheme(palette), palette })),
    ...(plainThemes ? plain.map((theme) => ({ ...theme, label: `plain ${theme.label}`, plain: true })) : []),
  ]
}

/** Puts the page in a theme: the OS colour scheme, and the palette saved as this device's choice before any script runs. */
async function applyTheme(page: Page, theme: A11yTheme): Promise<void> {
  await page.emulateMedia({ colorScheme: theme.colorScheme })
  if (theme.palette) {
    await page.addInitScript(
      ([key, value]) => {
        try {
          window.localStorage.setItem(key, value)
        } catch {
          // Storage blocked: the app falls back to its default palette.
        }
      },
      [PALETTE_STORAGE_KEY, theme.palette] as const,
    )
  }
  if (theme.plain) {
    // The app's FoundationProviders forces its palette's theme and puts the
    // palette on <html>; each time it does, this puts the plain theme back
    // before the frame is painted.
    await page.addInitScript((scheme) => {
      const other = scheme === 'dark' ? 'light' : 'dark'
      const plain = () => {
        const root = document.documentElement
        if (!root) return
        if (root.hasAttribute('data-palette')) root.removeAttribute('data-palette')
        if (root.classList.contains(other)) root.classList.remove(other)
        if (!root.classList.contains(scheme)) root.classList.add(scheme)
        if (root.style.colorScheme !== scheme) root.style.colorScheme = scheme
      }
      new MutationObserver(plain).observe(document, {
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'data-palette', 'style'],
      })
      plain()
    }, theme.colorScheme)
  }
}

/** The theme is on the page: its class on <html>, and its palette. */
async function expectTheme(page: Page, theme: A11yTheme): Promise<void> {
  await expect(page.locator('html')).toHaveClass(theme.colorScheme)
  if (theme.palette) await expect(page.locator('html')).toHaveAttribute('data-palette', theme.palette)
  else await expect(page.locator('html')).not.toHaveAttribute('data-palette')
}

// A page's share of the one discovering test's time: load, data, axe.
const NAV_PAGE_BUDGET_MS = 10_000

/**
 * Every data view on the page has loaded: at least one shows its data (or,
 * with `{ success: false }`, the page has its screen up), and none still
 * shows its skeleton. A page may hold several (two `DataTable`s, an
 * `EntityView` over a table of its sub-records), so this never waits on a
 * locator that matches each of them: Playwright's strict mode refuses
 * `expect(page.locator('[data-state="success"]')).toBeVisible()` as soon
 * as two match. Use it before reading or scanning a screen.
 *
 * It waits on the first *visible* data view. A responsive component can
 * render two elements that both carry `data-state` and show one of them by
 * viewport: a `ModuleStrip mobile="row"` puts each `ModuleCard` (hidden on a
 * phone) beside its chip (hidden from `md` up). The card comes first in the
 * document, so on a phone `.first()` alone is the hidden one and the wait
 * never ended.
 */
export async function expectDataViewsLoaded(page: Page, { success = true }: { success?: boolean } = {}): Promise<void> {
  if (success) await expect(page.locator('[data-state="success"]').filter({ visible: true }).first()).toBeVisible()
  // A data view renders its skeleton from its first paint, so once the
  // screen is up every one of them is either loading or settled.
  else await expect(page.getByRole('main').first()).toBeVisible()
  await expect(page.locator('[data-state="loading"]')).toHaveCount(0)
}

async function expectNavPageAccessible(page: Page, route: string, theme: A11yTheme) {
  await page.goto(route)
  await expectTheme(page, theme)
  // Wait for data, not the loading skeleton, so the real UI is checked. A
  // nav page may have no data view, or only an empty one, so none has to
  // show data.
  await expectDataViewsLoaded(page, { success: false })
  await expectNoAxeViolations(page)
}

/**
 * Accessibility of the real screens in light and dark mode, or in the app's
 * palettes: every page in
 * the Primary nav (one test each from `nav`, or discovered in the sidebar
 * when `nav` is left out), the given form routes, and the logged-out
 * screens. A modular app can split it into a spec per module: each passes
 * its module's `nav` entries and routes with `checkSidebar: false`, and
 * one file keeps the whole-sidebar check. axe's
 * color-contrast rule against the rendered dark DOM is also what keeps the
 * dark-mode tokens readable. The theme follows the OS setting, so
 * emulateMedia switches it. An app with a palette passes `palettes`, and
 * each is checked (in the theme it forces) in place of light and dark,
 * and with `plainThemes` the plain light and dark as well.
 */
export function defineA11ySuite({
  formRoutes,
  viewRoutes = [],
  loggedOutRoutes = [],
  nav,
  checkSidebar = true,
  sidebarRoute = '/',
  palettes,
  plainThemes = false,
}: A11ySuiteOptions): void {
  // Each `to` as given, query string and all, so a page that opens on a
  // saved view is checked on it.
  const listed = nav && navTargets(nav)
  if (listed && checkSidebar) {
    test('the sidebar links exactly the pages in nav', async ({ page, isMobile }) => {
      const rendered = await navRoutes(page, isMobile, sidebarRoute)
      expect(
        pagePaths(rendered),
        'The sidebar and the nav given to defineA11ySuite differ: pass the same NavEntry[] AppShell gets',
      ).toEqual(pagePaths(listed))
    })
  }

  for (const theme of a11yThemes(palettes, plainThemes)) {
    test.describe(`accessibility (${theme.label})`, () => {
      test.beforeEach(async ({ page }) => {
        await applyTheme(page, theme)
      })

      if (listed) {
        for (const route of listed) {
          test(`nav page ${route} has zero axe violations`, async ({ page }) => {
            await expectNavPageAccessible(page, route, theme)
          })
        }
      } else {
        test('every nav page has zero axe violations', async ({ page, isMobile }, testInfo) => {
          const routes = await navRoutes(page, isMobile, sidebarRoute)
          // One test for every page: its time grows with the app.
          test.setTimeout(testInfo.timeout + routes.length * NAV_PAGE_BUDGET_MS)
          for (const route of routes) {
            await test.step(route, () => expectNavPageAccessible(page, route, theme))
          }
        })
      }

      for (const route of [...formRoutes, ...loggedOutRoutes]) {
        test(`${route} has zero axe violations`, async ({ page }) => {
          await page.goto(route)
          if (theme.plain) await expectTheme(page, theme)
          await expect(page.locator('form')).toBeVisible()
          await expectNoAxeViolations(page)
        })
      }

      for (const route of viewRoutes) {
        test(`${route} has zero axe violations`, async ({ page }) => {
          await page.goto(route)
          if (theme.plain) await expectTheme(page, theme)
          // EntityView's loaded state, not its skeleton or an error, and
          // every other data view on the page loaded too.
          await expectDataViewsLoaded(page)
          await expectNoAxeViolations(page)
        })
      }
    })
  }
}

export type MockModeBannerSuiteOptions = {
  /** Screens to check, logged-out ones included (e.g. '/login'). */
  routes: readonly string[]
  /**
   * Whether this run's app is MSW-backed. Defaults to
   * `process.env.VITE_API !== 'real'`, the same switch the app is built with.
   * When false (a run against the real backend) the banner must be absent.
   */
  mockMode?: boolean
}

/**
 * Mock mode is announced on every route, logged-out ones included — /login
 * is where a mock session passing for a real one first cost someone time.
 * The default Playwright run is MSW-backed, so the banner must be there.
 *
 * Against the real backend (`VITE_API=real`) it asserts the opposite: no
 * banner on any route. That half catches a mock bundle shipped as if it
 * were production, which is what the banner exists for.
 */
export function defineMockModeBannerSuite({
  routes,
  mockMode = process.env.VITE_API !== 'real',
}: MockModeBannerSuiteOptions): void {
  if (mockMode) {
    test('mock mode is announced on every route, including logged-out ones', async ({ page }) => {
      const banner = page.getByRole('status').filter({ hasText: 'Mock data' })
      for (const route of routes) {
        await page.goto(route)
        await test.step(route, () => expect(banner).toBeVisible())
      }
    })
    return
  }

  test('no mock-mode banner on any route against the real backend', async ({ page }) => {
    const banner = page.getByRole('status').filter({ hasText: 'Mock data' })
    for (const route of routes) {
      await page.goto(route)
      await test.step(route, async () => {
        // The banner renders beside the router, so once a screen's <main>
        // is on the page the banner would be too. Without this wait a
        // blank page would pass the count check trivially.
        await expect(page.getByRole('main')).toBeVisible()
        await expect(banner).toHaveCount(0)
      })
    }
  })
}

export type DataEnvironmentBannerSuiteOptions = {
  /** Screens to check, logged-out ones included (e.g. '/login'). */
  routes: readonly string[]
  /** Whether this run's app is MSW-backed. Defaults to `process.env.VITE_API !== 'real'`, as for the mock-mode banner. */
  mockMode?: boolean
  /**
   * Against the real backend only: the DATA_LABEL it was started with.
   * Defaults to `process.env.DATA_LABEL`, null when that's unset or empty
   * (production data, so no banner).
   */
  dataLabel?: string | null
  /** For an app with a palette: the palettes to check the banner in, in place of light and dark (as for `defineA11ySuite`). */
  palettes?: readonly AppPaletteName[]
}

// The banner names the label as data: "dev" → "Dev data".
const dataName = (label: string) => `${label.charAt(0).toUpperCase()}${label.slice(1)} data`

/**
 * Opens a route and waits for the app's own GET /environment to answer,
 * so "no banner" is checked after the backend has spoken, not before.
 */
async function gotoWithDataLabel(page: Page, route: string): Promise<void> {
  const answered = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/environment')
  await page.goto(route)
  await answered
  // The banner renders beside the router: once a screen's <main> is on
  // the page, the banner would be too.
  await expect(page.getByRole('main')).toBeVisible()
}

/**
 * DataEnvironmentBanner: shown on every route, logged-out ones included,
 * whenever the backend says its data isn't production's, and nowhere when
 * it says it is.
 *
 * Mock mode: the mock handler answers null, so no banner (MockModeBanner
 * covers mock data). A label forced through MSW shows on every route, in
 * a tone apart from the mock banner, and passes axe in light and dark.
 *
 * Real backend (`VITE_API=real`): the banner names `dataLabel` on every
 * route, or is absent when it's null, which is how a production deploy
 * runs.
 */
export function defineDataEnvironmentBannerSuite({
  routes,
  mockMode = process.env.VITE_API !== 'real',
  dataLabel = process.env.DATA_LABEL?.trim() || null,
  palettes,
}: DataEnvironmentBannerSuiteOptions): void {
  const banner = (page: Page) => page.getByRole('status').filter({ hasText: "changes here don't reach production" })

  const expectAbsentEverywhere = async (page: Page) => {
    for (const route of routes) {
      await gotoWithDataLabel(page, route)
      await test.step(route, () => expect(banner(page)).toHaveCount(0))
    }
  }

  const expectNamedEverywhere = async (page: Page, label: string) => {
    for (const route of routes) {
      await gotoWithDataLabel(page, route)
      await test.step(route, () => expect(banner(page)).toContainText(`${dataName(label)}:`))
    }
  }

  if (!mockMode) {
    if (dataLabel === null) {
      test('no data-environment banner on production data', async ({ page }) => {
        await expectAbsentEverywhere(page)
      })
    } else {
      test(`"${dataName(dataLabel)}" is announced on every route, including logged-out ones`, async ({ page }) => {
        await expectNamedEverywhere(page, dataLabel)
      })
    }
    return
  }

  const forceLabel = (page: Page) =>
    forceMswOverride(page, { method: 'get', path: '*/api/environment', body: { dataLabel: 'dev' } })

  test('no data-environment banner in mock mode, where the mock banner says it', async ({ page }) => {
    await expectAbsentEverywhere(page)
  })

  test('a data label from the backend is announced on every route, including logged-out ones', async ({ page }) => {
    await forceLabel(page)
    await expectNamedEverywhere(page, 'dev')
    // Both banners at once, and never the same one.
    await expect(page.getByRole('status').filter({ hasText: 'Mock data' })).toBeVisible()
    const fill = (locator: ReturnType<typeof banner>) => locator.evaluate((element) => getComputedStyle(element).backgroundColor)
    expect(await fill(banner(page))).not.toBe(await fill(page.getByRole('status').filter({ hasText: 'Mock data' })))
  })

  for (const theme of a11yThemes(palettes)) {
    test(`the data-environment banner has zero axe violations (${theme.label})`, async ({ page }) => {
      await applyTheme(page, theme)
      await forceLabel(page)
      for (const route of routes) {
        await gotoWithDataLabel(page, route)
        await expectTheme(page, theme)
        await expect(banner(page)).toBeVisible()
        await expect(page.locator('[data-state="loading"]')).toHaveCount(0)
        await test.step(route, () => expectNoAxeViolations(page))
      }
    })
  }
}

/**
 * One data screen, as `defineStateSuite` and the `expect*State` functions
 * read it: where it is, the one request its first render waits on, and what
 * each state shows. Leave a state out and its test isn't written.
 */
export type StateScreen = {
  /** The test names' prefix: "widgets table", "widget view". */
  name: string
  /** The page to open: '/widgets', '/widgets/1'. */
  path: string
  /**
   * The one request the screen's first render waits on: '*\/api/widgets',
   * '*\/api/widgets/1'. `query` narrows it to the requests with these query
   * parameters, when the page reads the same path for something else too
   * (the app shell's own read of the same list): only the screen's request
   * gets each state's answer, the error's one 500 included.
   */
  api: { method?: 'get'; path: string; query?: Record<string, string> }
  /** Loading: this body is held, the skeleton is asserted, then released. */
  loaded: {
    body: unknown
    /** The level-1 heading once loaded. */
    heading: string | RegExp
    /**
     * Text the loaded body puts on the screen (a row's name). Worth giving
     * when the heading shows while loading too, as a list's does: it proves
     * the skeleton gave way to this body.
     */
    text?: string | RegExp
    /** The tab's title before and after, when the screen names it. */
    title?: { loading: string; loaded: string }
  }
  /** Empty: answered with this body, then this text and (optionally) this button. */
  empty?: { body: unknown; text: string | RegExp; action?: string }
  /** Error: a 500 once. The error (and the detail, when given) and Try Again show, and Try Again loads the screen. */
  error?: true | { detail: string }
  /**
   * Not found: a 404 answering `{ detail }` (`detail` defaults to `text`
   * when that's a string). "Not found" and `text` show, with no Try Again,
   * and the `back` button goes to `backTo`.
   */
  notFound?: { text: string | RegExp; detail?: string; back: string; backTo: string }
}

function stateOverride(screen: StateScreen, response: Pick<MswOverride, 'status' | 'body' | 'once'>): MswOverride {
  const { method = 'get', path, query } = screen.api
  return { method, path, ...(query ? { query } : {}), ...response }
}

const loadingState = (page: Page) => page.locator('[data-state="loading"]')
const errorState = (page: Page) => page.getByText('Something went wrong')

async function expectLoaded(page: Page, screen: StateScreen): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: screen.loaded.heading })).toBeVisible()
  if (screen.loaded.text !== undefined) await expect(page.getByText(screen.loaded.text).first()).toBeVisible()
  await expect(loadingState(page)).toHaveCount(0)
}

/**
 * Loading: the screen's request is held with `loaded.body`, and the
 * skeleton (`[data-state="loading"]`) shows, with `title.loading` when
 * given. Once released, the level-1 heading `loaded.heading` (and
 * `loaded.text`, and `title.loaded`) shows and the skeleton is gone.
 */
export async function expectLoadingState(page: Page, screen: StateScreen): Promise<void> {
  const held = await forceMswOverride(page, stateOverride(screen, { body: screen.loaded.body }), { hold: true })
  await page.goto(screen.path)
  await expect(loadingState(page).first()).toBeVisible()
  if (screen.loaded.title) await expect(page).toHaveTitle(screen.loaded.title.loading)
  await held.release()
  await expectLoaded(page, screen)
  if (screen.loaded.title) await expect(page).toHaveTitle(screen.loaded.title.loaded)
}

/** Empty: the request answers `empty.body`; `empty.text` shows, and `empty.action`'s button when given. */
export async function expectEmptyState(page: Page, screen: StateScreen): Promise<void> {
  if (!screen.empty) throw new Error(`expectEmptyState: the "${screen.name}" screen has no empty state`)
  await forceMswOverride(page, stateOverride(screen, { body: screen.empty.body }))
  await page.goto(screen.path)
  await expect(page.getByText(screen.empty.text).first()).toBeVisible()
  // Base UI's Button keeps role="button" when it renders a link.
  if (screen.empty.action) await expect(page.getByRole('button', { name: screen.empty.action })).toBeVisible()
  await expect(loadingState(page)).toHaveCount(0)
}

/**
 * Error: the request answers a 500 once, then the normal mocks answer.
 * "Something went wrong", the detail when given, and Try Again show. Try
 * Again loads the screen: its heading (and `loaded.text`) show, and the
 * error and the skeleton are gone.
 */
export async function expectErrorState(page: Page, screen: StateScreen): Promise<void> {
  if (!screen.error) throw new Error(`expectErrorState: the "${screen.name}" screen has no error state`)
  const detail = screen.error === true ? 'Internal error' : screen.error.detail
  await forceMswOverride(page, stateOverride(screen, { status: 500, body: { detail }, once: true }))
  await page.goto(screen.path)
  await expect(errorState(page)).toBeVisible()
  if (screen.error !== true) await expect(page.getByText(detail)).toBeVisible()
  await page.getByRole('button', { name: 'Try Again' }).click()
  await expectLoaded(page, screen)
  await expect(errorState(page)).toHaveCount(0)
}

/**
 * Not found: the request answers a 404. "Not found" and `notFound.text`
 * show, with no Try Again (`title.loading` stays the tab's title, when
 * given). The `back` button goes to `backTo`, and that page's level-1
 * heading shows.
 */
export async function expectNotFoundState(page: Page, screen: StateScreen): Promise<void> {
  const notFound = screen.notFound
  if (!notFound) throw new Error(`expectNotFoundState: the "${screen.name}" screen has no not-found state`)
  const detail = notFound.detail ?? (typeof notFound.text === 'string' ? notFound.text : 'Not found')
  await forceMswOverride(page, stateOverride(screen, { status: 404, body: { detail } }))
  await page.goto(screen.path)
  await expect(page.getByText('Not found', { exact: true })).toBeVisible()
  await expect(page.getByText(notFound.text).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try Again' })).toHaveCount(0)
  if (screen.loaded.title) await expect(page).toHaveTitle(screen.loaded.title.loading)
  await page.getByRole('button', { name: notFound.back }).click()
  await expect(page).toHaveURL(notFound.backTo)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

export type StateSuiteOptions = {
  /** Each screen gets a test per state it declares: `<name>: loading`, `<name>: empty`, and so on. */
  screens: readonly StateScreen[]
}

/**
 * The required states of each data screen, one test per state, named
 * `<screen name>: <state>`: loading (always), and empty, error and not
 * found for the screens that declare them. Each forces the screen's one
 * request with `forceMswOverride` before the page loads; see the
 * `expect*State` functions for what each asserts. Tests that click, type
 * or check a flow stay in the spec, with the override helpers.
 *
 * Call it inside the spec file's own `test.describe(...)` (this module's
 * header says why). A screen that needs a step first (signing in, opening
 * a tab) calls the `expect*State` functions from its own tests instead.
 */
export function defineStateSuite({ screens }: StateSuiteOptions): void {
  for (const screen of screens) {
    test(`${screen.name}: loading`, async ({ page }) => {
      await expectLoadingState(page, screen)
    })
    if (screen.empty) {
      test(`${screen.name}: empty`, async ({ page }) => {
        await expectEmptyState(page, screen)
      })
    }
    if (screen.error) {
      test(`${screen.name}: error, and Try Again recovers`, async ({ page }) => {
        await expectErrorState(page, screen)
      })
    }
    if (screen.notFound) {
      test(`${screen.name}: not found`, async ({ page }) => {
        await expectNotFoundState(page, screen)
      })
    }
  }
}

export type NotFoundSuiteOptions = {
  /** An address no route matches. Defaults to '/no-such-page'. */
  address?: string
  /** The way home the app gave `NotFoundRoute`: its label and where it leads. Defaults to Home at '/'. */
  home?: { label: string; path: string }
}

/**
 * An address no route matches shows the app's not-found page inside the
 * shell (its `<main>`), never React Router's stock error page, and its
 * way home leads there. The app's router ends the shell route's children
 * with `{ path: '*', element: <NotFoundRoute /> }`.
 *
 * Call it inside the spec file's own `test.describe(...)` (this module's
 * header says why).
 */
export function defineNotFoundSuite({
  address = '/no-such-page',
  home = { label: 'Home', path: '/' },
}: NotFoundSuiteOptions = {}): void {
  test('an unknown address shows Page not found inside the shell, with a way home', async ({ page }) => {
    await page.goto(address)
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { name: 'Page not found' })).toBeAttached()
    await expect(main.getByText('Not found', { exact: true })).toBeVisible()
    await expect(page.getByText('Unexpected Application Error')).toHaveCount(0)
    await main.getByRole('button', { name: `Back to ${home.label}` }).click()
    await expect(page).toHaveURL((url) => url.pathname === home.path)
    await expect(main.getByRole('heading', { name: 'Page not found' })).toHaveCount(0)
  })
}
