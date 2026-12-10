import type { Meta, StoryObj } from '@/fixtures/types'
import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { cn } from 'cn'
import { LineChart, type LineChartPoint } from '@/components/app/line-chart'
import { MultiLineChart, type ChartSeries, type ChartTone } from '@/components/app/multi-line-chart'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { chartLayout, seriesLayout } from '@/lib/line-chart-layout'
import { formatPlainDate } from '@/lib/plain-date'

// Options for #576, reading a value off a chart by pointer, touch or keys
// (docs/options/576.md). Each option is the same behaviour: a rule at the
// nearest point, a dot on each line there, the chart's own mark put away
// while reading, Left/Right/Home/End on the chart's one Tab stop, Escape
// or leaving to put it back, a polite announcement. What differs is where
// the readout sits: 1 on a plate beside the point, 2 in a strip over the
// plot that follows the rule, 3 in a fixed line above the chart that
// shows the latest value until a point is read. Drawn over the shipped
// LineChart and MultiLineChart from their own layout; a look to pick, not
// the feature.
const meta: Meta = {
  title: 'Options/576',
  parameters: { controls: { disable: true } },
}

export default meta

const cents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const usd = (y: number) => cents.format(y)
const usd0 = (y: number) => dollars.format(y)
const day = (x: LineChartPoint['x']) => formatPlainDate(String(x), { month: 'short', day: 'numeric' })
const month = (x: LineChartPoint['x']) =>
  new Date(`${String(x)}T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })

// The LineChart fixture's prices: a standing desk checked most days.
const PRICES: LineChartPoint[] = [
  { x: '2026-10-01', y: 129.99 },
  { x: '2026-10-02', y: 129.99 },
  { x: '2026-10-03', y: 124.5 },
  { x: '2026-10-04', y: 119 },
  { x: '2026-10-08', y: 109.99 },
  { x: '2026-10-09', y: 104.25 },
  { x: '2026-10-10', y: 112 },
  { x: '2026-10-12', y: 101.5 },
  { x: '2026-10-14', y: 99.99 },
  { x: '2026-10-16', y: 106 },
  { x: '2026-10-20', y: 105 },
]
const TARGET = { y: 99, label: 'Buy at' }

const MONTHS = ['2026-04-30', '2026-05-31', '2026-06-30', '2026-07-31', '2026-08-31', '2026-09-30']
const NET_WORTH: ChartSeries[] = [
  { label: 'Assets', tone: 'success', points: MONTHS.map((x, i) => ({ x, y: 182000 + i * 3100 + (i === 3 ? -4200 : 0) })) },
  { label: 'Owed', tone: 'destructive', points: MONTHS.map((x, i) => ({ x, y: 64000 - i * 900 })) },
  { label: 'Net worth', tone: 'info', points: MONTHS.map((x, i) => ({ x, y: 118000 + i * 4000 + (i === 3 ? -3300 : 0) })) },
]

const DOT: Record<ChartTone, string> = {
  info: 'bg-info-text',
  success: 'bg-success-text',
  warning: 'bg-warning-text',
  destructive: 'bg-destructive-text',
  muted: 'bg-muted-foreground',
}

type Place = 'beside' | 'strip' | 'header'

// What the reading knows: each point's x along the plot (0…1), its label,
// and per series its height on the plot (0…1, from the top) and value.
type Reading = {
  label: string
  xs: number[]
  xLabels: string[]
  series: { label: string; tone: ChartTone; ys: number[]; values: number[] }[]
  formatY: (y: number) => string
  height: number
}

const percent = (fraction: number) => `${fraction * 100}%`
// The strip over the plot (option 2): room for one line of caption.
const STRIP = '1.75rem'

function Swatch({ tone }: { tone: ChartTone }) {
  return <span aria-hidden="true" className={cn('inline-block size-2 shrink-0 rounded-full', DOT[tone])} />
}

// The values at one x, each series on its own line when there are several.
function Values({ reading, index, inline }: { reading: Reading; index: number; inline?: boolean }) {
  if (reading.series.length === 1) {
    return <span className="font-medium text-foreground">{reading.formatY(reading.series[0].values[index])}</span>
  }
  return (
    <span className={cn('flex', inline ? 'items-center gap-3' : 'flex-col gap-0.5')}>
      {reading.series.map((one) => (
        <span key={one.label} className="flex items-center gap-1.5">
          <Swatch tone={one.tone} />
          <span className="text-muted-foreground">{one.label}</span>
          <span className={cn('font-medium text-foreground', !inline && 'ml-auto pl-3')}>
            {reading.formatY(one.values[index])}
          </span>
        </span>
      ))}
    </span>
  )
}

function Readable({
  reading,
  place,
  latest,
  children,
}: {
  reading: Reading
  place: Place
  /** The fixed line's value while nothing is read (option 3): the latest. */
  latest: number
  children: ReactNode
}) {
  const [index, setIndex] = useState<number | null>(null)
  const last = reading.xs.length - 1
  const nearest = (fraction: number) =>
    reading.xs.reduce((best, x, i) => (Math.abs(x - fraction) < Math.abs(reading.xs[best] - fraction) ? i : best), 0)
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    setIndex(nearest((event.clientX - box.left) / box.width))
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, () => number | null> = {
      ArrowLeft: () => Math.max(0, (index ?? last + 1) - 1),
      ArrowRight: () => Math.min(last, (index ?? -1) + 1),
      Home: () => 0,
      End: () => last,
      Escape: () => null,
    }
    if (!(event.key in step)) return
    event.preventDefault()
    setIndex(step[event.key]())
  }
  const active = index !== null
  const x = active ? reading.xs[index] : 0
  const ys = active ? reading.series.map((one) => one.ys[index]) : []
  const announce = active
    ? `${reading.xLabels[index]}: ${reading.series.map((one) => `${reading.series.length > 1 ? `${one.label} ` : ''}${reading.formatY(one.values[index])}`).join(', ')}`
    : ''
  // Words near the right edge go to the point's left.
  const flip = x > 0.6
  const shown = index ?? latest

  return (
    <div className="flex flex-col gap-3">
      {place === 'header' && (
        <div data-slot="chart-readout" data-place="header" className="flex flex-col gap-0.5">
          <span className="type-caption text-muted-foreground tabular-nums">
            {active ? reading.xLabels[shown] : `Latest, ${reading.xLabels[shown]}`}
          </span>
          {reading.series.length === 1 ? (
            <span className="type-numeric text-foreground">{reading.formatY(reading.series[0].values[shown])}</span>
          ) : (
            <span className="type-body tabular-nums">
              <Values reading={reading} index={shown} inline />
            </span>
          )}
        </div>
      )}
      <div
        className={cn(
          'relative',
          active && '[&_[data-slot=line-chart-mark-label]]:invisible [&_[data-slot=line-chart-mark]]:invisible',
        )}
        style={place === 'strip' ? { paddingTop: STRIP } : undefined}
      >
        {children}
        <div
          role="application"
          tabIndex={0}
          aria-label={`${reading.label}: Left and Right read each point`}
          data-slot="chart-reader"
          data-xs={reading.xs.join(',')}
          className="absolute inset-x-0 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          style={{ top: place === 'strip' ? STRIP : 0, height: reading.height, touchAction: 'pan-y' }}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={(event) => event.pointerType === 'mouse' && setIndex(null)}
          onKeyDown={onKeyDown}
          onBlur={() => setIndex(null)}
        >
          {active && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <span
                data-slot="chart-rule"
                className="absolute bottom-0 w-px -translate-x-1/2 bg-muted-foreground"
                style={{ left: percent(x), top: place === 'strip' ? `calc(-1 * ${STRIP})` : 0 }}
              />
              {reading.series.map((one, s) => (
                <span
                  key={one.label}
                  className={cn(
                    'absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card',
                    DOT[one.tone],
                  )}
                  style={{ left: percent(x), top: percent(ys[s]) }}
                />
              ))}
              {place === 'beside' && (
                <span
                  data-slot="chart-readout"
                  data-place="beside"
                  className={cn(
                    'absolute flex -translate-y-1/2 flex-col gap-0.5 rounded-md bg-card px-2 py-1.5 type-caption whitespace-nowrap tabular-nums',
                    'shadow-(--card-shadow) ring-1 ring-border',
                    flip ? '-ml-3 -translate-x-full' : 'ml-3',
                  )}
                  style={{
                    left: percent(x),
                    top: percent(Math.min(0.7, Math.max(0.3, ys.reduce((a, b) => a + b, 0) / ys.length))),
                  }}
                >
                  <span className="text-muted-foreground">{reading.xLabels[index]}</span>
                  <Values reading={reading} index={index} />
                </span>
              )}
              {place === 'strip' && (
                <span
                  data-slot="chart-readout"
                  data-place="strip"
                  className={cn(
                    'absolute flex items-center gap-2 rounded-sm bg-card px-1 type-caption whitespace-nowrap tabular-nums',
                    x < 0.2 ? '' : x > 0.8 ? '-translate-x-full' : '-translate-x-1/2',
                  )}
                  style={{ left: percent(x), top: `calc(-1 * ${STRIP})` }}
                >
                  <span className="text-muted-foreground">{reading.xLabels[index]}</span>
                  <Values reading={reading} index={index} inline />
                </span>
              )}
            </div>
          )}
        </div>
        <span aria-live="polite" className="sr-only">
          {announce}
        </span>
      </div>
    </div>
  )
}

const HEIGHT = 160

function priceReading(): Reading {
  const layout = chartLayout(PRICES, TARGET.y)
  return {
    label: 'Price over time',
    xs: layout.places.map((place) => place.x),
    xLabels: PRICES.map((point) => day(point.x)),
    series: [{ label: 'Price', tone: 'info', ys: layout.places.map((place) => place.y), values: PRICES.map((point) => point.y) }],
    formatY: usd,
    height: HEIGHT,
  }
}

function netWorthReading(): Reading {
  const layout = seriesLayout(NET_WORTH.map((one) => one.points))
  return {
    label: 'Net worth over time',
    xs: layout.places[0].map((place) => place.x),
    xLabels: MONTHS.map((x) => month(x)),
    series: NET_WORTH.map((one, s) => ({
      label: one.label,
      tone: one.tone ?? 'info',
      ys: layout.places[s].map((place) => place.y),
      values: one.points.map((point) => point.y),
    })),
    formatY: usd0,
    height: HEIGHT,
  }
}

function OnCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="w-full min-w-0">
      <CardHeader>
        <h2 className="type-section-title text-foreground">{title}</h2>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function Charts({ place }: { place: Place }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <OnCard title="Price">
        <Readable reading={priceReading()} place={place} latest={PRICES.length - 1}>
          <LineChart
            label="Price over time"
            points={PRICES}
            target={TARGET}
            mark="min"
            formatY={usd}
            formatX={day}
            height={HEIGHT}
          />
        </Readable>
      </OnCard>
      <OnCard title="Net worth">
        <Readable reading={netWorthReading()} place={place} latest={MONTHS.length - 1}>
          <MultiLineChart label="Net worth over time" series={NET_WORTH} formatY={usd0} formatX={month} height={HEIGHT} />
        </Readable>
      </OnCard>
    </div>
  )
}

export const Option1Beside: StoryObj = {
  name: '1. A plate beside the point',
  render: () => <Charts place="beside" />,
}

export const Option2Strip: StoryObj = {
  name: '2. A strip over the plot that follows the rule',
  render: () => <Charts place="strip" />,
}

export const Option3Header: StoryObj = {
  name: '3. A fixed line above the chart',
  render: () => <Charts place="header" />,
}
