import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, deltaE, hexToLinear, linearRgb, type Rgb } from './colour-measure'

// The chart series tokens (--chart-1 to --chart-5) under each graphite
// palette, measured from the values theme.css declares (design-language.md
// "Palettes", "Chart series under Silver"). Silver's main colour is
// neutral, so its series are the categorical slots: each clears 3:1 on a
// card and none is a grey. The other palettes keep their main colour's
// steps.
const css = readFileSync(new URL('../styles/theme.css', import.meta.url), 'utf-8').replaceAll('\r\n', '\n')

// Every block whose selector list names one of `selectors`, in file order,
// so a later declaration wins as it does in the browser.
function declarations(selectors: string[]): Map<string, string> {
  const values = new Map<string, string>()
  for (const m of css.matchAll(/^((?:[^\s/*{}][^{}\n]*,\n)*[^\s/*{}][^{}\n]*) \{\n([\s\S]*?)^\}/gm)) {
    const list = m[1].split(',').map((one) => one.trim())
    if (!list.some((one) => selectors.includes(one))) continue
    for (const d of m[2].matchAll(/^ {2}(--[\w-]+): ([^;]+);/gm)) values.set(d[1], d[2])
  }
  return values
}

function resolve(token: string, values: Map<string, string>): Rgb {
  const value = values.get(token)
  if (value === undefined) throw new Error(`${token} is not declared`)
  const ref = value.match(/^var\((--[\w-]+)\)$/)
  if (ref) return resolve(ref[1], values)
  const hex = value.match(/^#[0-9a-f]{6}$/)
  if (hex) return hexToLinear(hex[0])
  const lch = value.match(/^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/)
  if (lch) return linearRgb({ l: Number(lch[1]), c: Number(lch[2]), h: Number(lch[3]) })
  throw new Error(`${token} is ${value}, not a solid colour`)
}

const SERIES = [1, 2, 3, 4, 5].map((n) => `--chart-${n}`)
const PALETTES = ['periwinkle', 'amber', 'silver', 'green']

// A palette's tokens on <html> (`.dark[data-palette=…]`) and on a subtree
// that turns dark itself (`[data-palette=…] .dark`).
const placesOf = (palette: string) => [
  [':root', '.dark', '.dark[data-palette^="graphite-"]', `.dark[data-palette="graphite-${palette}"]`],
  [':root', '.dark', '[data-palette^="graphite-"] .dark', `.dark[data-palette="graphite-${palette}"]`, `[data-palette="graphite-${palette}"] .dark`],
]

describe('chart series under the graphite palettes', () => {
  for (const [where, selectors] of placesOf('silver').entries()) {
    const values = declarations(selectors)
    const card = resolve('--card', values)
    const grey = resolve('--border', values)
    it(`Silver's series are the categorical slots, each 3:1 or more on a card (${where === 0 ? 'page' : 'dark subtree'})`, () => {
      SERIES.forEach((token, index) => {
        expect(values.get(token)).toBe(`var(--category-${index + 1})`)
        expect(contrast(resolve(token, values), card)).toBeGreaterThanOrEqual(3)
        // Not a grey: well apart from the border grey's hue-less colour.
        expect(deltaE(resolve(token, values), grey)).toBeGreaterThan(20)
      })
    })
  }

  for (const palette of PALETTES.filter((one) => one !== 'silver')) {
    it(`${palette} keeps its main colour's steps`, () => {
      const values = declarations(placesOf(palette)[0])
      expect(SERIES.map((token) => values.get(token))).toEqual([
        'var(--palette-main-accent-light)',
        'var(--palette-main-accent)',
        'var(--palette-main-accent-deep)',
        'var(--palette-main-second)',
        'var(--palette-graphite-border)',
      ])
    })
  }
})
