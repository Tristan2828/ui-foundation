import type { ReactNode } from 'react'
import type { Meta, StoryObj } from '@/fixtures/types'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { MarkedScale, type MarkedScaleMark } from './marked-scale'

// MarkedScale, all made up: a room's temperature against its heating and
// cooling points with a comfortable band, a price against a target, and a
// level against two limits. Then the edges: marks close enough that their
// labels go down a line, a value past each end, on a mark, no value, no
// marks, and a narrow card. Then long mark names with the value on a mark,
// for a phone's width (e2e/stepper-scale-phone.spec.ts). Axe and the token-colour check measure both
// stories in both themes and each palette (e2e/fixtures-visual.spec.ts);
// e2e/marked-scale.spec.ts reads the meter, measures the labels at a
// laptop's and a phone's width, and runs axe at both.
const meta: Meta = {
  title: 'app/MarkedScale',
  parameters: { controls: { disable: true } },
}

export default meta

const celsius = (value: number) => `${value}°C`
const dollars = (value: number) => `$${value.toFixed(2)}`
const percent = (value: number) => `${value}%`

const ROOM: MarkedScaleMark[] = [
  { value: 16, label: 'Heating on' },
  { value: 26, label: 'Cooling on' },
]

const CROWDED: MarkedScaleMark[] = [
  { value: 10, label: 'Running low' },
  { value: 18, label: 'Order more' },
  { value: 50, label: 'Half' },
  { value: 82, label: 'Nearly full' },
  { value: 90, label: 'Stop filling' },
]

function ScaleCard({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <Card className={className ?? 'max-w-2xl'}>
      <CardHeader>
        <h2 className="type-body font-semibold text-foreground">{title}</h2>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

export const OnACard: StoryObj = {
  render: () => (
    <div className="flex flex-col gap-6">
      <ScaleCard title="Room temperature">
        <MarkedScale
          label="Room temperature"
          min={10}
          max={30}
          value={21.5}
          band={{ low: 19, high: 23, label: 'Comfortable' }}
          marks={ROOM}
          format={celsius}
        />
      </ScaleCard>
      <ScaleCard title="Price">
        <MarkedScale
          label="Price"
          min={0}
          max={60}
          value={42}
          marks={[
            { value: 35, label: 'Buy at' },
            { value: 49.99, label: 'List price' },
          ]}
          format={dollars}
        />
      </ScaleCard>
      <ScaleCard title="Tank level">
        <MarkedScale
          label="Tank level"
          min={0}
          max={100}
          value={64}
          band={{ low: 20, high: 80 }}
          marks={[
            { value: 20, label: 'Refill' },
            { value: 80, label: 'Stop filling' },
          ]}
          format={percent}
        />
      </ScaleCard>
    </div>
  ),
}

export const Edges: StoryObj = {
  render: () => (
    <div className="flex flex-col gap-6">
      <ScaleCard title="Crowded marks">
        <MarkedScale label="Crowded marks" min={0} max={100} value={47} marks={CROWDED} format={percent} />
      </ScaleCard>
      <ScaleCard title="Below the scale">
        <MarkedScale label="Below the scale" min={10} max={30} value={4} marks={ROOM} format={celsius} />
      </ScaleCard>
      <ScaleCard title="Above the scale">
        <MarkedScale label="Above the scale" min={10} max={30} value={34} marks={ROOM} format={celsius} />
      </ScaleCard>
      <ScaleCard title="On a mark">
        <MarkedScale label="On a mark" min={10} max={30} value={16} marks={ROOM} format={celsius} />
      </ScaleCard>
      <ScaleCard title="No value">
        <MarkedScale
          label="No value"
          min={10}
          max={30}
          value={null}
          band={{ low: 19, high: 23, label: 'Comfortable' }}
          marks={ROOM}
          format={celsius}
          emptyText="Not read yet"
        />
      </ScaleCard>
      <ScaleCard title="No marks">
        <MarkedScale label="No marks" min={0} max={10} value={7} />
      </ScaleCard>
      <ScaleCard title="Narrow card" className="max-w-xs">
        <MarkedScale
          label="Narrow card"
          min={10}
          max={30}
          value={21.5}
          band={{ low: 19, high: 23, label: 'Comfortable' }}
          marks={ROOM}
          format={celsius}
        />
      </ScaleCard>
    </div>
  ),
}

// Long mark names close together, the value sitting on one of them: every
// mark keeps its value and its name, on a phone too, the ones that would
// collide moved down a line.
export const LongNames: StoryObj = {
  render: () => (
    <div className="flex flex-col gap-6">
      <ScaleCard title="Water temperature">
        <MarkedScale
          label="Water temperature"
          min={40}
          max={90}
          value={70}
          band={{ low: 60, high: 75, label: 'Good for swimming' }}
          marks={[
            { value: 50, label: 'Too cold to swim' },
            { value: 65, label: 'Comfortable for most' },
            { value: 70, label: 'Warm enough for a long swim' },
            { value: 78, label: 'Heater switches off' },
          ]}
          format={(value) => `${value}°F`}
        />
      </ScaleCard>
      <ScaleCard title="Crowded long names">
        <MarkedScale
          label="Crowded long names"
          min={0}
          max={100}
          value={72}
          marks={[
            { value: 10, label: 'Running low now' },
            { value: 18, label: 'Order some more' },
            { value: 50, label: 'Half way there' },
            { value: 70, label: 'Nearly full up' },
            { value: 90, label: 'Stop filling it' },
          ]}
          format={percent}
        />
      </ScaleCard>
    </div>
  ),
}
