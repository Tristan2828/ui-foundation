import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import type { AppError } from '@/api/contracts'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import type { LineChartPoint } from '@/lib/line-chart-layout'
import { MultiLineChart, type ChartLane, type ChartSeries } from './multi-line-chart'

// MultiLineChart, on a card: a net worth beside its assets and
// what's owed, and a balance's history running into low, middle and high
// projections against a target. All states is each of the four. Lanes is a
// made-up shop's weekly orders with what happened on the same dates in rows
// under them (two price changes on one day, a promotion after the last
// week); Lanes, every state is those rows loading, empty, failed (Try Again
// loads them) and as a picture only. Axe, the
// token check and the glyph check (every series and legend swatch is an
// <svg> in currentColor) measure Default and Projections in both themes
// (e2e/fixtures-visual.spec.ts); e2e/line-chart.spec.ts checks the shape
// and what a screen reader gets.
const meta: Meta = {
  title: 'app/MultiLineChart',
  parameters: { controls: { disable: true } },
}

export default meta

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const usd = (y: number) => money.format(y)
const month = (x: LineChartPoint['x']) =>
  new Date(`${String(x)}T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
const year = (x: LineChartPoint['x']) => String(x).slice(0, 4)

const MONTHS = ['2026-04-30', '2026-05-31', '2026-06-30', '2026-07-31', '2026-08-31', '2026-09-30']
const NET_WORTH: ChartSeries[] = [
  { label: 'Assets', tone: 'success', points: MONTHS.map((x, i) => ({ x, y: 182000 + i * 3100 })) },
  { label: 'Owed', tone: 'destructive', points: MONTHS.map((x, i) => ({ x, y: 64000 - i * 900 })) },
  { label: 'Net worth', tone: 'info', points: MONTHS.map((x, i) => ({ x, y: 118000 + i * 4000 })) },
]

const HISTORY = ['2023', '2024', '2025', '2026'].map((y, i) => ({ x: `${y}-01-01`, y: 60000 + i * 22000 }))
const grow = (rate: number) =>
  [2026, 2030, 2034, 2038, 2042].map((y) => ({ x: `${y}-01-01`, y: Math.round(126000 * (1 + rate) ** (y - 2026)) }))
const RETIREMENT: ChartSeries[] = [
  { label: 'Invested', tone: 'info', points: HISTORY },
  { label: 'Low (4%)', tone: 'muted', dashed: true, points: grow(0.04) },
  { label: 'Middle (6%)', tone: 'info', dashed: true, points: grow(0.06) },
  { label: 'High (8%)', tone: 'warning', dashed: true, points: grow(0.08) },
]

function OnCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="max-w-xl">
      <CardHeader>
        <h2 className="type-section-title text-foreground">{title}</h2>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

export const Default: StoryObj = {
  render: () => (
    <div className="flex flex-col gap-4">
      <h1 className="type-page-title text-foreground">Net worth</h1>
      <OnCard title="Over time">
        <MultiLineChart label="Net worth over time" series={NET_WORTH} formatY={usd} formatX={month} />
      </OnCard>
    </div>
  ),
}

export const Projections: StoryObj = {
  render: () => (
    <div className="flex flex-col gap-4">
      <h1 className="type-page-title text-foreground">Retirement</h1>
      <OnCard title="Projection">
        <MultiLineChart
          label="Invested and projected"
          series={RETIREMENT}
          target={{ y: 300000, label: 'Target' }}
          formatY={usd}
          formatX={year}
          height={200}
        />
      </OnCard>
    </div>
  ),
}

export const AllStates: StoryObj = {
  name: 'All states',
  render: () => (
    <div className="flex flex-col gap-4">
      <h1 className="type-page-title text-foreground">Every state</h1>
      <OnCard title="Loading">
        <MultiLineChart label="Net worth while loading" series={[]} isLoading formatY={usd} formatX={month} />
      </OnCard>
      <OnCard title="No points">
        <MultiLineChart
          label="Net worth with no points"
          series={[{ label: 'Net worth', points: [] }]}
          formatY={usd}
          formatX={month}
        />
      </OnCard>
      <OnCard title="One point each">
        <MultiLineChart
          label="Net worth with one point"
          series={NET_WORTH.map((one) => ({ ...one, points: one.points.slice(0, 1) }))}
          formatY={usd}
          formatX={month}
          height={120}
        />
      </OnCard>
    </div>
  ),
}

const day = (x: LineChartPoint['x']) =>
  new Date(`${String(x)}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

const WEEKS = ['2026-09-06', '2026-09-13', '2026-09-20', '2026-09-27', '2026-10-04', '2026-10-11', '2026-10-18', '2026-10-25']
const ORDERS: ChartSeries[] = [
  { label: 'Orders', points: WEEKS.map((x, i) => ({ x, y: [212, 220, 208, 251, 263, 240, 198, 231][i] })) },
  { label: 'Returns', tone: 'muted', points: WEEKS.map((x, i) => ({ x, y: [31, 28, 33, 30, 41, 38, 29, 27][i] })) },
]
const SHOP_LANES: ChartLane[] = [
  {
    label: 'Prices',
    tone: 'info',
    marks: [
      { x: '2026-09-16', title: 'Delivery now $4', detail: 'Was $6', to: '/prices/1' },
      { x: '2026-10-14', title: 'Oak shelf up 8%', to: '/prices/2' },
      { x: '2026-10-14', title: 'Pine shelf up 5%', detail: 'Timber costs more', to: '/prices/3' },
    ],
  },
  {
    label: 'Promotions',
    tone: 'success',
    marks: [
      { x: '2026-09-23', title: 'Autumn sale', detail: '15% off for ten days', to: '/promotions/1' },
      { x: '2026-11-01', when: 'Nov 2026', title: 'Free delivery month', to: '/promotions/2' },
    ],
  },
  { label: 'Outages', tone: 'destructive', shape: 'square', marks: [{ x: '2026-10-15', title: 'Checkout down', detail: 'Three hours' }] },
]
const NO_MARKS = SHOP_LANES.map((lane) => ({ ...lane, marks: [] }))
const LANES_ERROR: AppError = { kind: 'server', message: 'The shop log took too long to answer.' }

function InRouter({ children }: { children: React.ReactNode }) {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: children },
      { path: '*', element: <p className="p-6 type-body text-foreground">A record's page.</p> },
    ]),
  )
  return <RouterProvider router={router} />
}

export const Lanes: StoryObj = {
  render: () => (
    <InRouter>
      <div className="flex flex-col gap-4">
        <h1 className="type-page-title text-foreground">Shop</h1>
        <OnCard title="Orders by week">
          <MultiLineChart label="Orders by week" series={ORDERS} formatX={day} lanes={{ rows: SHOP_LANES }} />
        </OnCard>
      </div>
    </InRouter>
  ),
}

function LanesThatRetry() {
  const [failed, setFailed] = useState(true)
  return (
    <MultiLineChart
      label="Orders, marks failed"
      series={ORDERS}
      formatX={day}
      height={96}
      lanes={{ rows: SHOP_LANES, error: failed ? LANES_ERROR : null, onRetry: () => setFailed(false) }}
    />
  )
}

export const LanesEveryState: StoryObj = {
  name: 'Lanes, every state',
  render: () => (
    <InRouter>
      <div className="flex flex-col gap-4">
        <h1 className="type-page-title text-foreground">Lanes, every state</h1>
        <OnCard title="Marks loading">
          <MultiLineChart label="Orders, marks loading" series={ORDERS} formatX={day} height={96} lanes={{ rows: NO_MARKS, isLoading: true }} />
        </OnCard>
        <OnCard title="No marks">
          <MultiLineChart
            label="Orders, no marks"
            series={ORDERS}
            formatX={day}
            height={96}
            lanes={{ rows: NO_MARKS, emptyMessage: 'Nothing logged yet' }}
          />
        </OnCard>
        <OnCard title="Marks failed">
          <LanesThatRetry />
        </OnCard>
        <OnCard title="A picture only">
          <MultiLineChart label="Orders, a picture" series={ORDERS} formatX={day} height={96} readable={false} lanes={{ rows: SHOP_LANES }} />
        </OnCard>
      </div>
    </InRouter>
  ),
}
