// A guide page's parts that need no browser: the coverage helper an app's
// test runs against its nav (src/lib/guide-coverage.ts), the key and rules
// of the first-visit mark (src/hooks/use-guide-first-visit.ts), and the
// page's outline as rendered. Landing on a section, the contents list and
// the pointer's Dismiss in a browser are e2e/guide-page.spec.ts.
import { HomeIcon, ListIcon, SettingsIcon, ShuffleIcon } from 'lucide-react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { NavEntry } from '../src/components/app/app-shell-nav'
import { GuidePage, type GuideGroup } from '../src/components/app/guide-page'
import { GuidePointer } from '../src/components/app/guide-pointer'
import { guideSeenKey } from '../src/hooks/use-guide-first-visit'
import { createFlagStore } from '../src/hooks/use-remembered-flag'
import { guideCoverage, guideSectionPaths } from '../src/lib/guide-coverage'

const NAV: NavEntry[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  {
    label: 'Lists',
    items: [
      {
        to: '/lists',
        label: 'Lists',
        icon: ListIcon,
        children: [
          { to: '/lists/archived', label: 'Archived', icon: ListIcon },
          { label: 'Tools', items: [{ to: '/lists/import?from=csv', label: 'Import', icon: ListIcon }] },
        ],
      },
      { to: '/spin', label: 'Spin the Wheel', icon: ShuffleIcon },
    ],
  },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

const GROUPS: GuideGroup[] = [
  {
    label: 'Your Lists',
    sections: [
      { id: 'lists', title: 'Lists', icon: ListIcon, to: { href: '/lists', label: 'Open Lists' }, children: <p>Every list.</p> },
      { id: 'spin', title: 'Spin the Wheel', to: { href: '/spin?fast=1', label: 'Open Spin the Wheel' }, children: <p>Pick one.</p> },
    ],
  },
  {
    label: 'Good to Know',
    sections: [
      { id: 'sharing', title: 'Sharing', children: <p>Who sees what.</p> },
      { id: 'lists-again', title: 'More on Lists', to: { href: '/lists', label: 'Open Lists' }, children: <p>Again.</p> },
    ],
  },
]

const paths = (items: { to: string }[]) => items.map((item) => item.to)

describe('guideSectionPaths', () => {
  it("is each section's link, its path only, each once, in order; a section with no link adds none", () => {
    expect(guideSectionPaths(GROUPS)).toEqual(['/lists', '/spin'])
  })
})

describe('guideCoverage', () => {
  it('reports every nav entry no section covers, children and grouped pages included, in the nav order', () => {
    const { uncovered } = guideCoverage(NAV, guideSectionPaths(GROUPS))
    expect(paths(uncovered)).toEqual(['/', '/lists/archived', '/lists/import?from=csv', '/settings'])
  })

  it('leaves out the entries named on purpose, matched on the path alone', () => {
    const { uncovered, staleLeftOut } = guideCoverage(NAV, [...guideSectionPaths(GROUPS), '/', '/lists/import'], {
      leftOut: ['/settings', '/lists/archived?sort=name'],
    })
    expect(uncovered).toEqual([])
    expect(staleLeftOut).toEqual([])
  })

  it('a path covers its own entry, not the pages under it', () => {
    const { uncovered } = guideCoverage(NAV, ['/', '/lists', '/spin', '/settings'])
    expect(paths(uncovered)).toEqual(['/lists/archived', '/lists/import?from=csv'])
  })

  it('reports a left-out path the nav no longer has', () => {
    const { staleLeftOut } = guideCoverage(NAV, [], { leftOut: ['/settings', '/old-screen'] })
    expect(staleLeftOut).toEqual(['/old-screen'])
  })

  it('names an entry listed twice once', () => {
    const twice: NavEntry[] = [...NAV, { to: '/settings?tab=look', label: 'Look', icon: SettingsIcon }]
    expect(paths(guideCoverage(twice, ['/', '/lists', '/spin', '/lists/archived', '/lists/import']).uncovered)).toEqual(['/settings'])
  })
})

describe('the first-visit mark', () => {
  it("is kept under the app's own key", () => {
    expect(guideSeenKey('picker')).toBe('picker:guide.seen')
  })

  it('is a first visit until marked, and stays marked', () => {
    const items = new Map<string, string>()
    const storage = { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) }
    const store = createFlagStore(() => storage)
    const key = guideSeenKey('picker')
    expect(store.get(key)).toBe(false)
    store.set(key, true)
    expect(items.get('picker:guide.seen')).toBe('true')
    // Another page load reads it back.
    expect(createFlagStore(() => storage).get(key)).toBe(true)
  })

  it('the pointer shows until then', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GuidePointer app="picker" to="/guide" />
      </MemoryRouter>,
    )
    expect(html).toContain('New here? The guide shows what it does.')
    expect(html).toContain('href="/guide"')
    expect(html).toContain('>Dismiss<')
  })
})

describe('GuidePage outline', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={['/guide']}>
      <GuidePage
        title="How Picker Works"
        intro="Lists of things to choose from, and a wheel to choose."
        start={[{ title: 'Make a List', text: 'Name it and add a few things.', to: '/lists/new' }]}
        groups={GROUPS}
      />
    </MemoryRouter>,
  )
  const headings = [...html.matchAll(/<h(\d)[^>]*>(.*?)<\/h\1>/g)].map(([, level, inner]) => [
    Number(level),
    inner.replace(/<[^>]+>/g, ''),
  ])

  it('is the title as h1, then Start Here and each section as h2, no level skipped', () => {
    expect(headings).toEqual([
      [1, 'How Picker Works'],
      [2, 'Start Here'],
      [2, 'Lists'],
      [2, 'Spin the Wheel'],
      [2, 'Sharing'],
      [2, 'More on Lists'],
    ])
  })

  it('gives each section its address, and lists it in On This Page as a link to it', () => {
    for (const id of ['start-here', 'lists', 'spin', 'sharing', 'lists-again']) {
      expect(html).toContain(`id="${id}"`)
      expect(html).toContain(`href="/guide#${id}"`)
    }
    expect(html).toMatch(/<nav[^>]*aria-labelledby="([^"]+)"[\s\S]*<span id="\1">On This Page<\/span>/)
  })

  it('links each section to its screen after its words', () => {
    expect(html).toMatch(/Pick one\.[\s\S]*?href="\/spin\?fast=1"[^>]*>Open Spin the Wheel/)
  })
})
