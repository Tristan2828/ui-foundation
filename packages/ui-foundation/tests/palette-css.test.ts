import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LIGHT_PALETTES, PALETTES, paletteFiles, resetPaletteWarnings, warnIfPaletteNotLoaded, type AppPaletteName } from '../src/lib/palettes'
import { PALETTE_FILES } from '../vite/theme-css.js'
import { customProperties, sorted } from './css-declarations'

// The palettes' CSS (design-language.md "Palettes"): core.css has none,
// each palette's files are in styles/palettes/, and styles.css
// (styles/index.css) is core.css and every palette.
const styles = (path: string) => new URL(`../styles/${path}`, import.meta.url)
const ALL: AppPaletteName[] = [...PALETTES, ...LIGHT_PALETTES]

// A palette's own names: its primitives (--palette-graphite-amber-*) and the
// selectors that name it (data-palette="graphite-amber").
const namesPalette = (key: string, palette: string) => key.includes(`--palette-${palette}-`) || key.includes(`"${palette}"`)
// A section accent's own (tests/accents.test.ts): its file is loaded apart from a palette's.
const accentOnly = (key: string) => /--palette-accent-|\[data-accent="(?!app")/.test(key)
const graphiteShared = (key: string) => /--palette-graphite-(background|panel|raised|border|strong-border|text|dim)\b|--palette-(success|warning|danger|done|ended|next|again)\b|\^="graphite-"/.test(key)

describe('styles.css', () => {
  // Generated from styles.css while every palette was in theme.css; it
  // changes only when a token does (vitest -u).
  it('declares the custom properties its snapshot holds', async () => {
    await expect(JSON.stringify(sorted(customProperties(styles('index.css'))), null, 2) + '\n').toMatchFileSnapshot('__snapshots__/styles-custom-properties.json')
  })

  it('imports core.css and every palette file, in the order the token reader folds them', () => {
    const imports = [...readFileSync(styles('index.css'), 'utf-8').matchAll(/@import "\.\/([^"]+)\.css";/g)].map((m) => m[1])
    expect(imports).toEqual(['core', ...PALETTE_FILES.map((name) => `palettes/${name}`)])
    const onDisk = readdirSync(styles('palettes/')).filter((file) => file.endsWith('.css')).map((file) => file.slice(0, -4))
    expect(onDisk.sort()).toEqual([...PALETTE_FILES].sort())
  })
})

describe('core.css', () => {
  const core = customProperties(styles('core.css'))

  it('declares no palette', () => {
    expect([...core.keys()].filter((key) => /--palette-|data-palette[\^]?="/.test(key))).toEqual([])
  })

  for (const palette of ALL) {
    it(`with ${palette}'s files gives styles.css's ${palette} and no other palette`, () => {
      const own = new Map(core)
      for (const { file } of paletteFiles(palette)) for (const [key, value] of customProperties(styles(file))) own.set(key, value)
      const others = ALL.filter((other) => other !== palette)
      const shared = palette.startsWith('graphite-')
      const expected = [...customProperties(styles('index.css'))].filter(
        ([key]) => !others.some((other) => namesPalette(key, other)) && (shared || !graphiteShared(key)) && !accentOnly(key),
      )
      expect(sorted(own)).toEqual(sorted(new Map(expected)))
    })
  }
})

describe('the package exports', () => {
  const exportsField = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8')).exports
  it('core.css and each palette file, as styles.css is', () => {
    expect(exportsField['./styles/core.css']).toEqual({ style: './styles/core.css', default: './styles/core.css' })
    expect(exportsField['./styles/palettes/*.css']).toEqual({ style: './styles/palettes/*.css', default: './styles/palettes/*.css' })
    for (const { file } of ALL.flatMap(paletteFiles)) expect(readdirSync(styles('palettes/'))).toContain(file.replace('palettes/', ''))
  })
})

describe('a palette named but not loaded', () => {
  afterEach(() => {
    resetPaletteWarnings()
    vi.restoreAllMocks()
  })
  const loaded = (palette: AppPaletteName) => {
    const set = new Set(paletteFiles(palette).map(({ declares }) => declares))
    return (property: string) => (set.has(property) ? '#123456' : '')
  }

  it('warns once, naming the files to import', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    warnIfPaletteNotLoaded('graphite-amber', () => '')
    warnIfPaletteNotLoaded('graphite-amber', () => '')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('@tristan2828/ui-foundation/styles/palettes/graphite.css')
    expect(warn.mock.calls[0][0]).toContain('@tristan2828/ui-foundation/styles/palettes/graphite-amber.css')
  })

  it('names the one file missing: a hue without the shared greys', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    warnIfPaletteNotLoaded('graphite-silver', (property) => (property === '--palette-graphite-silver-accent' ? '#c9c9c9' : ''))
    expect(warn.mock.calls[0][0]).toContain('(no palettes/graphite.css)')
  })

  it('stays quiet when the files are loaded, for every palette', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    for (const palette of ALL) warnIfPaletteNotLoaded(palette, loaded(palette))
    expect(warn).not.toHaveBeenCalled()
  })

  it("reads primitives each palette's files declare", () => {
    for (const palette of ALL) {
      for (const { file, declares } of paletteFiles(palette)) expect([...customProperties(styles(file)).keys()], file).toContain(`:root | ${declares}`)
    }
  })
})
