// A hand-made page for the focus engine's tests: just what
// src/tv/focus/engine.ts reads of the DOM (attributes, where an element is,
// the element tree, focus, a click, the listeners). The package has no DOM
// library; what a real browser adds is e2e/tv-focus.spec.ts's.
import { vi } from 'vitest'

type Listener = (event: never) => void
type Attributes = Record<string, string | true>

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

// `tag`, `[a]`, `[a="b"]` and several of them together, comma-separated.
function matchesOne(el: FakeElement, selector: string): boolean {
  const plain = selector.replace(/:not\([^)]*\)/g, '')
  const tag = /^\w+/.exec(plain)?.[0]
  if (tag && tag !== el.tag) return false
  return [...plain.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, name, value]) =>
    value === undefined ? el.hasAttribute(name) : el.getAttribute(name) === value,
  )
}

export class FakeElement {
  readonly children: FakeElement[] = []
  parentElement: FakeElement | null = null
  onclick: (() => void) | null = null
  private readonly attributes = new Map<string, string>()
  readonly tag: string
  rect = { left: 0, top: 0, right: 0, bottom: 0 }
  drawn = true

  constructor(tag: string, attributes: Attributes = {}, children: FakeElement[] = []) {
    this.tag = tag
    for (const [name, value] of Object.entries(attributes)) this.setAttribute(name, value === true ? '' : value)
    for (const child of children) this.append(child)
  }

  readonly dataset = new Proxy({} as Record<string, string | undefined>, {
    get: (_, name: string) => this.getAttribute(`data-${kebab(name)}`) ?? undefined,
    set: (_, name: string, value: string) => (this.setAttribute(`data-${kebab(name)}`, value), true),
    deleteProperty: (_, name: string) => (this.removeAttribute(`data-${kebab(name)}`), true),
  })

  append(child: FakeElement) {
    child.parentElement = this
    this.children.push(child)
  }
  remove() {
    const siblings = this.parentElement?.children ?? []
    siblings.splice(siblings.indexOf(this), 1)
    this.parentElement = null
  }
  getAttribute = (name: string) => this.attributes.get(name) ?? null
  hasAttribute = (name: string) => this.attributes.has(name)
  setAttribute = (name: string, value: string) => void this.attributes.set(name, value)
  removeAttribute = (name: string) => void this.attributes.delete(name)
  matches = (selector: string) => selector.split(/,\s*/).some((one) => matchesOne(this, one))
  closest(selector: string): FakeElement | null {
    return this.matches(selector) ? this : (this.parentElement?.closest(selector) ?? null)
  }
  contains = (other: FakeElement | null): boolean => other !== null && (other === this || this.contains(other.parentElement))
  querySelectorAll(selector: string): FakeElement[] {
    return this.children.flatMap((child) => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)])
  }
  querySelector = (selector: string): FakeElement | null => this.querySelectorAll(selector)[0] ?? null
  getBoundingClientRect = () => this.rect
  getClientRects = (): { left: number }[] => (this.drawn && (!this.parentElement || this.parentElement.getClientRects().length > 0) ? [this.rect] : [])
  focus = () => {
    ;(globalThis.document as unknown as { activeElement: FakeElement }).activeElement = this
  }
  click = () => {
    const event = { target: this, preventDefault: vi.fn(), stopPropagation: vi.fn() }
    listeners.click.forEach((listener) => listener(event as never))
    if (event.stopPropagation.mock.calls.length > 0) return
    for (let el: FakeElement | null = this as FakeElement; el; el = el.parentElement) el.onclick?.()
  }
}

const TYPES = ['click', 'keydown', 'keyup', 'pointermove', 'pointerdown', 'blur', 'visibilitychange', 'play', 'pause'] as const
let listeners: Record<(typeof TYPES)[number], Set<Listener>>

/** An item `key` drawn at `left`, `top`, 100 by 100. */
export function item(key: string, left: number, top: number, attributes: Attributes = {}): FakeElement {
  const el = new FakeElement('button', { 'data-focus-item': key, ...attributes })
  el.rect = { left, top, right: left + 100, bottom: top + 100 }
  return el
}

/** A group around `children`, as big as they are. */
export function group(key: string, children: FakeElement[], attributes: Attributes = {}): FakeElement {
  const el = new FakeElement('div', { 'data-focus-group': key, ...attributes }, children)
  const edge = (side: 'left' | 'top' | 'right' | 'bottom', pick: (...sides: number[]) => number) => pick(...children.map((child) => child.rect[side]))
  if (children.length > 0) el.rect = { left: edge('left', Math.min), top: edge('top', Math.min), right: edge('right', Math.max), bottom: edge('bottom', Math.max) }
  return el
}

/** Stubs the globals the engine uses around a page of `children`. `storage` is kept by the caller to outlive a page (a reload). */
export function fakePage(children: FakeElement[], storage = new Map<string, string>()) {
  listeners = Object.fromEntries(TYPES.map((type) => [type, new Set<Listener>()])) as typeof listeners
  const body = new FakeElement('body', {}, children)
  const documentElement = new FakeElement('html', {}, [body])
  const target = {
    addEventListener: (type: keyof typeof listeners, listener: Listener) => listeners[type].add(listener),
    removeEventListener: (type: keyof typeof listeners, listener: Listener) => listeners[type].delete(listener),
  }
  const observers = new Set<() => void>()
  vi.stubGlobal('Element', FakeElement)
  vi.stubGlobal('document', { ...target, body, documentElement, activeElement: body, querySelectorAll: (selector: string) => documentElement.querySelectorAll(selector) })
  vi.stubGlobal('window', { ...target, innerWidth: 1000, innerHeight: 1000, history: { state: null } })
  vi.stubGlobal(
    'MutationObserver',
    class {
      private readonly callback: () => void
      constructor(callback: () => void) {
        this.callback = callback
      }
      observe = () => void observers.add(this.callback)
      disconnect = () => void observers.delete(this.callback)
    },
  )
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
    key: (index: number) => [...storage.keys()][index] ?? null,
    get length() {
      return storage.size
    },
  })

  const pointer = (type: 'pointermove' | 'pointerdown', event: object) => listeners[type].forEach((listener) => listener(event as never))
  return {
    body,
    html: documentElement,
    storage,
    /** Tells the engine the page changed, as its MutationObserver would. */
    changed: () => observers.forEach((callback) => callback()),
    /** The focused item's key, as the page shows it. */
    focused: () => documentElement.querySelectorAll('[data-focused]').map((el) => el.dataset.focusItem),
    /** A key press on `on`; true when its default was prevented. */
    key(name: string, on: FakeElement, { repeat = false } = {}) {
      const event = { key: name, target: on, repeat, altKey: false, ctrlKey: false, metaKey: false, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() }
      listeners.keydown.forEach((listener) => listener(event as never))
      return event.preventDefault.mock.calls.length > 0
    },
    /** A key let go. */
    keyUp: (name: string) => listeners.keyup.forEach((listener) => listener({ key: name } as never)),
    /** An event the engine only hears of: the window losing focus, a video starting. */
    happens: (type: 'blur' | 'visibilitychange' | 'play' | 'pause') => listeners[type].forEach((listener) => listener({} as never)),
    pointerMove: (clientX: number, clientY: number, timeStamp: number, over: FakeElement = body) =>
      pointer('pointermove', { clientX, clientY, timeStamp, target: over }),
    pointerDown: () => pointer('pointerdown', {}),
  }
}
