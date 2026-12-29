// The focus engine (src/tv/focus/engine.ts) on a hand-made page
// (fake-page.ts): what it remembers per history entry and in
// sessionStorage, the input mode's changes, who hears an action first, a
// held Enter, traps, requests and a lost item as the page changes. Which
// item each rule picks is tv-focus-rules.test.ts's.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFocusEngine, type FocusActions } from '../src/tv/focus/engine'
import { STORAGE_PREFIX } from '../src/tv/focus/entries'
import { glide, milliseconds } from '../src/tv/focus/ring'
import { fakePage, FakeElement, group, item } from './fake-page'

const { scrolled } = vi.hoisted(() => ({ scrolled: [] as [string | undefined, boolean][] }))
vi.mock('../src/tv/focus/scroll', () => ({
  bringIntoView: (el: FakeElement, _within: unknown, smooth: boolean) => scrolled.push([el.dataset.focusItem, smooth]),
}))

let stop = () => {}
afterEach(() => {
  stop()
  stop = () => {}
  scrolled.length = 0
  vi.unstubAllGlobals()
})

const cards = (key: string, top: number, count = 3) => group(key, Array.from({ length: count }, (_, i) => item(`${key}${i + 1}`, 200 + i * 120, top)))
const railOf = () => group('rail', [item('home', 0, 0), item('shows', 0, 120)])

function start(children: FakeElement[] = [railOf(), group('content', [cards('a', 0), cards('b', 120)])], { storage, entry = 'e1' }: { storage?: Map<string, string>; entry?: string } = {}) {
  const page = fakePage(children, storage)
  const engine = createFocusEngine()
  stop = engine.start()
  engine.setEntry(entry)
  const find = (key: string) => page.body.querySelector(`[data-focus-item="${key}"]`)!
  const content = () => page.body.querySelector('[data-focus-group="content"]')!
  return { page, engine, find, content }
}

describe('focusing', () => {
  it('marks one item, gives it the browser focus and scrolls to it', () => {
    const { page, engine, find } = start()
    expect(engine.focus('a1')).toBe(true)
    engine.act('right', 'pad')
    expect(page.focused()).toEqual(['a2'])
    expect(document.activeElement).toBe(find('a2'))
    expect(scrolled).toEqual([['a1', true], ['a2', true]])
    expect(engine.focus('nowhere')).toBe(false)
    expect(engine.focusedKey()).toBe('a2')
  })

  it('a held direction scrolls without the glide, and stays in its row', () => {
    const { engine } = start()
    engine.focus('a2')
    engine.act('right', 'pad', { repeat: true })
    expect(scrolled.at(-1)).toEqual(['a3', false])
    engine.act('left', 'pad', { repeat: true })
    engine.act('left', 'pad', { repeat: true })
    engine.act('left', 'pad', { repeat: true })
    expect(engine.focusedKey()).toBe('a1')
    engine.act('left', 'pad')
    expect(engine.focusedKey()).toBe('home')
  })

  it('with nothing focused, a fresh press starts and a held one does nothing', () => {
    const { engine } = start()
    engine.act('right', 'pad', { repeat: true })
    expect(engine.focusedKey()).toBeNull()
    engine.act('right', 'pad')
    expect(engine.focusedKey()).toBe('home')
  })

  it('an item drawn afresh under the same key keeps focus', () => {
    const { page, engine, find } = start()
    engine.focus('a2')
    const row = find('a2').parentElement!
    find('a2').remove()
    row.append(item('a2', 320, 0))
    page.changed()
    expect(page.focused()).toEqual(['a2'])
    expect(document.activeElement).toBe(find('a2'))
  })
})

describe('memory per history entry', () => {
  it('each entry has its own: a row on a new page keeps the column, and Back gives the old card back', () => {
    const { engine } = start()
    engine.focus('b3')
    engine.focus('a1')
    engine.setEntry('e2')
    engine.act('down', 'pad')
    expect(engine.focusedKey()).toBe('b1')
    engine.setEntry('e1')
    engine.focus('a1')
    engine.act('down', 'pad')
    expect(engine.focusedKey()).toBe('b3')
  })

  it("a paged row's count is the entry's own, kept through its focus and a reload", () => {
    const { page, engine } = start()
    expect(engine.countOf('e1', 'queue')).toBeUndefined()
    engine.keepCount('e1', 'queue', 24)
    engine.focus('a2')
    expect([engine.countOf('e1', 'queue'), engine.countOf('e2', 'queue')]).toEqual([24, undefined])
    stop()
    const again = start(undefined, { storage: page.storage }).engine
    expect(again.countOf('e1', 'queue')).toBe(24)
    expect(again.hold()!.saved).toBe('a2')
  })

  it('an item offered focus takes it only when it is nowhere, and leaves a waiting restore to land', () => {
    const { page, engine, content, find } = start()
    engine.focus('b2')
    engine.offer('a1')
    expect(engine.focusedKey()).toBe('b2')
    engine.setEntry('e2')
    engine.setEntry('e1')
    const hold = engine.hold()!
    const row = find('b2').parentElement!
    row.remove()
    content().append(item('retry', 0, 300))
    page.changed()
    expect(engine.focusedKey()).toBeNull()
    engine.offer('retry')
    expect(engine.focusedKey()).toBe('retry')
    find('retry').click()
    find('retry').remove()
    page.changed()
    expect(engine.focusedKey()).toBeNull()
    content().append(row)
    engine.release(hold, [])
    expect(engine.focusedKey()).toBe('b2')
  })

  it('a restore waits for the page, then lands on the saved item', () => {
    const { page, engine, content } = start()
    engine.focus('b2')
    engine.setEntry('e2')
    engine.setEntry('e1')
    const hold = engine.hold()!
    const row = page.body.querySelector('[data-focus-group="b"]')!
    row.remove()
    page.changed()
    expect(engine.focusedKey()).toBeNull()
    expect(page.focused()).toEqual([])
    content().append(row)
    page.changed()
    expect(engine.focusedKey()).toBeNull()
    engine.release(hold, ['a1'])
    expect(engine.focusedKey()).toBe('b2')
    expect(scrolled.at(-1)).toEqual(['b2', false])
  })

  it('with the saved item gone it takes the first fallback drawn, else the content', () => {
    const { engine, find } = start()
    engine.focus('b2')
    const back = () => {
      engine.setEntry('e2')
      engine.setEntry('e1')
      return engine.hold()!
    }
    let hold = back()
    find('b2').remove()
    engine.release(hold, ['z', 'a3'])
    expect(engine.focusedKey()).toBe('a3')
    hold = back()
    find('a3').remove()
    engine.release(hold, [])
    expect(engine.focusedKey()).toBe('a1')
  })

  it('once the user has moved, a page that becomes ready takes nothing', () => {
    const { engine } = start()
    engine.focus('home')
    const hold = engine.hold()!
    engine.act('down', 'pad')
    engine.release(hold, ['a1'])
    expect(engine.focusedKey()).toBe('shows')
  })

  it('a page that was already here keeps the focused item, unless its entry has one saved', () => {
    const { engine } = start()
    engine.focus('a2')
    engine.setEntry('e2')
    expect(engine.hold({ stay: true })).toBeNull()
    engine.focus('b1')
    engine.setEntry('e1')
    engine.release(engine.hold({ stay: true })!, [])
    expect(engine.focusedKey()).toBe('a2')
  })
})

describe('a text box as it appears', () => {
  // Another page's item, focused on entry e2 and gone as e1 is come back to.
  const leave = (engine: ReturnType<typeof createFocusEngine>, content: () => FakeElement) => {
    engine.setEntry('e2')
    content().append(item('other', 200, 600))
    engine.focus('other')
    engine.setEntry('e1')
    content().querySelector('[data-focus-item="other"]')!.remove()
  }
  const box = () => item('search', 200, 400)

  it('on a first visit it takes focus, and the page\'s restore keeps it there', () => {
    const { engine, content } = start()
    engine.setEntry('e3')
    content().append(box())
    engine.appear('search')
    expect(engine.focusedKey()).toBe('search')
    engine.release(engine.hold()!, [])
    expect(engine.focusedKey()).toBe('search')
  })

  it('back on an entry left on another item, it leaves the restore to land there', () => {
    const { page, engine, content } = start()
    engine.focus('b2')
    leave(engine, content)
    content().append(box())
    engine.appear('search')
    const hold = engine.hold()!
    page.changed()
    expect(engine.focusedKey()).toBeNull()
    expect(hold.saved).toBe('b2')
    engine.release(hold, [])
    expect(engine.focusedKey()).toBe('b2')
  })

  it('back on an entry left on the box itself, it takes focus at once', () => {
    const { engine, content } = start()
    content().append(box())
    engine.focus('search')
    leave(engine, content)
    engine.appear('search')
    expect(engine.focusedKey()).toBe('search')
  })

  it('once the restore has landed, it takes focus (the pad giving way to the keys)', () => {
    const { page, engine, content } = start()
    engine.focus('b2')
    leave(engine, content)
    const hold = engine.hold()!
    page.changed()
    engine.release(hold, [])
    expect(engine.focusedKey()).toBe('b2')
    content().append(box())
    engine.appear('search')
    expect(engine.focusedKey()).toBe('search')
  })

  it('in a trap drawn on arrival, it takes focus, on an entry with an item saved', () => {
    const { page, engine, content } = start()
    engine.focus('b2')
    leave(engine, content)
    page.body.append(group('entry', [item('typed', 0, 0)], { 'data-focus-trap': true }))
    engine.appear('typed')
    expect(engine.focusedKey()).toBe('typed')
  })
})

describe('between two pages', () => {
  // The address is on `key`'s entry, as React Router keeps it.
  const addressOn = (key: string | undefined, idx = 1) => void ((window.history as { state: unknown }).state = { idx, key })

  it('Back waits for the new page, and is heard by it alone', () => {
    const { engine } = start()
    const heard: string[] = []
    engine.setOnBack(() => heard.push('shell'))
    const removeOld = engine.addGroup('a', { actions: { back: () => void heard.push('old page') } })
    engine.focus('a2')
    addressOn('e2')
    expect(engine.act('back', 'pad')).toBe(true)
    expect([heard, engine.focusedKey()]).toEqual([[], 'a2'])
    removeOld()
    engine.addGroup(null, { actions: { back: (source) => void heard.push(`new page, ${source}`) } })
    engine.setEntry('e2')
    engine.arrived()
    engine.arrived()
    expect(heard).toEqual(['new page, pad'])
  })

  it('a Back for a page that never came is dropped', () => {
    const { engine } = start()
    const onBack = vi.fn()
    engine.setOnBack(onBack)
    addressOn('e2')
    engine.act('back', 'key')
    addressOn('e3')
    engine.setEntry('e3')
    engine.arrived()
    expect(onBack).not.toHaveBeenCalled()
    engine.act('back', 'key')
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('moving on the page being left leaves its saved place alone', () => {
    const { engine } = start()
    addressOn('e1')
    engine.focus('a2')
    addressOn('e2')
    engine.act('left', 'pad')
    engine.act('left', 'pad')
    expect(engine.focusedKey()).toBe('home')
    expect(engine.hold()!.saved).toBe('a2')
  })

  it("the app's first entry has no key of its own in the address, and one with nothing there is never between pages", () => {
    const { engine } = start(undefined, { entry: 'default' })
    const onBack = vi.fn()
    engine.setOnBack(onBack)
    addressOn(undefined, 0)
    engine.act('back', 'pad')
    expect(onBack).toHaveBeenCalledTimes(1)
    ;(window.history as { state: unknown }).state = null
    engine.setEntry('e9')
    engine.act('back', 'pad')
    expect(onBack).toHaveBeenCalledTimes(2)
  })
})

describe('the sessionStorage mirror', () => {
  it('a reload lands where focus was, rows and all', () => {
    const { engine, page } = start()
    engine.focus('b3')
    engine.focus('a2')
    expect(JSON.parse(page.storage.get(`${STORAGE_PREFIX}e1`)!)).toMatchObject({ last: 'a2', memory: { a: 'a2', b: 'b3', content: 'a2' } })
    stop()

    const reloaded = start(undefined, { storage: page.storage })
    // Right, held since before the reload, takes nothing while the page loads.
    const hold = reloaded.engine.hold()!
    reloaded.engine.act('right', 'key', { repeat: true })
    expect(reloaded.engine.focusedKey()).toBeNull()
    reloaded.engine.release(hold, [])
    expect(reloaded.engine.focusedKey()).toBe('a2')
    reloaded.engine.act('down', 'key')
    expect(reloaded.engine.focusedKey()).toBe('b3')
  })

  it('keeps the newest 50 entries', () => {
    const { engine, page } = start()
    for (let i = 0; i < 55; i++) {
      engine.setEntry(`n${i}`)
      engine.focus(i % 2 ? 'a1' : 'a2')
    }
    expect(page.storage.size).toBe(50)
    expect(page.storage.has(`${STORAGE_PREFIX}n4`)).toBe(false)
    expect(page.storage.has(`${STORAGE_PREFIX}n5`)).toBe(true)
  })

  it('storage that refuses, or holds nonsense, only costs the reload', () => {
    const { engine } = start(undefined, { storage: new Map([[`${STORAGE_PREFIX}e1`, '{not json']]) })
    vi.stubGlobal('sessionStorage', { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } })
    expect(engine.focus('a1')).toBe(true)
    engine.setEntry('e9')
    expect(engine.focus('a2')).toBe(true)
  })

  it('what is focused in a trap is not what the page goes back to', () => {
    const { engine, page } = start()
    engine.focus('a2')
    page.body.append(group('menu', [item('play', 0, 0)], { 'data-focus-trap': true }))
    page.changed()
    expect(engine.focusedKey()).toBe('play')
    expect(JSON.parse(page.storage.get(`${STORAGE_PREFIX}e1`)!)).toMatchObject({ last: 'a2' })
  })
})

describe('the input mode', () => {
  it('follows the pad and the keys', () => {
    const { engine, page } = start()
    expect(page.html.dataset.input).toBe('pad')
    engine.act('right', 'key')
    expect([engine.mode(), page.html.dataset.input]).toEqual(['keys', 'keys'])
    engine.act('right', 'pad')
    expect(engine.mode()).toBe('pad')
  })

  it('the mouse takes over after 24 pixels with no pause, or at a press', () => {
    const { engine, page } = start()
    page.pointerMove(0, 0, 0)
    page.pointerMove(20, 0, 100)
    expect(engine.mode()).toBe('pad')
    // A pause starts the count again.
    page.pointerMove(30, 0, 600)
    page.pointerMove(50, 0, 700)
    expect(engine.mode()).toBe('pad')
    page.pointerMove(54, 0, 800)
    expect(engine.mode()).toBe('mouse')

    engine.act('up', 'pad')
    expect(engine.mode()).toBe('pad')
    page.pointerDown()
    expect(engine.mode()).toBe('mouse')
  })

  it('hovering focuses without a scroll, only in mouse mode', () => {
    const { engine, page, find } = start()
    engine.focus('a1')
    scrolled.length = 0
    page.pointerMove(0, 0, 0, find('b2'))
    expect(engine.focusedKey()).toBe('a1')
    page.pointerMove(30, 0, 50, find('b2'))
    expect(engine.focusedKey()).toBe('b2')
    expect(scrolled).toEqual([])
  })

  it('the first press after the mouse only switches', () => {
    const { engine, page, find } = start()
    const pressed = vi.fn()
    find('a1').onclick = pressed
    engine.focus('a1')
    page.pointerDown()
    expect(engine.act('right', 'pad')).toBe(true)
    expect([engine.mode(), engine.focusedKey()]).toEqual(['pad', 'a1'])
    engine.act('right', 'pad')
    expect(engine.focusedKey()).toBe('a2')

    engine.focus('a1')
    page.pointerDown()
    expect(page.key('Enter', find('a1'))).toBe(true)
    expect([engine.mode(), pressed.mock.calls.length]).toEqual(['keys', 0])
    page.key('Enter', find('a1'))
    expect(pressed).toHaveBeenCalledTimes(1)
  })
})

describe('who hears an action', () => {
  function chain(passing: string[] = []) {
    const t = start()
    const heard: string[] = []
    const says = (name: string): FocusActions<string> => ({
      play: () => {
        heard.push(name)
        return !passing.includes(name)
      },
    })
    t.engine.addItem('a1', { actions: says('item') })
    t.engine.addGroup('content', { actions: says('content') })
    t.engine.addGroup('a', { actions: says('row') })
    t.engine.addGroup('b', { actions: says('other row') })
    t.engine.addGroup(null, { actions: says('page') })
    t.engine.addGroup(null, { actions: says('newer page') })
    t.engine.focus('a1')
    return { ...t, heard }
  }

  it('the item, its groups from the inside out, then the page, the newest first; the first to take it ends it', () => {
    const all = ['item', 'row', 'content', 'newer page', 'page']
    const { engine, heard } = chain(all)
    expect(engine.act('play', 'pad')).toBe(false)
    expect(heard).toEqual(all)

    const second = chain(['item'])
    expect(second.engine.act('play', 'pad')).toBe(true)
    expect(second.heard).toEqual(['item', 'row'])
  })

  it('a trap swallows what nothing in it takes, and back closes it', () => {
    const { engine, page, heard } = chain()
    const onBack = vi.fn()
    const onClose = vi.fn()
    engine.setOnBack(onBack)
    engine.addGroup('menu', { onClose })
    const menu = group('menu', [item('open', 0, 0)], { 'data-focus-trap': true })
    page.body.append(menu)
    page.changed()
    expect(engine.act('play', 'pad')).toBe(true)
    expect(heard).toEqual([])
    engine.act('back', 'pad')
    expect([onClose.mock.calls.length, onBack.mock.calls.length]).toEqual([1, 0])
    menu.remove()
    page.changed()
    engine.act('back', 'pad')
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it("a trap with toastUndo hears a toast's action before its own, and no other of the page's; a menu over it doesn't", () => {
    const { engine, page } = start()
    const heard: string[] = []
    const says = (name: string, take = true) => ({ undo: () => (heard.push(name), take), play: () => void heard.push(`${name} plays`) })
    engine.addGroup(null, { actions: { undo: says('toast', false).undo }, isToast: true })
    engine.addGroup(null, { actions: says('page') })
    const player = { actions: { undo: says('player').undo }, toastUndo: true }
    engine.addGroup('player', player)
    page.body.append(group('player', [], { 'data-focus-trap': true }))
    page.changed()
    engine.act('undo', 'pad')
    engine.act('play', 'pad')
    expect(heard).toEqual(['toast', 'player'])

    const menu = group('menu', [item('close', 0, 0)], { 'data-focus-trap': true })
    page.body.append(menu)
    page.changed()
    expect(engine.act('undo', 'pad')).toBe(true)
    expect(heard).toEqual(['toast', 'player'])

    menu.remove()
    page.changed()
    player.toastUndo = false
    engine.act('undo', 'pad')
    expect(heard).toEqual(['toast', 'player', 'player'])
  })

  it("a toast's Undo can be pressed with no trap open, or over one with toastUndo, and listeners hear it change", () => {
    const { engine, page } = start()
    engine.focus('a1')
    const said: boolean[] = []
    engine.subscribe(() => said.push(engine.hearsToasts()))
    const open = (key: string) => {
      const trap = group(key, [item(`${key}-close`, 0, 0)], { 'data-focus-trap': true })
      page.body.append(trap)
      page.changed()
      return trap
    }
    const close = (trap: FakeElement) => {
      trap.remove()
      page.changed()
    }
    expect(engine.hearsToasts()).toBe(true)

    const dialog = open('dialog')
    expect(said.at(-1)).toBe(false)
    close(dialog)
    expect(said.at(-1)).toBe(true)

    engine.addGroup('player', { toastUndo: true })
    open('player')
    expect(said.at(-1)).toBe(true)
    const menu = open('menu')
    expect(said.at(-1)).toBe(false)
    close(menu)
    expect(said.at(-1)).toBe(true)
  })

  it('a trap with nothing to focus hears every action, and says so as it opens and as its words change', () => {
    const { engine, page } = start([])
    const player = { actions: { play: { does: 'Pause', run: vi.fn() } } }
    engine.addGroup('player', player)
    const said: (string | undefined)[] = []
    engine.subscribe(() => said.push(engine.doesNow('play')))
    page.body.append(group('player', [], { 'data-focus-trap': true }))
    page.changed()
    expect(said).toEqual(['Pause'])
    engine.act('play', 'pad')
    expect(player.actions.play.run).toHaveBeenCalledTimes(1)
    player.actions.play.does = 'Play'
    engine.handlersChanged({ group: 'player' })
    engine.handlersChanged({ group: 'elsewhere' })
    expect(said).toEqual(['Pause', 'Play'])
  })

  it('a handler goes before the default, and passing gives it back', () => {
    const { engine } = start()
    let take = true
    engine.addGroup('a', { actions: { down: () => take } })
    engine.focus('a1')
    engine.act('down', 'pad')
    expect(engine.focusedKey()).toBe('a1')
    take = false
    engine.act('down', 'pad')
    expect(engine.focusedKey()).toBe('b1')
  })

  it('a handler is told whether the pad or a key asked', () => {
    const { engine } = start()
    const run = vi.fn()
    engine.addGroup(null, { actions: { play: run, stop: { does: 'Stop', run } } })
    engine.focus('a1')
    engine.act('play', 'pad')
    engine.act('stop', 'key')
    expect(run.mock.calls).toEqual([['pad'], ['key']])
  })

  it('backTo comes after everything in the group, before the page, and passes when it leads nowhere', () => {
    const { engine, find } = start()
    const [onBack, page] = [vi.fn(), vi.fn(() => false)]
    let take = true
    engine.setOnBack(onBack)
    engine.addGroup(null, { actions: { back: page } })
    // A hook's inside the group is there before the group's own.
    engine.addGroup('b', { actions: { back: () => take } })
    engine.addGroup('b', { backTo: 'a' })
    engine.focus('a2')
    engine.focus('b3')
    engine.act('back', 'pad')
    expect(engine.focusedKey()).toBe('b3')
    take = false
    engine.act('back', 'pad')
    expect(engine.focusedKey()).toBe('a2')
    expect(page).not.toHaveBeenCalled()
    engine.act('back', 'pad')
    expect([page.mock.calls.length, onBack.mock.calls.length]).toEqual([1, 1])
    engine.focus('b1')
    find('a1').parentElement!.remove()
    engine.act('back', 'pad')
    expect(engine.focusedKey()).toBe('b1')
    expect(onBack).toHaveBeenCalledTimes(2)
  })

  it('says which groups focus is in, not those behind an open trap', () => {
    const { page, engine } = start()
    const within = () => ['rail', 'content', 'a', 'b', 'menu'].filter(engine.isWithin)
    expect(within()).toEqual([])
    engine.focus('a1')
    expect(within()).toEqual(['content', 'a'])
    page.body.append(group('menu', [item('close', 0, 0)], { 'data-focus-trap': true }))
    page.changed()
    expect(within()).toEqual(['menu'])
  })

  it('goes back for a button that says so, with the mouse in use too', () => {
    const { page, engine } = start()
    const onBack = vi.fn()
    engine.setOnBack(onBack)
    engine.focus('a1')
    page.pointerDown()
    engine.back()
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(engine.mode()).toBe('mouse')
  })

  it("select clicks the item's main part, else the item", () => {
    const { engine, find } = start()
    const heard: string[] = []
    find('a1').onclick = () => heard.push('item')
    engine.focus('a1')
    engine.act('select', 'pad')
    const main = new FakeElement('a', { 'data-focus-main': true })
    main.onclick = () => heard.push('main')
    find('a1').append(main)
    engine.act('select', 'pad')
    expect(heard).toEqual(['item', 'main', 'item'])
  })

  it('says what each action does now', () => {
    const { engine } = start()
    const run = () => {}
    engine.addItem('a1', { does: 'Open', actions: { play: { does: 'Play', run } } })
    engine.addGroup('a', { actions: { play: { does: 'Play all', run }, sort: { does: 'Sort', run } } })
    engine.addGroup(null, { actions: { search: { does: 'Search', run }, menu: run } })
    engine.focus('a1')
    expect(['select', 'play', 'sort', 'search', 'menu', 'back'].map(engine.doesNow)).toEqual(['Open', 'Play', 'Sort', 'Search', undefined, undefined])
    engine.focus('a2')
    expect(engine.doesNow('play')).toBe('Play all')
  })
})

describe('Enter and Space', () => {
  it('a held Enter presses once, whatever it lands on', () => {
    const { page, engine, find } = start()
    const first = vi.fn(() => void engine.focus('a2'))
    const second = vi.fn()
    find('a1').onclick = first
    find('a2').onclick = second
    engine.focus('a1')
    page.key('Enter', find('a1'))
    for (let i = 0; i < 3; i++) expect(page.key('Enter', find('a2'), { repeat: true })).toBe(true)
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([1, 0])
  })

  it('Space keeps its native press; its repeats are stopped', () => {
    const { page, engine, find } = start()
    engine.focus('a1')
    expect(page.key(' ', find('a1'))).toBe(false)
    expect(page.key(' ', find('a1'), { repeat: true })).toBe(true)
  })

  it('both are left alone in a text field and off the items', () => {
    const { page, engine, find } = start()
    engine.focus('a1')
    const field = new FakeElement('input')
    find('a1').append(field)
    expect(page.key('Enter', field, { repeat: true })).toBe(false)
    expect(page.key('Enter', page.body)).toBe(false)
  })
})

describe('as the page changes', () => {
  const dialog = () => group('dialog', [item('delete', 0, 0), item('cancel', 120, 0, { 'data-focus-start': true })], { 'data-focus-trap': true, 'data-focus-enter': 'first' })

  it('a trap takes focus, keeps clicks and hovers outside it from doing anything, and gives focus back', () => {
    const { page, engine, find } = start()
    const pressed = vi.fn()
    find('b1').onclick = pressed
    engine.focus('a2')
    const el = dialog()
    page.body.append(el)
    page.changed()
    expect(page.focused()).toEqual(['cancel'])
    find('b1').click()
    page.pointerDown()
    page.pointerMove(0, 0, 0, find('b1'))
    expect(pressed).not.toHaveBeenCalled()
    expect(engine.focusedKey()).toBe('cancel')
    el.remove()
    page.changed()
    expect(page.focused()).toEqual(['a2'])
  })

  it("with the trap's opener gone, focus goes to its neighbour", () => {
    const { page, engine, find } = start()
    engine.focus('a2')
    const el = dialog()
    page.body.append(el)
    page.changed()
    find('a2').remove()
    page.changed()
    el.remove()
    page.changed()
    expect(engine.focusedKey()).toBe('a3')
  })

  it('a row that empties hands focus to the next row', () => {
    const { page, engine, find } = start([railOf(), group('content', [cards('a', 0, 2), cards('b', 120)])])
    engine.focus('a1')
    find('a1').remove()
    page.changed()
    expect(engine.focusedKey()).toBe('a2')
    find('a2').remove()
    page.changed()
    expect(engine.focusedKey()).toBe('b1')
  })

  it('an item that stops being drawn is lost too', () => {
    const { engine, find } = start()
    engine.focus('a2')
    find('a2').drawn = false
    engine.check()
    expect(engine.focusedKey()).toBe('a3')
  })

  it('a request is met when its item appears, and holds a lost item meanwhile', () => {
    const { page, engine, find } = start()
    engine.focus('a2')
    const row = find('a2').parentElement!
    engine.request(['a9'])
    find('a2').remove()
    page.changed()
    expect(engine.focusedKey()).toBeNull()
    row.append(item('a9', 600, 0))
    page.changed()
    expect(engine.focusedKey()).toBe('a9')
  })

  it('a request is dropped when the user moves, and when the history entry changes', () => {
    const { page, engine, find } = start()
    const row = find('a1').parentElement!
    engine.focus('a1')
    engine.request(['a8'])
    engine.act('right', 'pad')
    row.append(item('a8', 600, 0))
    page.changed()
    expect(engine.focusedKey()).toBe('a2')

    engine.request(['a9'])
    engine.setEntry('e2')
    row.append(item('a9', 720, 0))
    page.changed()
    expect(engine.focusedKey()).toBe('a2')
  })
})

describe('the ring', () => {
  const box = (x: number) => ({ x, y: 0, width: 100, height: 50, radius: 8 })

  it('starts where it was, slows into its target and follows one that moves', () => {
    expect(glide(box(0), box(100), 0).x).toBe(0)
    expect(glide(box(0), box(100), 0.5).x).toBeCloseTo(87.5)
    expect(glide(box(0), box(300), 0.5).x).toBeCloseTo(262.5)
    expect(glide(box(0), box(100), 1)).toEqual(box(100))
  })

  it('reads its time however the build wrote it', () => {
    expect(['150ms', '.15s', ' 0.15s', '0s', '', 'soon'].map(milliseconds)).toEqual([150, 150, 150, 0, null, null])
  })
})
