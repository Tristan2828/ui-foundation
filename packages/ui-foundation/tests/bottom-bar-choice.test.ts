// The phone's bar picked on this device (lib/bottom-bar-choice.ts): what can
// go on it, what a saved list draws, and the store that keeps it. The
// setting and the bar drawing it are checked in a real browser:
// e2e/app-shell-bottom-bar.spec.ts.
import { HomeIcon, HouseIcon, ListIcon, SearchIcon, SunIcon, TagIcon } from 'lucide-react'
import { describe, expect, it, vi } from 'vitest'
import type { BottomBarItem, NavEntry } from '../src/components/app/app-shell-nav'
import {
  BOTTOM_BAR_STORAGE_KEY,
  bottomBarChoices,
  bottomBarKey,
  cleanBottomBarKeys,
  createBottomBarStore,
  pickedBottomBar,
} from '../src/lib/bottom-bar-choice'

const nav: NavEntry[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  { label: 'Every day', items: [{ to: '/tasks?status=open', label: 'Tasks', icon: ListIcon }] },
  {
    label: 'Money',
    items: [
      {
        to: '/finance',
        label: 'Finance',
        icon: TagIcon,
        children: [{ label: 'Spending', items: [{ to: '/finance/budget', label: 'Budget', icon: TagIcon }] }],
      },
    ],
  },
]
const bar: BottomBarItem[] = [
  { to: '/', label: 'Start', icon: HouseIcon },
  { group: 'Every day', icon: SunIcon, sheet: 'tiles' },
  { search: true, icon: SearchIcon },
]

describe('bottomBarChoices', () => {
  it('lists the sections, Search where the bar has it, then every page, each once', () => {
    expect(bottomBarChoices(nav, bar).map((choice) => [choice.key, choice.kind, choice.section])).toEqual([
      ['group:Every day', 'section', undefined],
      ['group:Money', 'section', undefined],
      ['search', 'search', undefined],
      ['/', 'page', undefined],
      ['/tasks', 'page', 'Every day'],
      ['/finance', 'page', 'Money'],
      ['/finance/budget', 'page', 'Money'],
    ])
  })

  it("keeps the app's own bar items, and gives a section off the bar its first entry's icon", () => {
    const choices = new Map(bottomBarChoices(nav, bar).map((choice) => [choice.key, choice.item]))
    expect(choices.get('/')).toBe(bar[0])
    expect(choices.get('group:Every day')).toBe(bar[1])
    expect(choices.get('group:Money')).toEqual({ group: 'Money', icon: TagIcon })
  })

  it('offers no Search when the bar has none', () => {
    expect(bottomBarChoices(nav, []).some((choice) => choice.kind === 'search')).toBe(false)
  })
})

describe('the bar a device picked', () => {
  it("is the app's bar with nothing picked, or nothing picked that still exists", () => {
    expect(pickedBottomBar(null, nav, bar)).toBe(bar)
    expect(pickedBottomBar(['/gone'], nav, bar)).toBe(bar)
  })

  it('draws the picked keys in their order, a gone one left out', () => {
    const drawn = pickedBottomBar(['/finance/budget', '/gone', 'search', 'group:Money'], nav, bar)!
    expect(drawn.map(bottomBarKey)).toEqual(['/finance/budget', 'search', 'group:Money'])
  })

  it('keeps each key once, at most five, and refuses what is not a list', () => {
    const choices = bottomBarChoices(nav, bar)
    expect(cleanBottomBarKeys(['/', '/', 'search', '/tasks', '/finance', '/finance/budget', 'group:Money'], choices)).toEqual([
      '/',
      'search',
      '/tasks',
      '/finance',
      '/finance/budget',
    ])
    expect(cleanBottomBarKeys('/', choices)).toEqual([])
  })
})

describe('the store', () => {
  const memoryStorage = () => {
    const map = new Map<string, string>()
    return {
      map,
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => void map.set(key, value),
      removeItem: (key: string) => void map.delete(key),
    }
  }

  it('keeps a list, reads it back as the same snapshot, and forgets it on null', () => {
    const storage = memoryStorage()
    const store = createBottomBarStore(() => storage)
    const listener = vi.fn()
    store.subscribe(listener)
    expect(store.get()).toBeNull()
    store.set(['/', 'search'])
    expect(storage.map.get(BOTTOM_BAR_STORAGE_KEY)).toBe('["/","search"]')
    expect(store.get()).toEqual(['/', 'search'])
    expect(store.get()).toBe(store.get())
    store.set(null)
    expect(storage.map.has(BOTTOM_BAR_STORAGE_KEY)).toBe(false)
    expect(store.get()).toBeNull()
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('reads what is not a list of keys as nothing picked', () => {
    const storage = memoryStorage()
    storage.map.set(BOTTOM_BAR_STORAGE_KEY, '{oops')
    expect(createBottomBarStore(() => storage).get()).toBeNull()
  })

  it('keeps the pick for this page where storage is blocked', () => {
    const store = createBottomBarStore(() => ({
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }))
    store.set(['/'])
    expect(store.get()).toEqual(['/'])
  })
})
