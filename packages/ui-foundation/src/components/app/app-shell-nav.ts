import type { ComponentType } from 'react'
import type { IconComponent } from '@/components/app/icon-component'

export type NavItem = {
  /**
   * The route this entry links to. It may carry a query string, to open a
   * list on a saved view ('/widgets?status=active'): the entry is matched
   * on its path alone, so it's still current anywhere under /widgets.
   */
  to: string
  label: string
  icon: ComponentType
  /** Active only on an exact match (use for '/'); otherwise on any sub-path too. */
  end?: boolean
  /**
   * A module's own pages, listed under this entry (one level deep): its
   * channels under YouTube, its series under Comics. They show while the
   * page is this entry or one of them (`open: 'current'`), or always
   * (`'always'`). On the icon rail they're named in this entry's tooltip.
   * A long module's pages can sit under small headings: a child can be a
   * group (`{ label: 'Money', items }`), and the tooltip then names the
   * headings.
   */
  children?: readonly NavChild[]
  /** When `children` show: while you're in them (`'current'`, the default) or `'always'`. */
  open?: 'current' | 'always'
  /**
   * A number on the entry that asks you to act (unread articles, records
   * to fill in), drawn at its end in the muted tone; a dot on the icon
   * rail. None, or 0, shows nothing. The app passes it from a query.
   */
  count?: number
  /**
   * What the count counts, for screen readers: 'unread' reads "24
   * unread". Without it the number is read alone.
   */
  countLabel?: string
}

/**
 * A small heading over some of a module's pages, in its entry's
 * `children`: Finance's Money, Spending and Taxes.
 */
export type NavItemGroup = {
  label: string
  items: readonly NavItem[]
}

/** One of an entry's `children`: a page, or a heading over pages. */
export type NavChild = NavItem | NavItemGroup

export function isNavItemGroup(child: NavChild): child is NavItemGroup {
  return 'items' in child
}

/** An entry's pages, its groups' included, in order. */
export function childItems(item: NavItem): NavItem[] {
  return (item.children ?? []).flatMap((child) => (isNavItemGroup(child) ? child.items : [child]))
}

/**
 * The rail's tooltip for an entry: its label, then what's under it, by
 * heading where it has them ("Finance: Money, Spending, Taxes").
 */
export function navTooltip(item: NavItem): string {
  const children = item.children ?? []
  if (!children.length) return item.label
  return `${item.label}: ${children.map((child) => child.label).join(', ')}`
}

/**
 * How a sidebar group draws its entries: a list, icon beside label
 * (`'list'`, the default), or a grid of tiles, icon over a short label,
 * three to a row, with no visible heading (`'tiles'`). Set for the whole
 * nav with `AppShell`'s `navLook`, or per section with its `look`.
 */
export type NavLook = 'list' | 'tiles'

/** A labelled group of sidebar entries: one module's pages, say. */
export type NavSection = {
  label: string
  items: readonly NavItem[]
  /**
   * The label folds the section away: a button with a chevron. Whether
   * it's open is remembered per browser, by the section's label. The
   * section holding the page you're on is always open, and the icon rail
   * shows every section's items whatever their state.
   */
  collapsible?: boolean
  /** Whether a collapsible section starts open for someone who has never folded it. Defaults to true. */
  defaultOpen?: boolean
  /**
   * Where the section sits: in order with the rest (`'top'`, the
   * default), or at the sidebar's foot, under every other section
   * (`'bottom'`: a Tools group, say).
   */
  placement?: 'top' | 'bottom'
  /**
   * This section's look, over `AppShell`'s `navLook`: `'tiles'` draws its
   * entries as a grid of icon tiles, its label kept for screen readers
   * only, and the current entry's pages listed under the grid. A tiles
   * section doesn't fold (`collapsible` is ignored). On the icon rail it's
   * the rail's icons, as any section. A `bottomBar` item for it opens its
   * sheet as tiles too, the current entry's pages under them.
   */
  look?: NavLook
}

/** One entry of `AppShell`'s `nav`: a page, or a labelled section of pages. */
export type NavEntry = NavItem | NavSection

export function isNavSection(entry: NavEntry): entry is NavSection {
  return 'items' in entry
}

/** A sidebar group as rendered: an optional label over its items. */
export type NavGroup = {
  label?: string
  items: readonly NavItem[]
  /** From its section: the label folds it (NavSection's `collapsible`). */
  collapsible?: boolean
  defaultOpen?: boolean
  /** From its section: at the sidebar's foot (NavSection's `placement`). */
  placement?: 'bottom'
  /** From its section: its own look (NavSection's `look`), over the shell's. */
  look?: NavLook
}

/**
 * The sidebar groups for a nav, in order. A flat nav (no sections) is the
 * one "Navigation" group it always was. Otherwise each section is its own
 * labelled group, and each run of plain items between them an unlabelled one.
 * Sections placed at the bottom come last, in their own order.
 */
export function navGroups(nav: readonly NavEntry[]): NavGroup[] {
  if (!nav.some(isNavSection)) return [{ label: 'Navigation', items: nav as readonly NavItem[] }]
  const groups: NavGroup[] = []
  let run: NavItem[] = []
  for (const entry of nav) {
    if (isNavSection(entry)) {
      if (run.length) groups.push({ items: run })
      run = []
      groups.push({
        label: entry.label,
        items: entry.items,
        ...(entry.collapsible && { collapsible: true, defaultOpen: entry.defaultOpen ?? true }),
        ...(entry.placement === 'bottom' && { placement: 'bottom' as const }),
        ...(entry.look && { look: entry.look }),
      })
    } else {
      run.push(entry)
    }
  }
  if (run.length) groups.push({ items: run })
  return [...groups.filter((group) => !group.placement), ...groups.filter((group) => group.placement)]
}

/** Each item and, after it, its children: every page a list of items links. */
export function withChildren(items: readonly NavItem[]): NavItem[] {
  return items.flatMap((item) => [item, ...childItems(item)])
}

/** Every page in a nav, sections' items and children included, in order. */
export function navItems(nav: readonly NavEntry[]): NavItem[] {
  return nav.flatMap((entry) => withChildren(isNavSection(entry) ? entry.items : [entry]))
}

/**
 * Whether an item's children show: always, or while the current page
 * (`activeTo`) is the item or one of its children.
 */
export function childrenOpen(item: NavItem, activeTo: string | undefined): boolean {
  if (!item.children?.length) return false
  return item.open === 'always' || item.to === activeTo || childItems(item).some((child) => child.to === activeTo)
}

/**
 * The path a `to` names, without its query string or hash: what an entry is
 * matched on, and what the a11y suite compares with the rendered sidebar.
 */
export function navPathname(to: string): string {
  const end = to.search(/[?#]/)
  return end === -1 ? to : to.slice(0, end)
}

/** A live count for one nav entry, as `AppShell`'s `navCounts` carries it. */
export type NavCount = {
  /** As an entry's `count`: none, or 0, shows nothing. */
  count?: number
  /** As an entry's `countLabel`; without it, the entry's own is kept. */
  countLabel?: string
}

/**
 * Live counts by an entry's `to`: `{ '/news': { count: unread, countLabel: 'unread' } }`.
 * Matched on the path alone, as the active entry is.
 */
export type NavCounts = Readonly<Record<string, NavCount>>

/**
 * The nav with each count put on its entry, wherever it sits: at the top,
 * in a section, among an entry's pages or under one of their headings.
 * An entry with no count in the map keeps its own `count`.
 */
export function withNavCounts(nav: readonly NavEntry[], counts: NavCounts | undefined): readonly NavEntry[] {
  if (!counts) return nav
  const byPath = new Map(Object.entries(counts).map(([to, count]) => [navPathname(to), count]))
  if (byPath.size === 0) return nav
  const counted = (item: NavItem): NavItem => {
    const count = byPath.get(navPathname(item.to))
    const children = item.children?.map((child) =>
      isNavItemGroup(child) ? { ...child, items: child.items.map(counted) } : counted(child),
    )
    return {
      ...item,
      ...(count && { count: count.count, countLabel: count.countLabel ?? item.countLabel }),
      ...(children && { children }),
    }
  }
  return nav.map((entry) => (isNavSection(entry) ? { ...entry, items: entry.items.map(counted) } : counted(entry)))
}

/** Every `to` in a nav, each once, in order: the pages its sidebar links. */
export function navTargets(nav: readonly NavEntry[]): string[] {
  return [...new Set(navItems(nav).map((item) => item.to))]
}

function matches(path: string, end: boolean | undefined, pathname: string): boolean {
  if (end) return pathname === path
  if (pathname === path) return true
  // On a path-segment boundary: '/tasks' is active on '/tasks/3', not on
  // '/tasks-archive'.
  return pathname.startsWith(path.endsWith('/') ? path : `${path}/`)
}

/**
 * The one of a list of links that `pathname` is at or under: the most
 * specific that matches, by the path of its `to` (its query string
 * ignored). Of two with the same path, the first. The rule for the nav's
 * entries (activeNavItem) and for a settings page's groups.
 */
export function mostSpecificTo<T extends { to: string; end?: boolean }>(
  items: readonly T[],
  pathname: string,
): T | undefined {
  let best: T | undefined
  let bestLength = -1
  for (const item of items) {
    const path = navPathname(item.to)
    if (matches(path, item.end, pathname) && path.length > bestLength) {
      best = item
      bestLength = path.length
    }
  }
  return best
}

/**
 * The one entry to mark active: the most specific that matches
 * (mostSpecificTo). With '/tasks' and '/tasks/categories' both in the nav,
 * '/tasks/categories/2' marks Categories only, and '/tasks/3' marks Tasks.
 */
export function activeNavItem(nav: readonly NavEntry[], pathname: string): NavItem | undefined {
  return mostSpecificTo(navItems(nav), pathname)
}

/** The `to` of the one entry to mark active (`activeNavItem`). */
export function activeNavTo(nav: readonly NavEntry[], pathname: string): string | undefined {
  return activeNavItem(nav, pathname)?.to
}

/**
 * The page the nav names for `pathname`, for the browser tab: the active
 * entry's label. None on the home entry ('/'), whose page is the app
 * itself, or on a page no entry covers. On an entry's own address, the
 * name of the child that lists it again under another label ("Today").
 */
export function navPageLabel(nav: readonly NavEntry[], pathname: string): string | undefined {
  const item = activeNavItem(nav, pathname)
  if (!item || navPathname(item.to) === '/') return undefined
  return firstPage(item, pathname)?.label ?? item.label
}

/**
 * An entry's first page by its own name: the child that lists the entry's
 * own address again (`end: true`) under another label ("Today" under
 * To-Do), when the path is exactly that address. None on a deeper path,
 * or when the child's label is the entry's.
 */
function firstPage(item: NavItem, pathname: string): NavItem | undefined {
  const path = navPathname(item.to)
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  if (trimmed !== path) return undefined
  return childItems(item).find((child) => child.end && navPathname(child.to) === path && child.label !== item.label)
}

/**
 * Where a phone's back arrow goes: the current entry, when the page is
 * below it (a record under Accounts reads "‹ Accounts"). None on an
 * entry's own page, or a page no entry covers: the header keeps its menu
 * button there.
 */
export function navBackTarget(nav: readonly NavEntry[], pathname: string): { label: string; to: string } | undefined {
  const item = activeNavItem(nav, pathname)
  if (!item) return undefined
  const path = navPathname(item.to)
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return trimmed === path ? undefined : { label: item.label, to: item.to }
}

/**
 * The bar's trail for a page that names none of its own: the active
 * entry, after the entry it sits under when it's one of a module's own
 * pages ("Finance / Accounts"). The entry is the trail's last crumb even
 * on a page below it. On an entry's own address, when it lists that page
 * again as a child under another label, the trail is the entry, then that
 * page ("To-Do / Today"). Nothing on a page no entry covers.
 */
export function navTrail(nav: readonly NavEntry[], pathname: string): { label: string; href?: string }[] {
  const item = activeNavItem(nav, pathname)
  if (!item) return []
  const first = firstPage(item, pathname)
  if (first) return [{ label: item.label, href: item.to }, { label: first.label }]
  const parent = navItems(nav).find((other) => childItems(other).includes(item))
  return parent ? [{ label: parent.label, href: parent.to }, { label: item.label }] : [{ label: item.label }]
}

/**
 * Where a phone's back arrow goes once a page has put up a trail of its
 * own (`usePageTrail`): the closest crumb above the page that links
 * somewhere, on a page below a nav entry (or one no entry covers), and
 * otherwise the entry (`navBackTarget`). An entry's own page keeps the
 * menu button, whatever its trail.
 */
export function trailBackTarget(
  nav: readonly NavEntry[],
  pathname: string,
  trail: readonly { label: string; href?: string }[] | null,
): { label: string; to: string } | undefined {
  const fromNav = navBackTarget(nav, pathname)
  if (!fromNav && activeNavItem(nav, pathname)) return undefined
  const above = trail
    ?.slice(0, -1)
    .reverse()
    .find((crumb) => crumb.href)
  return above?.href ? { label: above.label, to: above.href } : fromNav
}

/**
 * One item of `AppShell`'s `bottomBar`, the phone's bar of shortcuts: a
 * page, one of the nav's sections by its label, which opens a sheet of
 * that section's entries, or Search. A section's `label` is a shorter name
 * for the bar ("Household" for "Home and money"); `spokenLabel` is what a
 * screen reader hears for an item whose bar label is short.
 */
export type BottomBarItem =
  | {
      to: string
      label: string
      icon: IconComponent
      /**
       * The name a screen reader hears in place of `label`, when the bar's
       * label is a short one: the full page or section name ("Planned
       * Purchases" for "To Buy"). Any count is still read after it
       * ("Planned Purchases, 3 new"). Without it, the label is the name.
       */
      spokenLabel?: string
    }
  | {
      group: string
      label?: string
      icon: IconComponent
      /**
       * The name a screen reader hears in place of `label`, when the bar's
       * label is a short one: the full page or section name ("Planned
       * Purchases" for "To Buy"). Any count is still read after it
       * ("Planned Purchases, 3 new"). Without it, the label is the name.
       */
      spokenLabel?: string
      /**
       * How its sheet shows the section: a list of its entries with their
       * pages (`'list'`, the default), or a grid of tiles, one per entry,
       * icon over label, like a phone's home screen (`'tiles'`). Without
       * it, the section's look decides (`NavSection.look`, `navLook`).
       */
      sheet?: 'list' | 'tiles'
      /**
       * The `to` of one of the section's entries or their pages: the
       * button shows that entry's count alone (and its `countLabel`), and
       * nothing when it has none. Without it, the sum of the section's
       * counts.
       */
      countFrom?: string
    }
  | {
      /**
       * A button named Search that opens the shell's search palette, the
       * one its header opens, in place of the header's own button on a
       * phone. Never the current page, and never counted. Drawn only with
       * the shell's `search`.
       */
      search: true
      /** The header's is lucide's `SearchIcon`. */
      icon: IconComponent
    }

/**
 * The bar's items that are drawn: Search only when the shell has it, so
 * without it an item after it takes its place, and a bar of Search alone
 * is no bar.
 */
export function bottomBarItems(items: readonly BottomBarItem[] | undefined, hasSearch: boolean): readonly BottomBarItem[] {
  // At most five: a sixth wouldn't fit a phone's width with its label.
  return (items ?? []).filter((item) => hasSearch || !('search' in item)).slice(0, 5)
}

/**
 * Whether a bottom bar item's sheet is tiles: its own `sheet`, or else
 * its section's look (the section's `look`, or the shell's `navLook`).
 */
export function bottomBarTiles(
  item: BottomBarItem,
  section: NavSection | undefined,
  navLook: NavLook = 'list',
): boolean {
  if (!('group' in item)) return false
  if (item.sheet) return item.sheet === 'tiles'
  return (section?.look ?? navLook) === 'tiles'
}

/**
 * The runs of an entry's pages, for a look with no headings: each group
 * its own run, named by its label, and each run of plain pages between
 * them an unnamed one.
 */
export function childRuns(item: NavItem): { label?: string; items: NavItem[] }[] {
  const runs: { label?: string; items: NavItem[] }[] = []
  let run: NavItem[] = []
  for (const child of item.children ?? []) {
    if (isNavItemGroup(child)) {
      if (run.length) runs.push({ items: run })
      run = []
      runs.push({ label: child.label, items: [...child.items] })
    } else {
      run.push(child)
    }
  }
  if (run.length) runs.push({ items: run })
  return runs
}

/** The nav's section with this label, if there is one. */
export function bottomBarSection(nav: readonly NavEntry[], label: string): NavSection | undefined {
  return nav.find((entry): entry is NavSection => isNavSection(entry) && entry.label === label)
}

/**
 * Which bar item holds the current page (`activeTo`, from activeNavTo):
 * the page's own link, or else the section it's in, children included.
 * Never Search.
 */
export function bottomBarCurrent(
  items: readonly BottomBarItem[],
  nav: readonly NavEntry[],
  activeTo: string | undefined,
): number | undefined {
  if (activeTo === undefined) return undefined
  const link = items.findIndex((item) => 'to' in item && item.to === activeTo)
  if (link !== -1) return link
  const group = items.findIndex(
    (item) =>
      'group' in item && withChildren(bottomBarSection(nav, item.group)?.items ?? []).some((entry) => entry.to === activeTo),
  )
  return group === -1 ? undefined : group
}

/** Whether the bar draws Search, of its drawn items (bottomBarItems). */
export function bottomBarHasSearch(drawn: readonly BottomBarItem[]): boolean {
  return drawn.some((item) => 'search' in item)
}

/**
 * A count as drawn: nothing at 0, below it or while it's loading (no
 * count yet), and "99+" past 99, so a badge keeps its size.
 */
export function navCountText(count: number | undefined): string | undefined {
  if (count === undefined || !Number.isFinite(count) || count <= 0) return undefined
  return count > 99 ? '99+' : String(Math.floor(count))
}

/**
 * A count as read, after its entry's label: "7 new" with its
 * `countLabel`, the number alone without. The real number, past 99 too.
 * Nothing where nothing is drawn.
 */
export function navCountSpoken(count: number | undefined, countLabel?: string): string | undefined {
  if (navCountText(count) === undefined) return undefined
  const n = Math.floor(count!)
  return countLabel ? `${n} ${countLabel}` : String(n)
}

/**
 * A bottom bar item's count: a page's, from its nav entry, or a
 * section's, the sum of its entries' and their pages', or the one entry's
 * its `countFrom` names. A section's summed `countLabel` is its entries'
 * when they share one, and none otherwise.
 * Search has none.
 */
export function bottomBarCount(
  item: BottomBarItem,
  nav: readonly NavEntry[],
): { count?: number; countLabel?: string } {
  if ('search' in item) return {}
  if ('to' in item) {
    const entry = navItems(nav).find((other) => other.to === item.to)
    return entry ? { count: entry.count, countLabel: entry.countLabel } : {}
  }
  const entries = withChildren(bottomBarSection(nav, item.group)?.items ?? [])
  if (item.countFrom !== undefined) {
    const path = navPathname(item.countFrom)
    const from = entries.find((entry) => navPathname(entry.to) === path)
    return from && navCountText(from.count) !== undefined ? { count: from.count, countLabel: from.countLabel } : {}
  }
  const counted = entries.filter(
    (entry) => navCountText(entry.count) !== undefined,
  )
  if (!counted.length) return {}
  const count = counted.reduce((sum, entry) => sum + Math.floor(entry.count!), 0)
  const labels = new Set(counted.map((entry) => entry.countLabel))
  const [only] = labels
  return { count, countLabel: labels.size === 1 ? only : undefined }
}
