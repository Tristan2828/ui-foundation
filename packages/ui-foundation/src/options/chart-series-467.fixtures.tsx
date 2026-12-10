import type { Meta, StoryObj } from '@/fixtures/types'
import type { CSSProperties } from 'react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { ColourOptionFrame } from './colour-option-frame'

// Options page for #467: under Graphite and Silver the five chart series
// tokens (--chart-1 to --chart-5) come from the neutral main colour, so
// they're five greys. The package's own charts draw in text tones and
// don't read them; an app's chart (a chart library given var(--chart-1)
// and on) does. Each option draws the same two charts from the tokens:
// four months of spending by category as grouped bars, and December as
// one stacked bar, where neighbouring series touch. An option sets the
// tokens on the page; option 1 leaves them as they ship. Open with
// `&palette=graphite-silver`; `data-measure` marks the swatches
// docs/options/467.md's contrast figures were read from.
const meta: Meta = {
  title: 'Options/467',
  parameters: { controls: { disable: true } },
}

export default meta

const SERIES = ['Groceries', 'Transport', 'Eating out', 'Utilities', 'Fun'] as const
const FILL = ['fill-chart-1', 'fill-chart-2', 'fill-chart-3', 'fill-chart-4', 'fill-chart-5']
const SWATCH = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5']

const MONTHS: { month: string; values: number[] }[] = [
  { month: 'Sep', values: [412, 186, 140, 228, 95] },
  { month: 'Oct', values: [438, 172, 205, 241, 60] },
  { month: 'Nov', values: [395, 190, 168, 262, 130] },
  { month: 'Dec', values: [460, 158, 236, 284, 210] },
]
const MAX = 500

const tokens = (values: string[]) =>
  Object.fromEntries(values.map((value, index) => [`--chart-${index + 1}`, value])) as CSSProperties

const STYLES: Record<1 | 2 | 3 | 4, CSSProperties | undefined> = {
  1: undefined,
  2: tokens(['var(--category-1)', 'var(--category-2)', 'var(--category-3)', 'var(--category-4)', 'var(--category-5)']),
  3: tokens(['var(--info-text)', 'var(--success-text)', 'var(--warning-text)', 'var(--destructive-text)', 'var(--status-ended-text)']),
  4: tokens(['var(--primary-text)', 'var(--category-1)', 'var(--category-2)', 'var(--category-3)', 'var(--category-4)']),
}

function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Series">
      {SERIES.map((name, index) => (
        <li key={name} className="flex items-center gap-1.5 type-caption text-foreground">
          <span aria-hidden="true" className={`size-3 rounded-sm ${SWATCH[index]}`} data-measure={`Series ${index + 1} (${name})`} />
          {name}
        </li>
      ))}
    </ul>
  )
}

function GroupedBars() {
  const groupWidth = 100 / MONTHS.length
  const barWidth = (groupWidth - 6) / SERIES.length
  return (
    <svg viewBox="0 0 100 52" className="h-56 w-full" role="img" aria-label="Spending by category, September to December">
      {[0, 0.25, 0.5, 0.75, 1].map((step) => (
        <line key={step} x1="0" x2="100" y1={46 - step * 44} y2={46 - step * 44} className="stroke-border" strokeWidth="0.15" />
      ))}
      {MONTHS.map((month, m) =>
        month.values.map((value, s) => {
          const height = (value / MAX) * 44
          return (
            <rect
              key={`${month.month}-${s}`}
              x={m * groupWidth + 3 + s * barWidth}
              y={46 - height}
              width={barWidth - 0.4}
              height={height}
              className={FILL[s]}
            />
          )
        }),
      )}
      {MONTHS.map((month, m) => (
        <text key={month.month} x={m * groupWidth + groupWidth / 2} y="51" textAnchor="middle" className="fill-muted-foreground" fontSize="2.6">
          {month.month}
        </text>
      ))}
    </svg>
  )
}

function StackedBar() {
  const values = MONTHS[3].values
  const total = values.reduce((sum, value) => sum + value, 0)
  const starts = values.map((_, s) => values.slice(0, s).reduce((sum, value) => sum + value, 0))
  return (
    <svg viewBox="0 0 100 8" className="h-10 w-full" role="img" aria-label={`December, $${total} in all`}>
      {values.map((value, s) => (
        <rect key={s} x={(starts[s] / total) * 100} y="0" width={(value / total) * 100} height="8" className={FILL[s]} />
      ))}
    </svg>
  )
}

function Charts({ option }: { option: 1 | 2 | 3 | 4 }) {
  return (
    <div className="flex flex-col gap-4" style={STYLES[option]}>
      <Card>
        <CardHeader>
          <h2 className="type-section-title text-foreground">Spending by category</h2>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <GroupedBars />
          <Legend />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <h2 className="type-section-title text-foreground">Where December went</h2>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <StackedBar />
          <Legend />
        </CardContent>
      </Card>
    </div>
  )
}

export const Option1: StoryObj = {
  name: 'Option 1: as shipped',
  render: () => (
    <ColourOptionFrame number={1} name="As shipped" changes="Silver's five series are its main colour's steps and its border: five greys.">
      <Charts option={1} />
    </ColourOptionFrame>
  ),
}

export const Option2: StoryObj = {
  name: 'Option 2: the categorical slots',
  render: () => (
    <ColourOptionFrame
      number={2}
      name="The categorical slots"
      changes="Under Silver, --chart-1 to --chart-5 are --category-1 to --category-5: blue, orange, green, purple, pink."
    >
      <Charts option={2} />
    </ColourOptionFrame>
  ),
}

export const Option3: StoryObj = {
  name: 'Option 3: the text tones',
  render: () => (
    <ColourOptionFrame
      number={3}
      name="The text tones"
      changes="Under Silver, the series are the tones the package's own charts draw in: info, success, warning, destructive, then ended's plum."
    >
      <Charts option={3} />
    </ColourOptionFrame>
  ),
}

export const Option4: StoryObj = {
  name: 'Option 4: silver first, then the slots',
  render: () => (
    <ColourOptionFrame
      number={4}
      name="Silver first, then the slots"
      changes="Under Silver, the first series keeps the palette's own near-white; the other four are --category-1 to --category-4."
    >
      <Charts option={4} />
    </ColourOptionFrame>
  ),
}
