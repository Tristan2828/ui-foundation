/** A section of a couch app, on its rail. */
export type TvSection = {
  key: string
  label: string
  /** Its own page's path. */
  to: string
  /** Shown beside the label: what is new in it. */
  count?: number
}

const pathOf = (to: string) => to.replace(/[?#].*$/, '').replace(/(?!^)\/+$/, '')

/** Whether `pathname` is the section's own page, not one under it. */
export const isSectionPage = (section: TvSection, pathname: string) => pathOf(section.to) === pathOf(pathname)

/** The section `pathname` is in: the longest `to` it starts with, by whole parts, so `/` has what no other section does. */
export function sectionAt(sections: readonly TvSection[], pathname: string): TvSection | undefined {
  const path = pathOf(pathname)
  return sections
    .filter(({ to }) => pathOf(to) === '/' || path === pathOf(to) || path.startsWith(`${pathOf(to)}/`))
    .reduce<TvSection | undefined>((best, section) => (best && pathOf(best.to).length >= pathOf(section.to).length ? best : section), undefined)
}
