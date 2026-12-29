import { useMemo, type ReactNode } from 'react'
import { PadGlyphs } from '@/components/app/pad-glyph'
import { Kbd } from '@/components/ui/kbd'
import { legendRows, type Control } from '@/hooks/use-controls'
import { useInputMode } from '../focus'
import { useFocusContext } from '../focus/focus-context'
import { useDoesNow, useRemoteName } from '../focus/hooks'

type HintBarProps = {
  /** At the right, after the actions: what no action says. */
  extra?: ReactNode
}

/**
 * What the buttons do now: each action with words (`does`) from the focused
 * item, a group around it or the page, in the controls table's order. Pad
 * glyphs while a pad is in use, a remote's buttons by name while that is,
 * keycaps otherwise. One line: what doesn't
 * fit is left out whole.
 */
export function HintBar({ extra }: HintBarProps) {
  const { controls, letters } = useFocusContext()
  const mode = useInputMode()
  const actions = useMemo(() => controls.map(({ action }) => action), [controls])
  const words = useDoesNow(actions)
  const remoteName = useRemoteName()
  const capsOf = (control: Control) => {
    if (mode !== 'remote') return control.keys?.slice(0, 1)
    const name = remoteName(control)
    return name === undefined ? [] : [name]
  }
  // Each action by its first key and button; those with the same words together.
  const rows = legendRows(
    controls.map((control, i) => ({ action: control.action, keys: capsOf(control), buttons: control.buttons?.slice(0, 1), does: words[i] })),
  )
  const shown = rows.filter((row) => (mode === 'pad' ? row.buttons : row.keys).length > 0)
  return (
    <div data-slot="hint-bar" className="flex h-7 w-full min-w-0 items-center gap-7 text-sm">
      <ul aria-label="Controls" className="flex h-7 min-w-0 flex-wrap gap-x-7 overflow-hidden">
        {shown.map((row) => (
          <li key={row.does} className="flex h-7 items-center gap-2 whitespace-nowrap">
            {mode === 'pad' ? (
              <PadGlyphs buttons={row.buttons} letters={letters} />
            ) : (
              row.keys.map((key) => (
                <Kbd key={key} className="border border-border">
                  {key}
                </Kbd>
              ))
            )}
            {row.does}
          </li>
        ))}
      </ul>
      {extra !== undefined && <div className="ml-auto shrink-0">{extra}</div>}
    </div>
  )
}
