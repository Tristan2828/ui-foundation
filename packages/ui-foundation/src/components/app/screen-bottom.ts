// What is pinned to the screen's bottom edge, stacked so none covers
// another, on <html>:
//
// - `--keyboard-row-inset`: how far up from the window's bottom the
//   editor's row of tools on a touch screen reaches, the keyboard and the
//   Aa panel under it included (rich-text-keyboard-bar.tsx). Unset while
//   no row shows.
// - A field's status line pinned to the screen's bottom while its field
//   runs past it (editable-value.tsx) sits above that row, and sets
//   `--pinned-status-top`, how far up the line reaches.
// - The phone's toasts sit above both (ui/sonner.tsx).
//
// The field also reads the row's inset to judge whether its line in
// place would be under the row: `keyboardRowInset()`, and
// `onScreenBottomChange` for when it changes.

type Owner = object

const listeners = new Set<() => void>()
let row: { owner: Owner; inset: number } | null = null
const lines = new Map<Owner, number>()

const root = () => document.documentElement

function changed() {
  for (const listener of listeners) listener()
}

/** The row's inset now, in CSS pixels (0 while no row shows). */
export function keyboardRowInset(): number {
  return row?.inset ?? 0
}

/** Called when the row's inset changes. Returns the unsubscribe. */
export function onScreenBottomChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The row shows, reaching `inset` px up from the window's bottom. The latest owner holds it. */
export function holdKeyboardRow(owner: Owner, inset: number) {
  const px = Math.max(0, Math.round(inset))
  if (row?.owner === owner && row.inset === px) return
  const before = row?.inset ?? 0
  row = { owner, inset: px }
  root().style.setProperty('--keyboard-row-inset', `${px}px`)
  if (before !== px) changed()
}

/** The row is gone, unless another owner has held it since. */
export function releaseKeyboardRow(owner: Owner) {
  if (row?.owner !== owner) return
  const before = row.inset
  row = null
  root().style.removeProperty('--keyboard-row-inset')
  if (before !== 0) changed()
}

function publishLines() {
  if (lines.size === 0) {
    root().style.removeProperty('--pinned-status-top')
    return
  }
  const height = Math.max(...lines.values())
  // The line's own bottom (editable-value.tsx), plus its height.
  root().style.setProperty(
    '--pinned-status-top',
    `calc(max(var(--keyboard-row-inset, 0px), env(safe-area-inset-bottom, 0px)) + var(--spacing) * 3 + ${height}px)`,
  )
}

/** A status line is pinned, `height` px tall. */
export function holdPinnedLine(owner: Owner, height: number) {
  const px = Math.round(height)
  if (lines.get(owner) === px) return
  lines.set(owner, px)
  publishLines()
}

/** That line is no longer pinned. */
export function releasePinnedLine(owner: Owner) {
  if (!lines.delete(owner)) return
  publishLines()
}
