// DataTable's views split between the pills and the More Views menu
// (data-table-tools.tsx's ViewPills), kept free of React for tests/.

/**
 * Which views are pills and which go in the More Views menu: the first
 * `shown` views without `inMenu` are pills, the rest are in the menu, in
 * the views' order. No `shown` keeps every view but an `inMenu` one a pill.
 */
export function splitViews<T extends { inMenu?: boolean }>(views: readonly T[], shown?: number) {
  const pills: T[] = []
  const menu: T[] = []
  for (const view of views) {
    if (!view.inMenu && (shown === undefined || pills.length < shown)) pills.push(view)
    else menu.push(view)
  }
  return { pills, menu }
}
