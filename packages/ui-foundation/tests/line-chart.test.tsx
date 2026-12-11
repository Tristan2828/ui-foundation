// LineChart: where its points, target and mark go
// (src/lib/line-chart-layout.ts), and what it renders for each state and
// for a screen reader. How it looks and its contrast are
// e2e/line-chart.spec.ts's and e2e/fixtures-visual.spec.ts's.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LineChart } from '../src/components/app/line-chart'
import { chartLayout, labelPlaces, nearestStop, seriesLayout, stackedLayout, steppedPlaces, stepStop } from '../src/lib/line-chart-layout'

const DAYS = [
  { x: '2026-10-01', y: 120 },
  { x: '2026-10-02', y: 100 },
  { x: '2026-10-05', y: 110 },
]

describe('chartLayout', () => {
  it('spaces days by their dates, first at the left, last at the right', () => {
    expect(chartLayout(DAYS).places.map((place) => place.x)).toEqual([0, 0.25, 1])
  })

  it('spaces points evenly when an x is not a day or a number', () => {
    const named = [{ x: 'Mon', y: 1 }, { x: 'Tue', y: 2 }, { x: 'Fri', y: 3 }]
    expect(chartLayout(named).places.map((place) => place.x)).toEqual([0, 0.5, 1])
  })

  it('spaces labels that only look like dates evenly, in every browser', () => {
    // Chrome reads 'Week 1' as January 2001 and 'Week 12' as December; Firefox reads neither.
    const weeks = [{ x: 'Week 1', y: 1 }, { x: 'Week 2', y: 2 }, { x: 'Week 12', y: 3 }]
    expect(chartLayout(weeks).places.map((place) => place.x)).toEqual([0, 0.5, 1])
    expect(seriesLayout([weeks]).places[0].map((place) => place.x)).toEqual([0, 0.5, 1])
    expect(stackedLayout(['Week 1', 'Week 2', 'Week 12'], [[1, 2, 3]]).across).toEqual([0, 0.5, 1])
  })

  it('spaces ISO timestamps by their time', () => {
    const times = [{ x: '2026-10-01T00:00:00Z', y: 1 }, { x: '2026-10-01T06:00:00Z', y: 2 }, { x: '2026-10-02T00:00:00Z', y: 3 }]
    expect(chartLayout(times).places.map((place) => place.x)).toEqual([0, 0.25, 1])
  })

  it('puts higher values nearer the top, with room above and below, the target included', () => {
    const layout = chartLayout(DAYS, 90)
    const [first, second] = layout.places
    expect(first.y).toBeLessThan(second.y)
    expect(layout.domain.min).toBeLessThan(90)
    expect(layout.domain.max).toBeGreaterThan(120)
    expect(layout.targetY).toBeGreaterThan(second.y)
    expect(Math.min(...layout.places.map((place) => place.y))).toBeGreaterThan(0)
  })

  it('marks the lowest, highest or latest point; the latest of equal values', () => {
    expect(chartLayout(DAYS, undefined, 'min').markIndex).toBe(1)
    expect(chartLayout(DAYS, undefined, 'max').markIndex).toBe(0)
    expect(chartLayout(DAYS, undefined, 'last').markIndex).toBe(2)
    expect(chartLayout([{ x: 1, y: 5 }, { x: 2, y: 3 }, { x: 3, y: 3 }], undefined, 'min').markIndex).toBe(2)
    expect(chartLayout(DAYS).markIndex).toBeUndefined()
  })

  it('puts one point, or equal values, mid-plot', () => {
    expect(chartLayout([{ x: '2026-10-01', y: 50 }]).places).toEqual([{ x: 0.5, y: 0.5 }])
    expect(chartLayout([{ x: 1, y: 0 }, { x: 2, y: 0 }]).places.map((place) => place.y)).toEqual([0.5, 0.5])
  })
})

describe('chartLayout with levels', () => {
  it('spans every level whatever the values, lowest level at the bottom', () => {
    const layout = chartLayout([{ x: 1, y: 3 }, { x: 2, y: 4 }], undefined, undefined, 5)
    expect(layout.domain.min).toBeLessThan(0)
    expect(layout.domain.max).toBeGreaterThan(4)
    const ys = layout.levelYs!
    expect(ys).toHaveLength(5)
    expect(ys[0]).toBeGreaterThan(ys[4])
    expect(layout.places[1].y).toBeCloseTo(ys[4])
  })

  it('has no level heights without levels', () => {
    expect(chartLayout(DAYS).levelYs).toBeUndefined()
  })

  it('steps: holds each value until the next point', () => {
    expect(steppedPlaces([{ x: 0, y: 1 }, { x: 0.5, y: 0.2 }, { x: 1, y: 0.6 }])).toEqual([
      { x: 0, y: 1 },
      { x: 0.5, y: 1 },
      { x: 0.5, y: 0.2 },
      { x: 1, y: 0.2 },
      { x: 1, y: 0.6 },
    ])
  })
})

describe('labelPlaces', () => {
  // A 96px plot whose latest value (marked, at the right edge) is at or
  // within a few points of its target.
  const near = (latest: number, target = 60, height = 96) => {
    const points = [50, 55, 52, latest].map((y, index) => ({ x: index, y }))
    const layout = chartLayout(points, target, 'last')
    return labelPlaces({ height, targetY: layout.targetY, dot: layout.places[layout.markIndex!], markBelow: false })
  }

  it('moves the target label to the left end when the latest value is at the target', () => {
    expect(near(60).target.side).toBe('left')
  })

  it('moves it when the latest value is within a few points of the target, above or under', () => {
    for (const latest of [57, 58, 59, 61, 62]) expect(near(latest).target.side).toBe('left')
  })

  it('keeps it at the right when the latest value is far from the target', () => {
    expect(near(30).target.side).toBe('right')
    expect(near(60, 60, 400).target.side).toBe('left')
    expect(near(52, 60, 400).target.side).toBe('right')
  })

  it('puts a word under its line or dot when the plot has no room above it', () => {
    const top = near(60, 60)
    // 60 is the highest value: its line is a few px from the plot's top.
    expect(top.target.below).toBe(true)
    expect(top.markBelow).toBe(true)
  })

  it('keeps the words over their lines where there is room', () => {
    const roomy = near(30, 45, 200)
    expect(roomy.target).toEqual({ side: 'right', below: false })
    expect(roomy.markBelow).toBe(false)
  })

  it('keeps the target at the right when the mark that meets it is on the left half', () => {
    expect(labelPlaces({ height: 96, targetY: 0.5, dot: { x: 0.2, y: 0.5 }, markBelow: false }).target.side).toBe('right')
  })

  it('without a target, only places the mark', () => {
    expect(labelPlaces({ height: 96, dot: { x: 1, y: 0.95 }, markBelow: true })).toEqual({
      target: { side: 'right', below: false },
      markBelow: false,
    })
  })
})

const usd = (y: number) => `$${y.toFixed(2)}`

describe('reading point by point', () => {
  const ats = [0, 0.2, 0.25, 0.9, 1]

  it('reads the stop nearest the pointer, the first of two as near', () => {
    expect(nearestStop(ats, 0)).toBe(0)
    expect(nearestStop(ats, 0.21)).toBe(1)
    expect(nearestStop(ats, 0.24)).toBe(2)
    expect(nearestStop(ats, 0.6)).toBe(3)
    expect(nearestStop(ats, 1.3)).toBe(4)
    expect(nearestStop(ats, -0.5)).toBe(0)
    expect(nearestStop([0, 0.5, 1], 0.25)).toBe(0)
  })

  it('steps by one with Left and Right, held at the ends', () => {
    expect(stepStop(2, 'ArrowRight', 5)).toBe(3)
    expect(stepStop(4, 'ArrowRight', 5)).toBe(4)
    expect(stepStop(2, 'ArrowLeft', 5)).toBe(1)
    expect(stepStop(0, 'ArrowLeft', 5)).toBe(0)
  })

  it('starts from nothing read at the first point with Right and the last with Left', () => {
    expect(stepStop(null, 'ArrowRight', 5)).toBe(0)
    expect(stepStop(null, 'ArrowLeft', 5)).toBe(4)
  })

  it('goes to the ends with Home and End, stops with Escape, and leaves other keys alone', () => {
    expect(stepStop(2, 'Home', 5)).toBe(0)
    expect(stepStop(2, 'End', 5)).toBe(4)
    expect(stepStop(2, 'Escape', 5)).toBeNull()
    expect(stepStop(2, 'Tab', 5)).toBeUndefined()
    expect(stepStop(2, 'a', 5)).toBeUndefined()
  })
})

describe('<LineChart>', () => {
  it('loading: a skeleton at its height, busy, named', () => {
    const html = renderToStaticMarkup(<LineChart label="Price over time" points={[]} isLoading height={120} />)
    expect(html).toContain('data-state="loading"')
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('height:120px')
    expect(html).toContain('Loading Price over time')
  })

  it('no points: the empty line, in a figure named by the label', () => {
    const html = renderToStaticMarkup(<LineChart label="Price over time" points={[]} />)
    expect(html).toMatch(/<figure[^>]*data-state="empty"[^>]*aria-label="Price over time"/)
    expect(html).toContain('No points yet')
  })

  it('one point: a dot and no line', () => {
    const html = renderToStaticMarkup(<LineChart label="Price" points={DAYS.slice(0, 1)} formatY={usd} />)
    expect(html).not.toContain('<polyline')
    expect(html).toContain('data-slot="line-chart-mark"')
    expect(html).toContain('One point: $120.00 on 2026-10-01')
  })

  it('the chart: a line, the target, the mark, and every value for a screen reader', () => {
    const html = renderToStaticMarkup(
      <LineChart label="Price" points={DAYS} target={{ y: 99, label: 'Buy at' }} mark="min" formatY={usd} />,
    )
    expect(html).toContain('<polyline')
    expect(html).toContain('stroke-dasharray')
    expect(html).toContain('Buy at $99.00')
    expect(html).toContain(
      'From $120.00 on 2026-10-01 to $110.00 on 2026-10-05; lowest $100.00 on 2026-10-02; highest $120.00 on 2026-10-01; Buy at $99.00',
    )
    const rows = [...html.matchAll(/<tr><th scope="row">([^<]*)<\/th><td>([^<]*)<\/td><\/tr>/g)].map((row) => [row[1], row[2]])
    expect(rows).toEqual([
      ['2026-10-01', '$120.00'],
      ['2026-10-02', '$100.00'],
      ['2026-10-05', '$110.00'],
    ])
  })

  it('is one Tab stop to read point by point, unless it is decoration or has one point', () => {
    const html = renderToStaticMarkup(<LineChart label="Price" points={DAYS} formatY={usd} />)
    expect(html.match(/data-slot="chart-reader"/g)).toHaveLength(1)
    expect(html).toMatch(/role="group" tabindex="0" aria-label="Price, point by point"/)
    expect(html).toContain('Left and Right read each point')
    expect(html).toContain('aria-live="polite"')
    expect(renderToStaticMarkup(<LineChart label="Price" points={DAYS} readable={false} />)).not.toContain('chart-reader')
    expect(renderToStaticMarkup(<LineChart label="Price" points={DAYS.slice(0, 1)} />)).not.toContain('chart-reader')
  })

  it('leaves out a point whose value is not a finite number, drawing the rest', () => {
    const points = [{ x: 1, y: 2 }, { x: 2, y: Number.POSITIVE_INFINITY }, { x: 3, y: Number.NaN }, { x: 4, y: 4 }]
    const html = renderToStaticMarkup(<LineChart label="Weight" points={points} />)
    expect(html).not.toMatch(/NaN|Infinity/)
    expect(html).toMatch(/<polyline points="0,\d[^"]* 100,\d[^"]*"/)
    const none = renderToStaticMarkup(<LineChart label="Weight" points={[{ x: 1, y: Number.NaN }]} />)
    expect(none).toContain('data-state="empty"')
  })

  it('levels: each step named on the plot, the values read by name', () => {
    const LEVELS = ['Very low', 'Low', 'Moderate', 'High']
    const html = renderToStaticMarkup(
      <LineChart
        label="Confidence over time"
        levels={LEVELS}
        points={[{ x: '2026-06-02', y: 0 }, { x: '2026-07-21', y: 2 }, { x: '2026-09-29', y: 3 }]}
        mark="last"
      />,
    )
    expect(html).toContain('data-slot="line-chart-levels"')
    expect([...html.matchAll(/data-slot="line-chart-level-rule"/g)]).toHaveLength(4)
    for (const name of LEVELS) expect(html).toContain(`>${name}</span>`)
    // Stepped: five places for three points.
    const line = html.match(/<polyline points="([^"]*)"/)![1]
    expect(line.split(' ')).toHaveLength(5)
    expect(html).toContain('From Very low on 2026-06-02 to High on 2026-09-29')
    expect(html).toContain('one of Very low, Low, Moderate, High')
    expect(html).toContain('<td>Moderate</td>')
  })
})
