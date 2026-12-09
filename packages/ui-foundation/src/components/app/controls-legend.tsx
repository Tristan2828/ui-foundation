import { cn } from 'cn'
import { Kbd } from '@/components/ui/kbd'
import type { LegendRow } from '@/hooks/use-controls'
import { PadGlyphs, type PadLetters } from './pad-glyph'

// A screen's keys and pad buttons as a list (`legendRows(controls)`, with
// any rows the screen adds): each row its keycaps, its glyphs once a pad is
// connected, then what it does. One column, two from `sm`. A row with only
// buttons shows only with them. docs/foundation/controls.md.

export type ControlsLegendProps = {
  rows: readonly LegendRow[]
  /** Show the pad's column: pass `pad === 'connected'`. */
  showButtons: boolean
  letters?: PadLetters
  className?: string
}

export function ControlsLegend({ rows, showButtons, letters = 'xbox', className }: ControlsLegendProps) {
  const shown = rows.filter((row) => row.keys.length > 0 || (showButtons && row.buttons.length > 0))
  return (
    <dl data-slot="controls-legend" className={cn('grid grid-cols-1 gap-x-8 gap-y-1.5 sm:grid-cols-2', className)}>
      {shown.map((row) => (
        <div key={row.does} className="flex min-w-0 items-baseline gap-2 text-sm">
          <dt className="flex shrink-0 items-center gap-1 self-center">
            {row.keys.map((key) => (
              <Kbd key={key} className="border border-border font-mono">
                {key}
              </Kbd>
            ))}
            {showButtons && row.buttons.length > 0 && <PadGlyphs buttons={row.buttons} letters={letters} className={row.keys.length > 0 ? 'ml-1' : undefined} />}
          </dt>
          <dd className="text-muted-foreground">{row.does}</dd>
        </div>
      ))}
    </dl>
  )
}
