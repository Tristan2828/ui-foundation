// The device's saved palette (src/lib/palettes.ts) against fake
// storage: read back only when it names a palette, kept in memory when
// storage throws, and a change from another tab replaces what this page
// held. The shell's picker in a browser is e2e/palettes.spec.ts.
import { describe, expect, it } from 'vitest'
import { readThemeCss } from '../vite/theme-css.js'
import {
  createPaletteStore,
  isLightPaletteName,
  isPaletteName,
  LIGHT_PALETTE_LABELS,
  LIGHT_PALETTES,
  PALETTE_LABELS,
  PALETTE_STORAGE_KEY,
  paletteColorScheme,
  paletteColour,
  PALETTES,
} from '../src/lib/palettes'

function fakeStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial))
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  }
}

const blocked = {
  getItem(): string | null {
    throw new DOMException('Blocked', 'SecurityError')
  },
  setItem() {
    throw new DOMException('Blocked', 'SecurityError')
  },
}

describe('createPaletteStore', () => {
  it('has no choice until one is saved, and reads back a saved palette', () => {
    expect(createPaletteStore(() => fakeStorage()).get()).toBeNull()
    const storage = fakeStorage({ [PALETTE_STORAGE_KEY]: 'graphite-green' })
    expect(createPaletteStore(() => storage).get()).toBe('graphite-green')
  })

  it('ignores a saved value that names no palette', () => {
    const storage = fakeStorage({ [PALETTE_STORAGE_KEY]: 'tangerine' })
    expect(createPaletteStore(() => storage).get()).toBeNull()
  })

  it('ignores a saved light palette: the picker never offers one', () => {
    const storage = fakeStorage({ [PALETTE_STORAGE_KEY]: 'palm-lcd' })
    expect(createPaletteStore(() => storage).get()).toBeNull()
  })

  it('saves the choice and tells its subscribers', () => {
    const storage = fakeStorage()
    const store = createPaletteStore(() => storage)
    let heard = 0
    store.subscribe(() => (heard += 1))
    store.set('graphite-amber')
    expect(storage.items.get(PALETTE_STORAGE_KEY)).toBe('graphite-amber')
    expect(store.get()).toBe('graphite-amber')
    expect(heard).toBe(1)
  })

  it('keeps the choice for the page when storage is blocked', () => {
    const store = createPaletteStore(() => blocked)
    expect(store.get()).toBeNull()
    store.set('graphite-periwinkle')
    expect(store.get()).toBe('graphite-periwinkle')
  })

  it('a change in another tab replaces what this page held', () => {
    const storage = fakeStorage()
    const store = createPaletteStore(() => storage)
    store.set('graphite-green')
    storage.items.set(PALETTE_STORAGE_KEY, 'graphite-silver')
    store.changedElsewhere()
    expect(store.get()).toBe('graphite-silver')
  })
})

describe('the palettes', () => {
  it('each has a label, and isPaletteName knows exactly the four', () => {
    expect(Object.keys(PALETTE_LABELS)).toEqual([...PALETTES])
    for (const name of PALETTES) expect(isPaletteName(name)).toBe(true)
    expect(isPaletteName('light')).toBe(false)
    expect(isPaletteName(undefined)).toBe(false)
  })

  it('the light palettes are their own list, with labels, and force light', () => {
    expect(Object.keys(LIGHT_PALETTE_LABELS)).toEqual([...LIGHT_PALETTES])
    expect(LIGHT_PALETTES).toEqual(['palm-lcd'])
    for (const name of LIGHT_PALETTES) {
      expect(isLightPaletteName(name)).toBe(true)
      expect(isPaletteName(name)).toBe(false)
      expect(paletteColorScheme(name)).toBe('light')
    }
    for (const name of PALETTES) {
      expect(isLightPaletteName(name)).toBe(false)
      expect(paletteColorScheme(name)).toBe('dark')
    }
  })

  // graphite.css maps the shared graphite greys and a main colour in two
  // blocks; each palette's own block sets that main colour, the same five
  // names, from primitives that exist. A palette missing one would show
  // .dark's grey in its place, and a misspelt primitive would paint nothing.
  const css = readThemeCss()
  // A block whose selector list starts with `selector` (the shared block
  // also matches a .dark subtree inside a palette).
  const block = (selector: string) => {
    const at = [`${selector} {`, `${selector},`].map((head) => css.indexOf(head)).filter((index) => index !== -1)
    const start = at.length > 0 ? Math.min(...at) : -1
    if (start === -1) throw new Error(`theme.css has no block for ${selector}`)
    return css.slice(start, css.indexOf('\n}', start))
  }
  const greys = block('.dark[data-palette^="graphite-"]')
  const shared = greys + css.slice(css.indexOf('.dark[data-palette^="graphite-"]', css.indexOf(greys) + greys.length)).split('\n}')[0]
  const own = (name: string) => block(`.dark[data-palette="${name}"]`)
  const tokens = (text: string) => [...text.matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1])
  const reads = (text: string) => [...text.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1])
  const declared = new Set(tokens(css))

  it('the shared blocks map the greys and the main colour, and read nothing else', () => {
    expect(tokens(shared).length).toBeGreaterThan(20)
    expect(reads(shared).filter((token) => !/^--palette-(graphite-[a-z-]+|main-[a-z-]+|success|warning|danger|done|ended|next|again)$/.test(token))).toEqual([])
    expect(reads(shared).filter((token) => token.startsWith('--palette-graphite-') && !declared.has(token))).toEqual([])
  })

  it('every palette sets the five main colour names the shared block reads, from its own primitives', () => {
    const main = [...new Set(reads(shared).filter((token) => token.startsWith('--palette-main-')))].sort()
    expect(main).toHaveLength(5)
    for (const name of PALETTES) {
      expect(tokens(own(name)).sort(), name).toEqual(main)
      const used = reads(own(name))
      expect(used.filter((token) => !declared.has(token)), name).toEqual([])
      expect(used.filter((token) => !token.startsWith(`--palette-${name}-`)), name).toEqual([])
    }
  })

  it("the shell's swatches and the settings' tiles read primitives every palette has", () => {
    for (const name of PALETTES) {
      for (const part of ['background', 'accent', 'second', 'panel', 'dim'] as const) {
        const token = /^var\((--[\w-]+)\)$/.exec(paletteColour(name, part))?.[1]
        expect(token && declared.has(token), `${name} ${part}`).toBe(true)
      }
    }
  })
})

// Palm LCD (theme.css's `[data-palette="palm-lcd"]`), the light palette:
// its block sits on :root, sets every token a dark palette's block sets
// (so nothing falls back to white or grey), plus its own glyphs and fills,
// and reads only its own primitives.
describe('the light palette', () => {
  const css = readThemeCss()
  const tokens = (text: string) => [...text.matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1])
  const block = (selector: string) => {
    const at = [`${selector} {`, `${selector},`].map((head) => css.indexOf(head)).filter((index) => index !== -1)
    const start = at.length > 0 ? Math.min(...at) : -1
    if (start === -1) throw new Error(`theme.css has no ${selector} block`)
    return css.slice(start, css.indexOf('\n}', start))
  }
  const palm = block('[data-palette="palm-lcd"]')

  it('sets every token a dark palette sets, and its own slots, heat and depth steps', () => {
    const own = tokens(palm)
    expect(tokens(block('.dark[data-palette^="graphite-"]')).filter((token) => !own.includes(token))).toEqual([])
    for (let n = 1; n <= 12; n++) {
      expect(own).toContain(`--category-${n}`)
      for (let d = 1; d <= 5; d++) expect(own).toContain(`--category-${n}-depth-${d}-foreground`)
    }
    for (let n = 1; n <= 5; n++) expect(own).toContain(`--heat-${n}-foreground`)
  })

  it('reads only declared primitives, and only its own', () => {
    const declared = new Set(tokens(css))
    const used = [...palm.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1])
    expect(used.filter((token) => !declared.has(token))).toEqual([])
    expect(used.filter((token) => token.startsWith('--palette-') && !token.startsWith('--palette-palm-lcd-'))).toEqual([])
  })

  it('has the parts pwa() reads', () => {
    for (const part of ['background', 'accent', 'on-accent']) expect(css).toMatch(new RegExp(`--palette-palm-lcd-${part}: #[0-9a-f]{6};`))
  })
})
