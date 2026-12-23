// MultiLineChart and LineChart's projection: where several series
// go on one plot (src/lib/line-chart-layout.ts seriesLayout), and what
// each renders for a screen reader. How they look and their contrast are
// e2e/line-chart.spec.ts's and e2e/fixtures-visual.spec.ts's.
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { LineChart } from '../src/components/app/line-chart'
import { MultiLineChart } from '../src/components/app/multi-line-chart'
import { marksNear, seriesLayout } from '../src/lib/line-chart-layout'

const usd = (y: number) => `$${y}`

describe('seriesLayout', () => {
  it('shares one x range: a series that starts later starts further right', () => {
    const layout = seriesLayout([
      [
        { x: '2026-01-01', y: 1 },
        { x: '2026-01-11', y: 2 },
      ],
      [
        { x: '2026-01-06', y: 3 },
        { x: '2026-01-11', y: 4 },
      ],
    ])
    expect(layout.places[0].map((place) => place.x)).toEqual([0, 1])
    expect(layout.places[1].map((place) => place.x)).toEqual([0.5, 1])
  })

  it('shares one y range over every value and the target', () => {
    const layout = seriesLayout([[{ x: 1, y: 10 }, { x: 2, y: 20 }], [{ x: 1, y: 100 }, { x: 2, y: 50 }]], 200)
    expect(layout.domain.min).toBeLessThan(10)
    expect(layout.domain.max).toBeGreaterThan(200)
    expect(layout.places[1][0].y).toBeLessThan(layout.places[0][1].y)
    expect(layout.targetY).toBeLessThan(layout.places[1][0].y)
  })

  it('spaces named points evenly over the longest series', () => {
    const layout = seriesLayout([
      [{ x: 'a', y: 1 }, { x: 'b', y: 1 }, { x: 'c', y: 1 }],
      [{ x: 'a', y: 2 }, { x: 'b', y: 2 }],
    ])
    expect(layout.places[1].map((place) => place.x)).toEqual([0, 0.5])
  })

  it('puts one point, alone, mid-plot', () => {
    expect(seriesLayout([[{ x: '2026-01-01', y: 5 }]]).places[0]).toEqual([{ x: 0.5, y: 0.5 }])
  })

  describe('marks', () => {
    const points = [{ x: '2026-01-01', y: 1 }, { x: '2026-01-11', y: 2 }]
    const across = (marks: (string | number)[], from: { x: string | number; y: number }[] = points) => {
      const layout = seriesLayout([from], undefined, marks)
      return { points: layout.places[0].map((place) => place.x), marks: layout.marks }
    }

    it('between two points, at its own date, moving nothing', () => {
      expect(across(['2026-01-04'])).toEqual({ points: [0, 1], marks: [0.3] })
      expect(across(['2026-01-06T00:00:00Z'])).toEqual({ points: [0, 1], marks: [0.5] })
    })

    it('before the first point or after the last, the range widens to hold it', () => {
      expect(across(['2025-12-22'])).toEqual({ points: [0.5, 1], marks: [0] })
      expect(across(['2026-01-21'])).toEqual({ points: [0, 0.5], marks: [1] })
    })

    it('one point is placed by time beside marks on other days, mid-plot with one on its own', () => {
      const one = [{ x: '2026-01-06', y: 5 }]
      expect(across(['2026-01-01', '2026-01-11'], one)).toEqual({ points: [0.5], marks: [0, 1] })
      expect(across(['2026-01-11'], one)).toEqual({ points: [0], marks: [1] })
      expect(across(['2026-01-06'], one)).toEqual({ points: [0.5], marks: [0.5] })
    })

    it('numbers as well as days', () => {
      expect(across([15], [{ x: 10, y: 1 }, { x: 20, y: 1 }])).toEqual({ points: [0, 1], marks: [0.5] })
    })

    it('over named points a mark has no place, and neither has a named mark over days', () => {
      const named = [{ x: 'Week 1', y: 1 }, { x: 'Week 2', y: 1 }, { x: 'Week 3', y: 1 }]
      expect(across(['2026-01-04', 'Week 2'], named)).toEqual({ points: [0, 0.5, 1], marks: [Number.NaN, Number.NaN] })
      expect(across(['Week 2', '2026-01-06'])).toEqual({ points: [0, 1], marks: [Number.NaN, 0.5] })
    })

    it('never touches the y range, and with none the places are what they were', () => {
      const { marks, ...rest } = seriesLayout([points], 4)
      expect(marks).toEqual([])
      const wide = seriesLayout([points], 4, ['2026-01-06'])
      expect({ ...wide, marks }).toEqual({ ...rest, marks })
    })
  })
})

describe('marksNear', () => {
  it('reads the nearest, with any whose dot touches it at the width drawn', () => {
    // 0.5 and 0.52 are 10px apart at 500px wide, 20px at 1000px.
    expect(marksNear([0.1, 0.5, 0.52, 0.9], 0.6, 500, 12)).toEqual({ nearest: 2, near: [1, 2] })
    expect(marksNear([0.1, 0.5, 0.52, 0.9], 0.6, 1000, 12)).toEqual({ nearest: 2, near: [2] })
    expect(marksNear([0.4, 0.4], 0, 500, 12)).toEqual({ nearest: 0, near: [0, 1] })
    expect(marksNear([], 0.5, 500, 12)).toEqual({ nearest: -1, near: [] })
  })
})

const SERIES = [
  { label: 'Assets', tone: 'success' as const, points: [{ x: '2026-01-31', y: 100 }, { x: '2026-02-28', y: 120 }] },
  { label: 'Projected', dashed: true, points: [{ x: '2026-02-28', y: 120 }, { x: '2026-03-31', y: 150 }] },
]

describe('<MultiLineChart>', () => {
  it('loading: a skeleton at its height, busy, named', () => {
    const html = renderToStaticMarkup(<MultiLineChart label="Net worth" series={[]} isLoading height={90} />)
    expect(html).toContain('data-state="loading"')
    expect(html).toContain('height:90px')
    expect(html).toContain('Loading Net worth')
  })

  it('no points in any series: the empty line', () => {
    const html = renderToStaticMarkup(<MultiLineChart label="Net worth" series={[{ label: 'A', points: [] }]} />)
    expect(html).toMatch(/<figure[^>]*data-state="empty"[^>]*aria-label="Net worth"/)
    expect(html).toContain('No points yet')
  })

  it('leaves out a point whose value is not a finite number, drawing the rest', () => {
    const html = renderToStaticMarkup(
      <MultiLineChart label="Net worth" series={[{ label: 'A', points: [{ x: 1, y: 2 }, { x: 2, y: Number.NaN }, { x: 3, y: 4 }] }]} />,
    )
    expect(html).not.toContain('NaN')
    expect(html).toMatch(/<polyline points="0,\d[^"]* 100,\d[^"]*"/)
  })

  it("puts the target's label under its line when the plot's top leaves no room", () => {
    const at = (y: number) =>
      renderToStaticMarkup(
        <MultiLineChart label="Net worth" height={96} target={{ y, label: 'Target' }} series={[{ label: 'A', points: [{ x: 1, y: 10 }, { x: 2, y: 20 }] }]} />,
      ).match(/<span data-slot="multi-line-chart-target-label"[^>]*>/)![0]
    // Above every value, the line is at the plot's top: the label goes under it.
    expect(at(100)).toContain('data-below="true"')
    expect(at(100)).not.toContain('-translate-y-full')
    // Mid-plot, it sits over its line.
    expect(at(15)).not.toContain('data-below')
    expect(at(15)).toContain('-translate-y-full')
  })

  it('a series of one point is a dot', () => {
    const html = renderToStaticMarkup(<MultiLineChart label="Net worth" series={[{ label: 'A', points: [{ x: 1, y: 2 }] }]} />)
    expect(html).not.toContain('<polyline')
    expect(html).toContain('data-slot="multi-line-chart-dot"')
  })

  it('the chart: a line per series, dashed where asked, a legend, and a table with a column per series', () => {
    const html = renderToStaticMarkup(
      <MultiLineChart label="Net worth" series={SERIES} target={{ y: 140, label: 'Target' }} formatY={usd} />,
    )
    expect(html.match(/<polyline/g)).toHaveLength(2)
    expect(html.match(/<polyline[^>]*stroke-dasharray/g)).toHaveLength(1)
    expect(html).toContain('text-success-text')
    expect(html).toContain(
      'Assets from $100 on 2026-01-31 to $120 on 2026-02-28; Projected from $120 on 2026-02-28 to $150 on 2026-03-31; Target $140',
    )
    const rows = [...html.matchAll(/<tr><th scope="row">([^<]*)<\/th><td>([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g)].map((row) =>
      row.slice(1),
    )
    expect(rows).toEqual([
      ['2026-01-31', '$100', ''],
      ['2026-02-28', '$120', '$120'],
      ['2026-03-31', '', '$150'],
    ])
  })
})

describe('<MultiLineChart lanes>', () => {
  const POINTS = [{ label: 'Orders', points: [{ x: '2026-01-01', y: 10 }, { x: '2026-01-11', y: 20 }] }]
  const LANES = [
    {
      label: 'Prices',
      marks: [
        { x: '2026-01-09', title: 'Oak up', detail: 'By 8%' },
        { x: '2026-01-06', title: 'Pine up', to: '/prices/1' },
      ],
    },
    { label: 'Outages', shape: 'square' as const, tone: 'destructive' as const, marks: [{ x: '2026-01-21', when: 'Jan 2026', title: 'Down' }] },
    { label: 'Promotions', marks: [] },
  ]
  type Props = Partial<React.ComponentProps<typeof MultiLineChart>>
  const render = (props: Props) =>
    renderToStaticMarkup(
      <MemoryRouter>
        <MultiLineChart label="Orders" series={POINTS} {...props} />
      </MemoryRouter>,
    )
  const count = (html: string, slot: string) => html.split(`data-slot="${slot}"`).length - 1
  const table = (html: string) =>
    [...html.matchAll(/<tr><th scope="row">([^<]*)<\/th><td>([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g)].map((row) => row.slice(1))

  it('a chart without lanes has none of it', () => {
    const html = render({})
    expect(html).not.toContain('chart-lane')
    expect(html.match(/<table/g)).toHaveLength(1)
  })

  it('a row per lane, an empty one kept, each mark a named button at its date, one of them the Tab stop', () => {
    const html = render({ lanes: { rows: LANES } })
    expect(count(html, 'chart-lane')).toBe(3)
    expect(html).toContain('role="toolbar" aria-label="Orders, marks"')
    const marks = [...html.matchAll(/<button[^>]*data-slot="chart-lane-mark"[^>]*>/g)].map(([tag]) => tag)
    expect(marks.map((tag) => tag.match(/aria-label="([^"]*)"/)![1])).toEqual(['2026-01-06: Pine up', '2026-01-09: Oak up', 'Jan 2026: Down'])
    expect(marks.map((tag) => tag.match(/left:([^"]*)"/)![1])).toEqual(['25%', '40%', '100%'])
    expect(marks.map((tag) => tag.match(/tabindex="([^"]*)"/i)![1])).toEqual(['0', '-1', '-1'])
    expect(html).toContain('Click or tap a mark to read it.')
    expect(html.match(/<rect/g)).toHaveLength(1)
  })

  it("the end dates follow the widened range, in the mark's own words", () => {
    const ends = render({ lanes: { rows: LANES } }).match(/justify-between[^>]*><span>([^<]*)<\/span><span>([^<]*)<\/span>/)!
    expect(ends.slice(1)).toEqual(['2026-01-01', 'Jan 2026'])
  })

  it('a second table has every mark in date order, and no link', () => {
    const html = render({ lanes: { rows: LANES } })
    expect(html).toContain('<caption>Orders, marks</caption>')
    expect(table(html)).toEqual([
      ['2026-01-06', 'Prices', 'Pine up'],
      ['2026-01-09', 'Prices', 'Oak up: By 8%'],
      ['Jan 2026', 'Outages', 'Down'],
    ])
    expect(html).not.toContain('<a ')
  })

  it('loading: the labels over skeletons, busy, the lines drawn', () => {
    const html = render({ lanes: { rows: LANES, isLoading: true } })
    expect(html).toMatch(/data-slot="chart-lanes" data-state="loading" aria-busy="true"/)
    expect(html).toContain('Promotions')
    expect(count(html, 'skeleton')).toBe(3)
    expect(html).toContain('<polyline')
    expect(html.match(/<table/g)).toHaveLength(1)
  })

  it('an error: Try Again in their place, the lines drawn and not widened', () => {
    const html = render({ lanes: { rows: LANES, error: { kind: 'server', message: 'No log' }, onRetry: () => {} } })
    expect(html).toMatch(/data-slot="chart-lanes" data-state="error"/)
    expect(html).toContain('Try Again')
    expect(html).toMatch(/<polyline points="0,[^ ]* 100,/)
    expect(html).not.toContain('chart-lane-mark')
  })

  it('takes a query, as the chart does', () => {
    expect(render({ lanes: { rows: LANES, query: { isLoading: true } } })).toMatch(/data-slot="chart-lanes" data-state="loading"/)
  })

  it('no marks in any lane: the rows, and the empty message where a mark is read', () => {
    const rows = LANES.map((lane) => ({ ...lane, marks: [] }))
    const html = render({ lanes: { rows } })
    expect(html).toMatch(/data-slot="chart-lanes" data-state="empty"/)
    expect(count(html, 'chart-lane')).toBe(3)
    expect(html).toContain('No marks yet')
    expect(html).not.toContain('role="toolbar"')
    expect(render({ lanes: { rows, emptyMessage: 'Nothing logged' } })).toContain('Nothing logged')
  })

  it('readable={false}: a picture, no buttons and no reading line, the table kept', () => {
    const html = render({ readable: false, lanes: { rows: LANES } })
    expect(html).not.toContain('<button')
    expect(count(html, 'chart-lanes-reading')).toBe(0)
    expect(count(html, 'chart-lane-mark')).toBe(3)
    expect(table(html)).toHaveLength(3)
  })

  it('over named points a mark is left off the picture and kept in the table', () => {
    const html = render({ series: [{ label: 'Orders', points: [{ x: 'Week 1', y: 1 }, { x: 'Week 2', y: 2 }] }], lanes: { rows: LANES } })
    expect(count(html, 'chart-lane-mark')).toBe(0)
    expect(html).not.toContain('NaN')
    expect(table(html)).toHaveLength(3)
  })

  it('the lanes wait for the chart: none while it loads, fails or has no point', () => {
    const lanes = { rows: LANES }
    expect(render({ lanes, isLoading: true })).not.toContain('chart-lanes')
    expect(render({ lanes, error: { kind: 'server', message: 'No orders' } })).not.toContain('chart-lanes')
    expect(render({ lanes, series: [] })).not.toContain('chart-lanes')
  })
})

describe('<LineChart projection>', () => {
  const POINTS = [{ x: '2026-01-01', y: 10 }, { x: '2027-01-01', y: 20 }]
  const AHEAD = [{ x: '2028-01-01', y: 30 }, { x: '2029-01-01', y: 45 }]

  it('carries the line on dashed from its last point, and names where it ends', () => {
    const html = renderToStaticMarkup(
      <LineChart label="Balance" points={POINTS} projection={{ label: 'Projected', points: AHEAD }} mark="max" formatY={usd} />,
    )
    expect(html).toContain('data-slot="line-chart-projection"')
    // From the last measured point (the plot's 1/3 across) to the projection's end.
    expect(html).toMatch(/<polyline points="33\.[0-9]+,[0-9.]+ 66\.[0-9]+,[0-9.]+ 100,[0-9.]+"[^>]*stroke-dasharray="6 4"/)
    expect(html).toContain('Projected $45 on 2029-01-01')
    // The mark stays on what was measured: the highest is $20, not $45.
    expect(html).toMatch(/data-slot="line-chart-mark"[^]*>\$20</)
    expect(html).toContain('<td>$45 (Projected)</td>')
  })

  it('without a projection, nothing changes', () => {
    const html = renderToStaticMarkup(<LineChart label="Balance" points={POINTS} />)
    expect(html).not.toContain('line-chart-projection')
  })
})
