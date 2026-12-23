// The couch focus rules (src/tv/focus/rules.ts) on hand-written snapshots of
// a page: a rail at the left; at its right a hero button, rows of cards and
// a grid under tabs. One describe per rule of docs/plans/tv-kit.md.
import { describe, expect, it } from 'vitest'
import {
  afterLoss,
  enterGroup,
  findGroup,
  KEPT_ENTRIES,
  meetRequest,
  nextFocus,
  placeOf,
  remember,
  restoreRequest,
  staleEntries,
  trapsAfter,
  type Box,
  type GroupBox,
  type ItemBox,
  type Memory,
  type Rect,
  type Snapshot,
} from '../src/tv/focus/rules'

const at = (left: number, top: number, width: number, height: number): Rect => ({ left, top, right: left + width, bottom: top + height })

const item = (key: string, rect: Rect, marks: Partial<ItemBox> = {}): ItemBox => ({ kind: 'item', key, rect, current: false, start: false, ...marks })

const group = (key: string, rect: Rect, children: Box[], marks: Partial<GroupBox> = {}): GroupBox => ({
  kind: 'group',
  key,
  rect,
  enter: 'remembered',
  trap: false,
  children,
  ...marks,
})

const VIEWPORT = at(0, 0, 1920, 1080)
const page = (...children: Box[]): Snapshot => ({ root: group('', VIEWPORT, children), viewport: VIEWPORT })

// Cards 300 wide every 320 from x 300, 200 tall. `scrolled`: how far the row is scrolled sideways.
const row = (key: string, top: number, cards: number | string[], { scrolled = 0 } = {}) => {
  const keys = typeof cards === 'number' ? Array.from({ length: cards }, (_, i) => `${key}${i + 1}`) : cards
  return group(
    key,
    at(300, top, 1600, 200),
    keys.map((card, i) => item(card, at(300 + i * 320 - scrolled, top, 300, 200))),
  )
}

const rail = group(
  'rail',
  at(0, 0, 240, 1080),
  ['home', 'shows', 'settings'].map((key, i) => item(key, at(0, 100 + i * 80, 240, 60), { current: key === 'shows' })),
  { enter: 'current' },
)
const content = (...children: Box[]) => group('content', at(280, 0, 1640, 1080), children)
const home = (...rows: Box[]) => page(rail, content(item('hero', at(300, 60, 300, 100)), ...rows))
const HOME = home(row('a', 300, 5), row('b', 540, 3), row('c', 780, 5))

const go = (snapshot: Snapshot, from: string, ...rest: [Parameters<typeof nextFocus>[3], Memory?]) => nextFocus(snapshot, rest[1] ?? {}, from, rest[0])

describe('rule 1: moving', () => {
  it('goes from the rail to the hero and back', () => {
    expect(go(HOME, 'home', 'right')).toBe('hero')
    expect(go(HOME, 'hero', 'left')).toBe('shows')
  })

  it('moves inside its own group before it looks further out', () => {
    expect(go(HOME, 'a2', 'right')).toBe('a3')
    expect(go(HOME, 'a2', 'left')).toBe('a1')
    expect(go(HOME, 'home', 'down')).toBe('shows')
  })

  it('inside a group, a short row in the way is the next one, as in useGridFocus', () => {
    const wall = group('wall', at(300, 0, 1600, 700), [...row('x', 0, 5).children, ...row('y', 240, 2).children, ...row('z', 480, 5).children])
    expect(go(page(wall), 'x5', 'down')).toBe('y2')
    expect(go(page(wall), 'z5', 'up')).toBe('y2')
  })

  it('goes to the nearest group that way, not a further one', () => {
    expect(go(HOME, 'a1', 'down')).toBe('b1')
    expect(go(HOME, 'c1', 'up')).toBe('b1')
  })

  it('takes a group level with the item before a nearer one off to the side', () => {
    const snapshot = page(
      group('from', at(0, 0, 100, 100), [item('x', at(0, 0, 100, 100))]),
      group('aside', at(500, 110, 100, 100), [item('aside1', at(500, 110, 100, 100))]),
      group('below', at(0, 400, 100, 100), [item('below1', at(0, 400, 100, 100))]),
    )
    expect(go(snapshot, 'x', 'down')).toBe('below1')
  })

  it('takes the closest middle of two groups at the same gap', () => {
    const snapshot = page(
      group('from', at(0, 0, 900, 100), [item('x', at(500, 0, 300, 100))]),
      group('left', at(0, 200, 550, 100), [item('left1', at(0, 200, 550, 100))]),
      group('right', at(560, 200, 300, 100), [item('right1', at(560, 200, 300, 100))]),
    )
    expect(go(snapshot, 'x', 'down')).toBe('right1')
  })

  it('stays at the edge of the page: no wrap', () => {
    expect(go(HOME, 'c5', 'right')).toBeNull()
    expect(go(HOME, 'c1', 'down')).toBeNull()
    expect(go(HOME, 'home', 'up')).toBeNull()
  })

  it('skips a group with no item', () => {
    expect(go(home(row('a', 300, 5), row('b', 540, 0), row('c', 780, 5)), 'a2', 'down')).toBe('c2')
  })
})

describe('rule 2: entering a group', () => {
  it('a never-visited row keeps the column', () => {
    expect(go(HOME, 'a3', 'down')).toBe('b3')
    expect(go(HOME, 'a2', 'down')).toBe('b2')
    // Scrolled: the card drawn below, not the one of the same number.
    expect(go(home(row('a', 300, 5), row('b', 540, 9, { scrolled: 640 })), 'a1', 'down')).toBe('b3')
  })

  it('a row past the bottom of the screen keeps the column too', () => {
    expect(go(home(row('a', 860, 5), row('b', 1100, 5)), 'a3', 'down')).toBe('b3')
  })

  it("a grid's top row goes up to the current tab", () => {
    const tabs = group(
      'tabs',
      at(300, 100, 900, 60),
      ['new', 'old', 'saved'].map((key, i) => item(key, at(300 + i * 320, 100, 300, 60), { current: key === 'saved' })),
      { enter: 'current' },
    )
    expect(go(page(rail, content(tabs, row('grid', 300, 5))), 'grid1', 'up')).toBe('saved')
  })

  it('a current group with no current item gives back its last one', () => {
    const tabs = group('tabs', at(300, 100, 900, 60), [item('new', at(300, 100, 300, 60)), item('old', at(620, 100, 300, 60))], { enter: 'current' })
    const snapshot = page(content(tabs, row('grid', 300, 5)))
    expect(go(snapshot, 'grid1', 'up', { tabs: 'old' })).toBe('old')
    expect(go(snapshot, 'grid1', 'up')).toBe('new')
  })

  it('a first group starts on its start item, else its first', () => {
    const dialog = (start: boolean) =>
      group('dialog', at(600, 300, 600, 300), [item('delete', at(620, 500, 200, 60)), item('cancel', at(840, 500, 200, 60), { start })], { enter: 'first' })
    const memory = { dialog: 'delete' }
    expect(enterGroup(page(dialog(true)), memory, dialog(true))).toBe('cancel')
    expect(enterGroup(page(dialog(false)), { dialog: 'cancel' }, dialog(false))).toBe('delete')
  })

  it('from nowhere, starts on the first item in view', () => {
    const scrolled = row('a', 300, 9, { scrolled: 640 })
    expect(enterGroup(page(scrolled), {}, scrolled)).toBe('a2')
    expect(enterGroup(HOME, {}, HOME.root)).toBe('shows')
  })
})

describe('rule 3: remembering', () => {
  it('a row gives back its card', () => {
    const memory = remember(HOME, {}, 'b3')
    expect(go(HOME, 'a1', 'down', memory)).toBe('b3')
  })

  it('the content gives back its last item when coming from the rail', () => {
    const memory = remember(HOME, {}, 'c4')
    expect(go(HOME, 'home', 'right', memory)).toBe('c4')
  })

  it('writes every group the item is in, and leaves the others', () => {
    expect(remember(HOME, { a: 'a2', content: 'a2' }, 'b3')).toEqual({ a: 'a2', b: 'b3', content: 'b3', '': 'b3' })
  })

  it('a remembered card that has gone is not given back', () => {
    expect(go(HOME, 'a2', 'down', { b: 'b9' })).toBe('b2')
  })
})

describe("rule 4: a held direction stops at its group's edge", () => {
  it("a held direction stops at the row's end, and a fresh press crosses", () => {
    expect(nextFocus(HOME, {}, 'a2', 'left', { repeat: true })).toBe('a1')
    expect(nextFocus(HOME, {}, 'a1', 'left', { repeat: true })).toBeNull()
    expect(nextFocus(HOME, {}, 'a1', 'left')).toBe('shows')
    expect(nextFocus(HOME, {}, 'a1', 'down', { repeat: true })).toBeNull()
  })
})

describe('rule 5: a trap', () => {
  const dialog = group('dialog', at(600, 300, 600, 300), [item('cancel', at(620, 500, 200, 60)), item('delete', at(840, 500, 200, 60))], { trap: true })
  const placeA2 = placeOf(HOME, 'a2')

  it("can't be left", () => {
    const snapshot: Snapshot = { root: dialog, viewport: VIEWPORT }
    expect(go(snapshot, 'cancel', 'right')).toBe('delete')
    for (const direction of ['up', 'down', 'left'] as const) expect(go(snapshot, 'cancel', direction)).toBeNull()
  })

  it('records what was focused when it appears, and gives it back when it goes', () => {
    const opened = trapsAfter([], ['dialog'], placeA2)
    expect(opened).toEqual({ traps: [{ key: 'dialog', returnTo: placeA2 }], opened: true, returnTo: undefined })
    expect(trapsAfter(opened.traps, [], null)).toEqual({ traps: [], opened: false, returnTo: placeA2 })
  })

  it('changes nothing while the same traps are drawn', () => {
    const traps = [{ key: 'dialog', returnTo: placeA2 }]
    expect(trapsAfter(traps, ['dialog'], null)).toEqual({ traps, opened: false, returnTo: undefined })
  })

  it('stacks in the order they appear, whatever their place in the page', () => {
    const inMenu = { key: 'remove', levels: [] }
    const { traps } = trapsAfter([{ key: 'menu', returnTo: placeA2 }], ['confirm', 'menu'], inMenu)
    expect(traps.map((trap) => trap.key)).toEqual(['menu', 'confirm'])
    expect(trapsAfter(traps, ['menu'], null).returnTo).toBe(inMenu)
  })

  it('a trap whose opener went with the one below gives back what that one would have', () => {
    const inMenu = { key: 'remove', levels: [] }
    const open = [{ key: 'menu', returnTo: placeA2 }, { key: 'confirm', returnTo: inMenu }]
    // The menu goes first, then the confirm; or both at once; or one is swapped for the other.
    expect(trapsAfter(open, ['confirm'], null).traps).toEqual([{ key: 'confirm', returnTo: placeA2 }])
    expect(trapsAfter(open, [], null).returnTo).toBe(placeA2)
    expect(trapsAfter([open[0]], ['confirm'], inMenu).traps).toEqual([{ key: 'confirm', returnTo: placeA2 }])
  })
})

describe('rule 6: a pending request', () => {
  it('is met when its item appears, by the first of its keys that is drawn', () => {
    const request = { keys: ['b9', 'b2', 'a1'] }
    expect(meetRequest(page(rail), {}, request)).toBeNull()
    expect(meetRequest(HOME, {}, request)).toBe('b2')
    expect(meetRequest(home(row('b', 540, 9)), {}, request)).toBe('b9')
  })

  it('enters a named group once it has an item', () => {
    expect(meetRequest(page(rail, content()), {}, { keys: [], group: 'content' })).toBeNull()
    expect(meetRequest(HOME, {}, { keys: [], group: 'content' })).toBe('hero')
    expect(meetRequest(HOME, { content: 'c2' }, { keys: ['gone'], group: 'content' })).toBe('c2')
  })
})

describe('rule 7: a lost item', () => {
  const lose = (from: Snapshot, key: string, to: Snapshot, memory: Memory = {}) => afterLoss(to, memory, placeOf(from, key))

  it("a removed card hands focus to its neighbour: the next, or at the row's end the previous", () => {
    expect(lose(HOME, 'b2', home(row('a', 300, 5), row('b', 540, ['b1', 'b3']), row('c', 780, 5)))).toBe('b3')
    expect(lose(HOME, 'b3', home(row('a', 300, 5), row('b', 540, ['b1', 'b2']), row('c', 780, 5)))).toBe('b2')
    expect(lose(HOME, 'b2', home(row('b', 540, ['b1'])))).toBe('b1')
  })

  it('a row that empties hands focus to the next row, then the previous', () => {
    // The page has closed up: row c is where b was.
    expect(lose(HOME, 'b1', home(row('a', 300, 5), row('b', 540, 0), row('c', 540, 5)))).toBe('c1')
    expect(lose(HOME, 'b1', home(row('a', 300, 5), row('c', 540, 5)), { c: 'c4' })).toBe('c4')
    expect(lose(HOME, 'c1', home(row('a', 300, 5), row('b', 540, 3)))).toBe('b1')
    expect(lose(HOME, 'c1', home(row('a', 300, 5)))).toBe('a1')
  })

  it('with every row gone, what is left of the content comes before the rail', () => {
    expect(lose(HOME, 'c1', home())).toBe('hero')
    expect(lose(HOME, 'c1', page(rail, content()))).toBe('shows')
  })

  it('a row whose cards were all replaced keeps focus', () => {
    expect(lose(HOME, 'b2', home(row('a', 300, 5), row('b', 540, ['n1', 'n2'])))).toBe('n1')
  })

  it('at the root with nothing it knew, enters the root; with nothing at all, null', () => {
    expect(lose(HOME, 'c1', page(row('z', 300, 3)))).toBe('z1')
    expect(lose(HOME, 'c1', page())).toBeNull()
  })
})

describe('rule 8: restoring a page', () => {
  it('asks for the saved key, then the fallbacks, then the content', () => {
    const request = restoreRequest(HOME, 'b2', ['hero'])
    expect(request).toEqual({ keys: ['b2', 'hero'], group: 'content' })
    expect(meetRequest(HOME, {}, request)).toBe('b2')
    expect(meetRequest(home(row('a', 300, 5)), {}, request)).toBe('hero')
    expect(meetRequest(page(rail, content(row('a', 300, 5))), {}, request)).toBe('a1')
  })

  it('a page with no content group enters the page', () => {
    const snapshot = page(row('a', 300, 5))
    expect(meetRequest(snapshot, {}, restoreRequest(snapshot, null, []))).toBe('a1')
    expect(findGroup(snapshot.root, 'content')).toBeNull()
  })

  it('keeps the newest 50 entries', () => {
    const entries = Array.from({ length: 53 }, (_, i) => ({ key: `e${i}`, at: i }))
    expect(KEPT_ENTRIES).toBe(50)
    expect(staleEntries(entries).sort()).toEqual(['e0', 'e1', 'e2'])
    expect(staleEntries(entries.slice(0, 50))).toEqual([])
  })
})
