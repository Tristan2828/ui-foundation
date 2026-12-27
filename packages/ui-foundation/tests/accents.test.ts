// Section accents (src/lib/accents.ts, styles/palettes/accent-*.css): which
// page's accent shows, the missing-file warning, and the colours each
// accent sets, measured on the graphite greys. What wears them on screen is
// e2e/tv-accent.spec.ts.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Accent } from '../src/components/app/accent'
import { ACCENTS, accentFile, createPageAccents, resetAccentWarnings, warnIfAccentNotLoaded, type AccentName } from '../src/lib/accents'
import { contrast, hexToLinear } from './colour-measure'
import { customProperties } from './css-declarations'

const styles = (path: string) => new URL(`../styles/${path}`, import.meta.url)

describe('the accent a page shows', () => {
  function pages() {
    const shown: (AccentName | null)[] = []
    const accents = createPageAccents((accent) => {
      if (shown.at(-1) !== accent) shown.push(accent)
    })
    const page = () => {
      const order = accents.nextOrder()
      return (accent: 'red' | 'app') => accents.name(order, accent)
    }
    return { shown, page, settled: () => new Promise<void>((done) => queueMicrotask(done)) }
  }

  it('is the page’s while it is there, and goes with it', async () => {
    const { shown, page, settled } = pages()
    const leave = page()('red')
    expect(shown).toEqual(['red'])
    leave()
    await settled()
    expect(shown).toEqual(['red', null])
  })

  it('is the newest page’s when two overlap, and the old one’s late leaving changes nothing', async () => {
    const { shown, page, settled } = pages()
    const leaveOld = page()('app')
    page()('red')
    leaveOld()
    await settled()
    expect(shown).toEqual([null, 'red'])
  })

  it('never passes through none between two pages of one accent, whichever goes first', async () => {
    const { shown, page, settled } = pages()
    const leave = page()('red')
    leave()
    const leaveNext = page()('red')
    await settled()
    expect(shown).toEqual(['red'])
    leaveNext()
    await settled()
    expect(shown).toEqual(['red', null])
  })

  it('is a page’s over its layout’s, though the layout names its own last', async () => {
    const { shown, page, settled } = pages()
    // Rendered layout first, then the page; effects run the other way round.
    const layout = page()
    const inner = page()
    const leaveInner = inner('app')
    layout('red')
    expect(shown).toEqual([null])
    leaveInner()
    await settled()
    expect(shown).toEqual([null, 'red'])
  })
})

describe('<Accent>', () => {
  it('names its accent on its own element, or on the one it is given', () => {
    expect(renderToStaticMarkup(createElement(Accent, { accent: 'red', className: 'p-2' }, 'x'))).toBe('<div data-accent="red" class="p-2">x</div>')
    expect(renderToStaticMarkup(createElement(Accent, { accent: 'app', render: createElement('span') }, 'x'))).toBe('<span data-accent="app">x</span>')
  })
})

describe('an accent whose file is not loaded', () => {
  afterEach(() => {
    resetAccentWarnings()
    vi.restoreAllMocks()
  })

  it('warns once, naming the file', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    warnIfAccentNotLoaded('red', () => '')
    warnIfAccentNotLoaded('red', () => '')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('@tristan2828/ui-foundation/styles/palettes/accent-red.css')
  })

  it('stays quiet when it is, reading a primitive the file declares', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    for (const accent of ACCENTS) {
      const { file, declares } = accentFile(accent)
      const declared = customProperties(styles(file))
      warnIfAccentNotLoaded(accent, (property) => declared.get(`:root | ${property}`) ?? '')
      expect(declared.has(`:root | ${declares}`), file).toBe(true)
    }
    expect(warn).not.toHaveBeenCalled()
  })
})

describe.each(ACCENTS)('the %s accent’s colours', (accent) => {
  const greys = customProperties(styles('palettes/graphite.css'))
  const own = customProperties(styles(accentFile(accent).file))
  const grey = (name: string) => hexToLinear(greys.get(`:root | --palette-graphite-${name}`)!)
  const part = (name: string) => hexToLinear(own.get(`:root | --palette-accent-${accent}-${name}`)!)

  it('pass where the palettes use them', () => {
    expect(contrast(part('on-accent'), part('accent'))).toBeGreaterThanOrEqual(4.5)
    for (const surface of ['background', 'panel']) {
      expect(contrast(part('accent'), grey(surface)), `the ring on ${surface}`).toBeGreaterThanOrEqual(3)
      expect(contrast(part('second'), grey(surface)), `the second colour on ${surface}`).toBeGreaterThanOrEqual(4.5)
    }
    for (const surface of ['background', 'panel', 'raised']) {
      expect(contrast(part('accent-light'), grey(surface)), `a link on ${surface}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('names the five main colours a palette does, and the delete buttons', () => {
    const named = [...own.keys()].filter((key) => key.startsWith('.dark')).map((key) => key.split(' | ')[1])
    const amber = [...customProperties(styles('palettes/graphite-amber.css')).keys()].filter((key) => key.startsWith('.dark')).map((key) => key.split(' | ')[1])
    expect(named.sort()).toEqual([...amber, '--destructive-fill', '--destructive-fill-foreground'].sort())
  })
})

describe('the tokens made from the main colour', () => {
  it('are all declared again where an accent is', () => {
    const all = customProperties(styles('index.css'))
    const again = new Set([...all.keys()].filter((key) => /\[data-accent\]( \||,)/.test(key)).map((key) => key.split(' | ')[1]))
    // What reads the main colour, then what reads those, on <html>.
    const made = new Set<string>()
    const reads = (value: string) => [...value.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1])
    for (let size = -1; size !== made.size; ) {
      size = made.size
      for (const [key, value] of all) {
        const [where, token] = key.split(' | ')
        if (!/^(:root|\.dark)(,|$|\[data-palette\^)/.test(where) || token.startsWith('--palette-')) continue
        if (reads(value).some((read) => read.startsWith('--palette-main-') || made.has(read))) made.add(token)
      }
    }
    expect(made.size).toBeGreaterThan(15)
    expect([...made].filter((token) => !again.has(token))).toEqual([])
  })
})
