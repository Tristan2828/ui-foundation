import { describe, expect, it } from 'vitest'
import { readThemeCss } from '../vite/theme-css.js'
import { contrast, deltaE, DEUTERANOPIA, hexToLinear, linearRgb, PROTANOPIA, type Rgb, simulate } from './colour-measure'

// The ended status kind (stopped, nothing wrong) and attention (needs a
// look now) read apart by colour, not only by their icons' shapes: in
// each theme and palette theme.css declares, the two text shades are
// measured apart (CIEDE2000), also as a reader with deuteranopia or
// protanopia sees them, and ended stays apart from planned's blue for
// those readers too. Contrast is re-measured in the browser by axe and
// the glyph check (e2e/fixtures-visual.spec.ts, app-statusmark--all-kinds
// in both themes and every palette); the floors here are its 4.5:1 for
// the word on the page, a card and a raised surface. Next (a gold) and
// again (a purple) clear the same floor, and read apart from every kind
// but the one each sits close to: next from paused's amber, and again from
// planned's blue with colour-vision loss, are told apart by icon and word.
const css = readThemeCss()

// A rose and a red ten degrees of hue apart measured 14 in Graphite: they
// read as one colour beside each other. The plum clears 19 there.
const MIN_FROM_ATTENTION = 18
// Palm LCD's dark inks on its green sit closest: 6.7 with protanopia.
const MIN_FROM_PLANNED_CVD = 6
// As seen: next's nearest is attention and again's is ended.
const MIN_NEXT_AGAIN_APART = 13
const OTHERS = {
  '--status-next-text': ['--success-text', '--info-text', '--status-again-text', '--status-done-text', '--status-ended-text', '--destructive-text'],
  '--status-again-text': ['--success-text', '--info-text', '--warning-text', '--status-done-text', '--status-ended-text', '--destructive-text'],
}

function colour(value: string): Rgb {
  const v = value.trim()
  const ref = /^var\((--[\w-]+)\)$/.exec(v)
  if (ref) return colour(declared(ref[1]))
  const ok = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(v)
  if (ok) return linearRgb({ l: Number(ok[1]), c: Number(ok[2]), h: Number(ok[3]) })
  if (/^#[0-9a-f]{6}$/i.test(v)) return hexToLinear(v)
  throw new Error(`can't read ${v}`)
}

// A primitive's value: its first declaration (the primitives come first).
function declared(name: string): string {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(css)
  if (!m) throw new Error(`${name} isn't declared`)
  return m[1]
}

// The block a selector opens, as the text up to its closing brace.
function block(selector: string): string {
  const at = css.indexOf(`${selector} {`)
  if (at < 0) throw new Error(`no ${selector} block`)
  return css.slice(at, css.indexOf('\n}', at))
}

function inBlock(text: string, name: string): Rgb {
  const m = new RegExp(`\\s${name}:\\s*([^;]+);`).exec(text)
  if (!m) throw new Error(`${name} isn't set in the block`)
  return colour(m[1])
}

const THEMES: { name: string; block: string; surfaces: string[] }[] = [
  { name: 'light', block: ':root', surfaces: ['--white', '--gray-100', '--gray-200'] },
  { name: 'dark', block: '.dark', surfaces: ['--black', '--gray-950', '--gray-900'] },
  {
    name: 'graphite',
    block: '.dark[data-palette^="graphite-"],\n[data-palette^="graphite-"] .dark',
    surfaces: ['--palette-graphite-background', '--palette-graphite-panel', '--palette-graphite-raised'],
  },
  {
    name: 'palm-lcd',
    block: '[data-palette="palm-lcd"]',
    surfaces: ['--palette-palm-lcd-background', '--palette-palm-lcd-panel', '--palette-palm-lcd-raised'],
  },
]

// Palm LCD keeps :root's --info-text unless it sets its own.
function tone(theme: (typeof THEMES)[number], name: string): Rgb {
  try {
    return inBlock(block(theme.block), name)
  } catch {
    return inBlock(block(theme.name === 'graphite' ? '.dark' : ':root'), name)
  }
}

const views = [
  { name: 'as seen', see: (c: Rgb) => c },
  { name: 'deuteranopia', see: (c: Rgb) => simulate(c, DEUTERANOPIA) },
  { name: 'protanopia', see: (c: Rgb) => simulate(c, PROTANOPIA) },
]

describe('status tones: ended reads apart from attention', () => {
  for (const theme of THEMES) {
    it(`${theme.name}: ended is ${MIN_FROM_ATTENTION} or more from attention, as seen and with colour-vision loss`, () => {
      const ended = tone(theme, '--status-ended-text')
      const attention = tone(theme, '--destructive-text')
      for (const view of views) {
        const d = deltaE(view.see(ended), view.see(attention))
        expect(d, `${view.name}: ${d.toFixed(1)}`).toBeGreaterThanOrEqual(MIN_FROM_ATTENTION)
      }
    })

    it(`${theme.name}: ended stays apart from planned's blue with colour-vision loss`, () => {
      const ended = tone(theme, '--status-ended-text')
      const planned = tone(theme, '--info-text')
      for (const view of views.slice(1)) {
        const d = deltaE(view.see(ended), view.see(planned))
        expect(d, `${view.name}: ${d.toFixed(1)}`).toBeGreaterThanOrEqual(MIN_FROM_PLANNED_CVD)
      }
    })

    it(`${theme.name}: ended's word clears 4.5:1 on the page, a card and a raised surface`, () => {
      const ended = tone(theme, '--status-ended-text')
      for (const surface of theme.surfaces) {
        const ratio = contrast(ended, colour(declared(surface)))
        expect(ratio, `${surface}: ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5)
      }
    })
  }
})

describe('status tones: next and again', () => {
  for (const theme of THEMES) {
    for (const [token, others] of Object.entries(OTHERS)) {
      it(`${theme.name}: ${token} clears 4.5:1 on the page, a card and a raised surface`, () => {
        for (const surface of theme.surfaces) {
          const ratio = contrast(tone(theme, token), colour(declared(surface)))
          expect(ratio, `${surface}: ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5)
        }
      })

      it(`${theme.name}: ${token} is ${MIN_NEXT_AGAIN_APART} or more from the kinds it isn't close to`, () => {
        for (const other of others) {
          const d = deltaE(tone(theme, token), tone(theme, other))
          expect(d, `${other}: ${d.toFixed(1)}`).toBeGreaterThanOrEqual(MIN_NEXT_AGAIN_APART)
        }
      })
    }
  }

  it('keeps the picked gold and purple on dark', () => {
    const dark = block('.dark')
    expect(inBlock(dark, '--status-next-text')).toEqual(linearRgb({ l: 0.828, c: 0.189, h: 84.429 }))
    expect(inBlock(dark, '--status-again-text')).toEqual(linearRgb({ l: 0.772, c: 0.116, h: 305 }))
  })
})
