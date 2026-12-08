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

/**
 * The More Views menu's sections: each `group`, under its heading, in the
 * order its first view comes, then the views with no group (heading null).
 * Within a section the views keep their order.
 */
export function groupMenuViews<T extends { group?: string }>(menu: readonly T[]) {
  const groups = new Map<string, T[]>()
  const rest: T[] = []
  for (const view of menu) {
    if (view.group === undefined || view.group === '') {
      rest.push(view)
      continue
    }
    const views = groups.get(view.group)
    if (views) views.push(view)
    else groups.set(view.group, [view])
  }
  const sections: { heading: string | null; views: T[] }[] = [...groups].map(([heading, views]) => ({ heading, views }))
  if (rest.length > 0) sections.push({ heading: null, views: rest })
  return sections
}
