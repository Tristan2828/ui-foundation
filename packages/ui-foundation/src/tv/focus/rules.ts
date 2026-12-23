import { nearestItem } from '@/hooks/use-grid-focus'

// The focus rules as functions of a snapshot of the page: which item comes
// next, where a group is entered, what is remembered, where focus goes when
// its item leaves. No DOM and no React: engine.ts reads the page and applies
// the answers. tests/tv-focus-rules.test.ts.

export type Rect = { top: number; bottom: number; left: number; right: number }
export type Direction = 'up' | 'down' | 'left' | 'right'
/** Where focus lands on entering a group. */
export type Enter = 'remembered' | 'current' | 'first'

export type ItemBox = { kind: 'item'; key: string; rect: Rect; current: boolean; start: boolean }
export type GroupBox = { kind: 'group'; key: string; rect: Rect; enter: Enter; trap: boolean; children: Box[] }
export type Box = ItemBox | GroupBox

/** The drawn items and groups, children in page order. `root` is the open trap on top, else the page. */
export type Snapshot = { root: GroupBox; viewport: Rect }

/** Group key to the item key it was last on. */
export type Memory = Readonly<Record<string, string>>

/** One group around a settled item: which of its children focus was in, and their order. */
export type PlaceLevel = { group: string; was: string; order: readonly string[] }
/** Where focus settled: the item, and each group around it, innermost first. */
export type Place = { key: string; levels: readonly PlaceLevel[] }

/** An open trap and what was focused when it appeared. */
export type OpenTrap = { key: string; returnTo: Place | null }

export type FocusRequest = { keys: readonly string[]; group?: string }

// Sub-pixel layouts put neighbours' edges a fraction apart.
const SLACK = 1

export function firstItem(box: Box): ItemBox | null {
  if (box.kind === 'item') return box
  for (const child of box.children) {
    const item = firstItem(child)
    if (item) return item
  }
  return null
}

function findItem(group: GroupBox, matches: (item: ItemBox) => boolean): ItemBox | null {
  for (const child of group.children) {
    const item = child.kind === 'group' ? findItem(child, matches) : matches(child) ? child : null
    if (item) return item
  }
  return null
}

export function findGroup(group: GroupBox, key: string): GroupBox | null {
  if (group.key === key) return group
  for (const child of group.children) {
    const found = child.kind === 'group' ? findGroup(child, key) : null
    if (found) return found
  }
  return null
}

/** The groups around an item, innermost first, up to the root; empty when it isn't in the snapshot. */
export function groupsAround(group: GroupBox, key: string): GroupBox[] {
  for (const child of group.children) {
    if (child.kind === 'item') {
      if (child.key === key) return [group]
    } else {
      const inner = groupsAround(child, key)
      if (inner.length > 0) return [...inner, group]
    }
  }
  return []
}

const middle = (rect: Rect, upDown: boolean) => (upDown ? (rect.left + rect.right) / 2 : (rect.top + rect.bottom) / 2)

// Outside the item's own group: what lies wholly beyond it that way. Those
// level with it come first, then the smallest gap, then the closest middle.
function nearestBeyond(from: Rect, candidates: readonly Box[], direction: Direction): Box | null {
  const upDown = direction === 'up' || direction === 'down'
  const gapTo = (rect: Rect) =>
    direction === 'up'
      ? from.top - rect.bottom
      : direction === 'down'
        ? rect.top - from.bottom
        : direction === 'left'
          ? from.left - rect.right
          : rect.left - from.right
  const level = (rect: Rect) => (upDown ? rect.left < from.right && rect.right > from.left : rect.top < from.bottom && rect.bottom > from.top)
  const ranked = candidates
    .filter((box) => gapTo(box.rect) >= -SLACK)
    .map((box) => ({
      box,
      aside: level(box.rect) ? 0 : 1,
      gap: gapTo(box.rect),
      off: Math.abs(middle(box.rect, upDown) - middle(from, upDown)),
    }))
    .sort((a, b) => a.aside - b.aside || a.gap - b.gap || a.off - b.off)
  return ranked[0]?.box ?? null
}

/**
 * Rules 1 and 4. The item a direction leads to, or null to stay. It looks
 * in the focused item's own group first, then one group further out at a
 * time; a `repeat` (a held direction) never looks past its own group.
 */
export function nextFocus(
  snapshot: Snapshot,
  memory: Memory,
  fromKey: string,
  direction: Direction,
  { repeat = false }: { repeat?: boolean } = {},
): string | null {
  const groups = groupsAround(snapshot.root, fromKey)
  const from = groups[0]?.children.find((child) => child.kind === 'item' && child.key === fromKey)
  if (!from) return null
  let inside: Box = from
  for (const [level, group] of groups.entries()) {
    if (level > 0 && repeat) return null
    const candidates = group.children.filter((child) => child !== inside && firstItem(child) !== null)
    const found = level === 0 ? nearestItem(from.rect, candidates, direction) : nearestBeyond(from.rect, candidates, direction)
    if (found) return found.kind === 'item' ? found.key : enterGroup(snapshot, memory, found, from.rect, direction)
    inside = group
  }
  return null
}

// In view as far as a move that way goes: moving up or down asks only that
// it isn't scrolled off sideways, since the row below the screen's edge is
// scrolled to. With no direction, on screen both ways.
function inView(rect: Rect, viewport: Rect, direction: Direction | null): boolean {
  const across = rect.right > viewport.left && rect.left < viewport.right
  const along = rect.bottom > viewport.top && rect.top < viewport.bottom
  if (direction === null) return across && along
  return direction === 'up' || direction === 'down' ? across : along
}

/** Rule 2. The item focus lands on when it enters `group`, or null when the group has none. */
export function enterGroup(
  snapshot: Snapshot,
  memory: Memory,
  group: GroupBox,
  from: Rect | null = null,
  direction: Direction | null = null,
): string | null {
  if (group.enter === 'first') return (findItem(group, (item) => item.start) ?? firstItem(group))?.key ?? null
  if (group.enter === 'current') {
    const current = findItem(group, (item) => item.current)
    if (current) return current.key
  }
  const remembered = memory[group.key]
  if (remembered !== undefined && findItem(group, (item) => item.key === remembered)) return remembered
  const children = group.children.filter((child) => firstItem(child) !== null)
  const visible = children.filter((child) => inView(child.rect, snapshot.viewport, direction))
  const nearest = from && direction ? nearestItem(from, visible, direction) : null
  const chosen = nearest ?? visible[0] ?? children[0]
  if (!chosen) return null
  return chosen.kind === 'item' ? chosen.key : enterGroup(snapshot, memory, chosen, from, direction)
}

/** Rule 3. The memory once `key` is focused: every group around it was last on it. */
export function remember(snapshot: Snapshot, memory: Memory, key: string): Memory {
  const next = { ...memory }
  for (const group of groupsAround(snapshot.root, key)) next[group.key] = key
  return next
}

/**
 * Rule 5. The open traps after the page changed, in the order they
 * appeared. `drawn` is the traps drawn now, in page order; `focused` is
 * where focus is. `opened`: a trap appeared, so focus enters the top one.
 * `returnTo`: the traps on top went, so focus goes back there (undefined
 * when none did).
 */
export function trapsAfter(
  open: readonly OpenTrap[],
  drawn: readonly string[],
  focused: Place | null,
): { traps: OpenTrap[]; opened: boolean; returnTo: Place | null | undefined } {
  const traps: OpenTrap[] = []
  // What a trap that went would have given back: the one above it, still open, gives that back instead.
  let carried: Place | null | undefined
  for (const trap of open) {
    if (!drawn.includes(trap.key)) {
      if (carried === undefined) carried = trap.returnTo
    } else {
      traps.push(carried === undefined ? trap : { key: trap.key, returnTo: carried })
      carried = undefined
    }
  }
  const added = drawn.filter((key) => !open.some((trap) => trap.key === key))
  added.forEach((key, index) => {
    traps.push({ key, returnTo: index > 0 ? null : carried === undefined ? focused : carried })
  })
  return { traps, opened: added.length > 0, returnTo: added.length > 0 ? undefined : carried }
}

/** Rule 6. The item a request is met by now: the first of its keys that is drawn, else its group's, else null (wait). */
export function meetRequest(snapshot: Snapshot, memory: Memory, request: FocusRequest): string | null {
  for (const key of request.keys) if (findItem(snapshot.root, (item) => item.key === key)) return key
  const group = request.group === undefined ? null : findGroup(snapshot.root, request.group)
  return group && enterGroup(snapshot, memory, group)
}

/** Where `key` is, for `afterLoss` to work from once it has gone; null when it isn't drawn. */
export function placeOf(snapshot: Snapshot, key: string): Place | null {
  const groups = groupsAround(snapshot.root, key)
  if (groups.length === 0) return null
  return {
    key,
    levels: groups.map((group, level) => ({
      group: group.key,
      was: level === 0 ? key : groups[level - 1].key,
      order: group.children.filter((child) => child.kind === (level === 0 ? 'item' : 'group')).map((child) => child.key),
    })),
  }
}

/**
 * Rule 7. Where focus goes when the item at `lost` has left the page: the
 * next of its group that is still drawn, else the previous; with the group
 * empty or gone, the next group with an item, else the previous, and so on
 * outward. A group with nothing left of the noted order but new items is
 * entered. By order, not place: the page has already closed up.
 */
export function afterLoss(snapshot: Snapshot, memory: Memory, lost: Place | null): string | null {
  for (const { group: groupKey, was, order } of lost?.levels ?? []) {
    const group = findGroup(snapshot.root, groupKey)
    if (!group || !firstItem(group)) continue
    const at = order.indexOf(was)
    for (const key of [...order.slice(at + 1), ...order.slice(0, Math.max(at, 0)).reverse()]) {
      const child = group.children.find((box) => box.key === key && firstItem(box) !== null)
      if (child) return child.kind === 'item' ? child.key : enterGroup(snapshot, memory, child)
    }
    return enterGroup(snapshot, memory, group)
  }
  return enterGroup(snapshot, memory, snapshot.root)
}

/** The page's own group, entered when a page's restore finds none of its keys. */
export const CONTENT_GROUP = 'content'
/** How many history entries' focus is kept. */
export const KEPT_ENTRIES = 50

/** Rule 8. What a page asks for once it is ready: the key saved for its history entry, its fallbacks, then its content. */
export function restoreRequest(snapshot: Snapshot, saved: string | null, fallback: readonly string[]): FocusRequest {
  return {
    keys: saved === null ? fallback : [saved, ...fallback],
    // Under an open trap the page can't be seen: its content is entered once the trap goes.
    group: snapshot.root.trap || findGroup(snapshot.root, CONTENT_GROUP) ? CONTENT_GROUP : snapshot.root.key,
  }
}

/** Rule 8. The entries past the newest `KEPT_ENTRIES`, to drop. */
export function staleEntries(entries: readonly { key: string; at: number }[]): string[] {
  return [...entries]
    .sort((a, b) => b.at - a.at)
    .slice(KEPT_ENTRIES)
    .map((entry) => entry.key)
}
