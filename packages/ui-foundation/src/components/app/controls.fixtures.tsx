import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { legendRows, PAD_BUTTON_INDEX, useControls, type Control, type ControlSource, type PadButton } from '@/hooks/use-controls'
import { ControlsLegend } from './controls-legend'
import { PadGlyph, PadGlyphs, type PadLetters } from './pad-glyph'
import { SessionStage } from './session-view'

// Keys and a pad as one input layer (docs/foundation/controls.md). Controls:
// a counter five actions move, from a key or a pad button, its legend under
// it (the buttons' column once a pad is connected), and a line saying the
// pad's state and the last action and its source. Driven with fakeGamepad
// in e2e/controls.spec.ts. Glyphs: every button in both letter sets, on the
// page and on a dark stage.

type Action = 'less' | 'more' | 'add' | 'ten' | 'zero'

const CONTROLS: readonly Control<Action>[] = [
  { action: 'less', keys: ['ArrowLeft'], buttons: ['left', 'lsLeft'], repeat: true, does: 'Count down / up' },
  { action: 'more', keys: ['ArrowRight'], buttons: ['right', 'lsRight'], repeat: true, does: 'Count down / up' },
  { action: 'add', keys: ['Space'], buttons: ['south'], does: 'Add one' },
  { action: 'ten', keys: ['PageUp'], buttons: ['r1'], does: 'Add ten' },
  { action: 'zero', keys: ['r'], buttons: ['north'], does: 'Back to zero' },
]

const ROWS = legendRows(CONTROLS)

const STEP: Record<Action, (count: number) => number> = {
  less: (n) => n - 1,
  more: (n) => n + 1,
  add: (n) => n + 1,
  ten: (n) => n + 10,
  zero: () => 0,
}

function ControlsDemo() {
  const [count, setCount] = useState(0)
  const [last, setLast] = useState<{ action: Action; source: ControlSource } | null>(null)
  const { pad } = useControls({
    controls: CONTROLS,
    onAction: (action, source) => {
      setCount(STEP[action])
      setLast({ action, source })
    },
  })
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <p className="text-4xl font-semibold tabular-nums" aria-label="Count">
        {count}
      </p>
      <p className="text-sm text-muted-foreground">
        Pad: <span data-testid="pad-state">{pad}</span> · Last: <span data-testid="last-action">{last ? `${last.action} from ${last.source}` : 'nothing yet'}</span>
      </p>
      <section aria-labelledby="controls-legend-title" className="rounded-xl border border-border bg-popover p-4 text-popover-foreground">
        <h2 id="controls-legend-title" className="mb-3 text-sm font-semibold">
          {pad === 'connected' ? 'Keys and Buttons' : 'Keys'}
        </h2>
        <ControlsLegend rows={ROWS} showButtons={pad === 'connected'} />
      </section>
    </div>
  )
}

const STICKS: readonly PadButton[][] = [
  ['up', 'down', 'left', 'right'],
  ['left', 'right'],
  ['lsUp', 'lsDown', 'lsLeft', 'lsRight'],
  ['rsLeft', 'rsRight'],
]

function GlyphSet({ letters }: { letters: PadLetters }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{letters === 'xbox' ? 'Xbox letters' : 'Nintendo letters'}</p>
      <div className="flex flex-wrap items-center gap-2">
        {[...PAD_BUTTON_INDEX, 'lsUp', 'lsDown', 'lsLeft', 'lsRight', 'rsUp', 'rsDown', 'rsLeft', 'rsRight'].map((button) => (
          <PadGlyph key={button} button={button as PadButton} letters={letters} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {STICKS.map((buttons) => (
          <PadGlyphs key={buttons.join()} buttons={buttons} letters={letters} />
        ))}
      </div>
    </div>
  )
}

function GlyphsDemo() {
  return (
    <div className="flex flex-col gap-6">
      <GlyphSet letters="xbox" />
      <GlyphSet letters="nintendo" />
      <div className="dark scheme-dark flex h-64 flex-col overflow-hidden rounded-xl bg-background text-foreground">
        <SessionStage tone="success" glow className="items-center justify-center gap-4 p-4">
          <p className="text-sm text-muted-foreground">On the dark stage</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {PAD_BUTTON_INDEX.map((button) => (
              <PadGlyph key={button} button={button} />
            ))}
            <PadGlyphs buttons={['rsUp', 'rsDown', 'rsLeft', 'rsRight']} />
          </div>
        </SessionStage>
      </div>
    </div>
  )
}

const meta: Meta = {
  title: 'app/Controls',
}

export default meta
type Story = StoryObj

export const Controls: Story = { render: () => <ControlsDemo /> }

export const Glyphs: Story = { render: () => <GlyphsDemo /> }
