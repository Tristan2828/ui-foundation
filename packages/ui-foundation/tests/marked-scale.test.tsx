// MarkedScale: its arithmetic and its markup. The labels measured in a
// browser, and axe, are e2e/marked-scale.spec.ts and
// e2e/fixtures-visual.spec.ts.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MarkedScale, type MarkedScaleMark } from '../src/components/app/marked-scale'
import { labelsToDrop, labelsToHide, marksInOrder, scaleFraction, scaleValueText } from '../src/components/app/marked-scale-layout'

const f = (value: number) => `${value}°F`
const MARKS: MarkedScaleMark[] = [
  { value: 70, label: 'Growth' },
  { value: 65, label: 'Build' },
]
const ordered = marksInOrder(MARKS, 40, 90)

describe('scaleFraction', () => {
  it('places a value between the ends and stops it at each end', () => {
    expect(scaleFraction(65, 40, 90)).toBe(0.5)
    expect(scaleFraction(20, 40, 90)).toBe(0)
    expect(scaleFraction(120, 40, 90)).toBe(1)
    expect(scaleFraction(5, 10, 10)).toBe(0)
  })
})

describe('marksInOrder', () => {
  it('sorts the marks lowest first and leaves out any off the scale', () => {
    expect(ordered.map((mark) => mark.value)).toEqual([65, 70])
    expect(marksInOrder([...MARKS, { value: 95, label: 'Off' }], 40, 90)).toHaveLength(2)
  })
})

describe('scaleValueText', () => {
  it('names the marks either side', () => {
    expect(scaleValueText(66, ordered, f)).toBe('66°F, between 65°F Build and 70°F Growth')
  })
  it('names the mark it sits on, and the nearest past either end', () => {
    expect(scaleValueText(65, ordered, f)).toBe('65°F, at 65°F Build')
    expect(scaleValueText(50, ordered, f)).toBe('50°F, below 65°F Build')
    expect(scaleValueText(80, ordered, f)).toBe('80°F, above 70°F Growth')
  })
  it('is the value alone with no marks', () => {
    expect(scaleValueText(66, [], f)).toBe('66°F')
  })
})

describe('labelsToDrop', () => {
  it('keeps labels that have room', () => {
    expect(labelsToDrop([{ fraction: 0.2, width: 60 }, { fraction: 0.8, width: 60 }], 600)).toEqual([false, false])
  })
  it('drops both of two labels that would collide, and leaves the others', () => {
    const labels = [
      { fraction: 0.1, width: 80 },
      { fraction: 0.15, width: 80 },
      { fraction: 0.6, width: 80 },
    ]
    expect(labelsToDrop(labels, 600)).toEqual([true, true, false])
  })
  it('keeps the end labels inside the box: the first and last never collide with an edge', () => {
    // At 0 the label starts at 0; at 1 it ends at the box's right edge.
    expect(labelsToDrop([{ fraction: 0, width: 200 }, { fraction: 1, width: 200 }], 500)).toEqual([false, false])
    expect(labelsToDrop([{ fraction: 0, width: 260 }, { fraction: 1, width: 260 }], 500)).toEqual([true, true])
  })
  it('drops every label under 480px', () => {
    expect(labelsToDrop([{ fraction: 0.2, width: 10 }, { fraction: 0.8, width: 10 }], 479)).toEqual([true, true])
    expect(labelsToDrop([{ fraction: 0.2, width: 10 }, { fraction: 0.8, width: 10 }], 480)).toEqual([false, false])
  })
})

describe('labelsToHide', () => {
  it('leaves out a value that would still overlap the one kept before it, never the first', () => {
    const values = [
      { fraction: 0.1, width: 30 },
      { fraction: 0.12, width: 30 },
      { fraction: 0.14, width: 30 },
      { fraction: 0.5, width: 30 },
    ]
    expect(labelsToHide(values, 300)).toEqual([false, true, true, false])
    expect(labelsToHide(values, 2000)).toEqual([false, false, false, false])
  })
})

describe('MarkedScale', () => {
  const html = renderToStaticMarkup(
    <MarkedScale label="Soil" min={40} max={90} value={66} band={{ low: 60, high: 75 }} marks={MARKS} format={f} />,
  )

  it('is a named meter with its range, value and the marks either side in words', () => {
    expect(html).toContain('role="meter"')
    expect(html).toContain('aria-valuemin="40"')
    expect(html).toContain('aria-valuemax="90"')
    expect(html).toContain('aria-valuenow="66"')
    expect(html).toContain('aria-valuetext="66°F, between 65°F Build and 70°F Growth"')
    expect(html).toContain('aria-label="Soil"')
  })

  it('draws a track, a band, a pin and a tick and label per mark, all hidden from a screen reader', () => {
    expect(html).toContain('data-slot="marked-scale-track"')
    expect(html).toContain('data-slot="marked-scale-band"')
    expect(html).toContain('data-slot="marked-scale-pin"')
    expect(html.split('data-slot="marked-scale-tick"').length - 1).toBe(2)
    expect(html.split('data-slot="marked-scale-label"').length - 1).toBe(2)
    expect(html).toMatch(/role="meter"[^>]*><div aria-hidden="true">/)
  })

  it('uses semantic tokens only', () => {
    expect(html).toContain('bg-muted')
    expect(html).toContain('border-primary')
    expect(html).toContain('bg-foreground')
    expect(html).toContain('bg-muted-foreground')
    expect(html).not.toMatch(/(bg|text|border)-(red|blue|green|gray|slate|zinc|neutral)-\d/)
    expect(html).not.toMatch(/#[0-9a-f]{3,6}\b/i)
  })

  it('lists the marks and the band, out of sight, beside the meter (a meter reads no children)', () => {
    expect(html).toContain(
      '<ul data-slot="marked-scale-marks" aria-label="Soil, marks" class="sr-only"><li>65°F Build</li><li>70°F Growth</li><li>Band: 60°F to 75°F</li></ul>',
    )
    // The list follows the meter's box, never inside it.
    expect(html.indexOf('<ul')).toBeGreaterThan(html.lastIndexOf('data-slot="marked-scale-label"'))
  })

  it('puts the value over the pin and each mark under its tick, kept inside the box', () => {
    // 66 on 40…90 is 52%: left 52%, shifted left by 52% of its own width.
    expect(html).toMatch(/left:52%;transform:translateX\(-52%\)">66°F<\/span>/)
    expect(html).toContain('>Build</span>')
  })

  it('stops the pin at an end and keeps the value in words', () => {
    const past = renderToStaticMarkup(<MarkedScale label="Soil" min={40} max={90} value={95} marks={MARKS} format={f} />)
    expect(past).toContain('aria-valuenow="90"')
    expect(past).toContain('aria-valuetext="95°F, above 70°F Growth"')
    expect(past).toMatch(/data-slot="marked-scale-pin"[^>]*style="left:100%;transform:translateX\(-100%\)"/)
  })

  it('with no value draws no pin and is an image named with its empty words', () => {
    const empty = renderToStaticMarkup(<MarkedScale label="Soil" min={40} max={90} value={null} marks={MARKS} format={f} />)
    expect(empty).not.toContain('role="meter"')
    expect(empty).toContain('role="img"')
    expect(empty).toContain('aria-label="Soil: No value"')
    expect(empty).not.toContain('marked-scale-pin')
    expect(empty).not.toContain('aria-valuenow')
  })

  it('with no marks or band has no list, and formats with the locale by default', () => {
    const plain = renderToStaticMarkup(<MarkedScale label="Count" min={0} max={2000} value={1500} />)
    expect(plain).not.toContain('<ul')
    expect(plain).not.toContain('marked-scale-tick')
    expect(plain).toContain(`aria-valuetext="${(1500).toLocaleString()}"`)
  })
})
