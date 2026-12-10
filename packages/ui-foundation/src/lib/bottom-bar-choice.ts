// The phone's bar as the person picked it on this device (AppShell's
// `bottomBarPicker`, BottomBarSetting): one to five buttons, none twice, in
// the order picked. Kept in localStorage as a list of keys: a page's path,
// `group:<section label>`, or `search`. Nothing saved, storage blocked, or
// nothing saved that still exists is the app's `bottomBar`, the bar a
// device starts from; a saved key that no longer exists is left out.
import { useSyncExternalStore } from 'react'
import {
  isNavSection,
  isNavItemGroup,
  navPathname,
  type BottomBarItem,
  type NavEntry,
  type NavItem,
} from '@/components/app/app-shell-nav'
import { browserStorage, type StorageLike } from '@/lib/device-choice'

/** Where a device's picked bar is kept. */
export const BOTTOM_BAR_STORAGE_KEY = 'ui-foundation:bottom-bar'

/** The most buttons the bar holds: a sixth wouldn't fit a phone's width. */
export const BOTTOM_BAR_MAX = 5

/** One button the person can put on the bar. */
export type BottomBarChoice = {
  key: string
  /** Its name in the setting: the page's or section's full name, or "Search". */
  label: string
  /** A page's section, under which the setting lists it. */
  section?: string
  kind: 'page' | 'section' | 'search'
  /** The button as drawn. */
  item: BottomBarItem
}

/** A bar item's key: a page's path, `group:<label>` for a section, `search`. */
export function bottomBarKey(item: BottomBarItem): string {
  if ('search' in item) return 'search'
  if ('group' in item) return `group:${item.group}`
  return navPathname(item.to)
}

/**
 * Everything the bar can hold, each once: every section, Search where the
 * app's bar has it, then every page in the nav, its pages under other
 * entries too, in the sidebar's order. An item of the app's `bottomBar`
 * keeps its own label, icon and sheet; a section that isn't on it takes
 * its first entry's icon.
 */
export function bottomBarChoices(nav: readonly NavEntry[], bottomBar: readonly BottomBarItem[] = []): BottomBarChoice[] {
  const given = new Map(bottomBar.map((item) => [bottomBarKey(item), item]))
  const choices: BottomBarChoice[] = []
  const seen = new Set<string>()
  const add = (choice: BottomBarChoice) => {
    if (seen.has(choice.key)) return
    seen.add(choice.key)
    choices.push(choice)
  }
  for (const entry of nav) {
    if (!isNavSection(entry) || entry.items.length === 0) continue
    const key = `group:${entry.label}`
    add({ key, label: entry.label, kind: 'section', item: given.get(key) ?? { group: entry.label, icon: entry.items[0].icon } })
  }
  const search = given.get('search')
  if (search) add({ key: 'search', label: 'Search', kind: 'search', item: search })
  const page = (item: NavItem, section: string | undefined) => {
    const key = navPathname(item.to)
    add({ key, label: item.label, section, kind: 'page', item: given.get(key) ?? { to: item.to, label: item.label, icon: item.icon } })
  }
  for (const entry of nav) {
    const section = isNavSection(entry) ? entry.label : undefined
    for (const item of isNavSection(entry) ? entry.items : [entry]) {
      page(item, section)
      for (const child of item.children ?? []) {
        for (const each of isNavItemGroup(child) ? child.items : [child]) page(each, section)
      }
    }
  }
  return choices
}

/** The saved keys that still name a choice, each once, at most five. */
export function cleanBottomBarKeys(saved: unknown, choices: readonly BottomBarChoice[]): string[] {
  if (!Array.isArray(saved)) return []
  const known = new Set(choices.map((choice) => choice.key))
  return [...new Set(saved.filter((key): key is string => typeof key === 'string' && known.has(key)))].slice(0, BOTTOM_BAR_MAX)
}

/**
 * The bar to draw: the device's picked keys as items, or the app's
 * `bottomBar` when nothing picked still exists.
 */
export function pickedBottomBar(
  saved: readonly string[] | null,
  nav: readonly NavEntry[],
  bottomBar: readonly BottomBarItem[] | undefined,
): readonly BottomBarItem[] | undefined {
  if (!saved) return bottomBar
  const choices = bottomBarChoices(nav, bottomBar)
  const byKey = new Map(choices.map((choice) => [choice.key, choice.item]))
  const keys = cleanBottomBarKeys(saved, choices)
  return keys.length ? keys.map((key) => byKey.get(key)!) : bottomBar
}

export type BottomBarStore = {
  /** The saved keys, or null when nothing is saved (or storage is blocked, or holds no list). */
  get: () => readonly string[] | null
  /** Keeps `keys`; null (the app's bar again) forgets the choice. */
  set: (keys: readonly string[] | null) => void
  subscribe: (listener: () => void) => () => void
}

/** The store under useBottomBarChoice (tests/bottom-bar-choice.test.ts). */
export function createBottomBarStore(
  getStorage: () => (StorageLike & Partial<Pick<Storage, 'removeItem'>>) | undefined,
): BottomBarStore {
  // What this page picked, for when storage refuses it; `undefined` is "read storage".
  let memory: readonly string[] | null | undefined
  // The last list read, kept while its text is the same, so a snapshot is stable.
  let cache: { raw: string | null; keys: readonly string[] | null } = { raw: null, keys: null }
  const listeners = new Set<() => void>()
  const notify = () => {
    for (const listener of listeners) listener()
  }
  const parse = (raw: string | null): readonly string[] | null => {
    try {
      const parsed: unknown = raw === null ? null : JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === 'string') : null
    } catch {
      return null
    }
  }
  const read = (): readonly string[] | null => {
    let raw: string | null
    try {
      raw = getStorage()?.getItem(BOTTOM_BAR_STORAGE_KEY) ?? null
    } catch {
      return null
    }
    if (raw !== cache.raw) cache = { raw, keys: parse(raw) }
    return cache.keys
  }
  return {
    get: () => (memory !== undefined ? memory : read()),
    set(keys) {
      memory = keys
      try {
        const storage = getStorage()
        if (keys === null) storage?.removeItem?.(BOTTOM_BAR_STORAGE_KEY)
        else storage?.setItem(BOTTOM_BAR_STORAGE_KEY, JSON.stringify(keys))
        memory = undefined
      } catch {
        // Storage blocked or full: kept for this page only.
      }
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      const onStorage = (event: StorageEvent) => {
        if (event.key !== BOTTOM_BAR_STORAGE_KEY && event.key !== null) return
        memory = undefined
        listener()
      }
      if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
      return () => {
        listeners.delete(listener)
        if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
      }
    },
  }
}

export const browserBottomBarStore = createBottomBarStore(browserStorage)

/** This device's picked bar, as saved keys (null: none picked); re-renders when it changes. */
export function useBottomBarChoice(store: BottomBarStore = browserBottomBarStore): readonly string[] | null {
  return useSyncExternalStore(store.subscribe, store.get, () => null)
}
