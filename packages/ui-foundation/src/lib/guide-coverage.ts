// Whether an app's guide still covers its screens: the nav entries no
// section of the guide covers, for an app's unit test, so adding a screen
// without its paragraph fails a test (design-language.md "A guide page").
// The nav is walked as navItems walks it: sections, entries' pages and
// the pages under their headings.
import { navItems, navPathname, type NavEntry, type NavItem } from '@/components/app/app-shell-nav'

/** The guide's groups, as `GuidePage` takes them: only what coverage reads. */
type GuideGroupsLike = readonly { sections: readonly { to?: { href: string } }[] }[]

/** Every path a guide's sections link to (each section's `to.href`), each once, in order. */
export function guideSectionPaths(groups: GuideGroupsLike): string[] {
  const paths = groups.flatMap((group) => group.sections.flatMap((section) => (section.to ? [navPathname(section.to.href)] : [])))
  return [...new Set(paths)]
}

export type GuideCoverageOptions = {
  /**
   * The entries left out of the guide on purpose, by their `to` (the
   * Settings page, a link out): never reported. A path here that the nav no
   * longer has is reported in `staleLeftOut`, so the list can't rot.
   */
  leftOut?: readonly string[]
}

export type GuideCoverage = {
  /** The nav's entries no covered path and no `leftOut` names, each path once, in the nav's order. */
  uncovered: NavItem[]
  /** `leftOut` paths the nav has no entry for. */
  staleLeftOut: string[]
}

/**
 * The nav entries a guide doesn't cover. `covered` is the paths the guide
 * explains (`guideSectionPaths(groups)`, plus any a section covers without
 * linking to it). An entry is matched on its path alone, its query string
 * ignored, as the sidebar matches it; a path covers its own entry only,
 * not the pages under it.
 *
 *   const { uncovered, staleLeftOut } = guideCoverage(NAV, guideSectionPaths(GUIDE), { leftOut: ['/settings'] })
 *   expect(uncovered.map((item) => item.to)).toEqual([])
 *   expect(staleLeftOut).toEqual([])
 */
export function guideCoverage(
  nav: readonly NavEntry[],
  covered: readonly string[],
  { leftOut = [] }: GuideCoverageOptions = {},
): GuideCoverage {
  const done = new Set([...covered, ...leftOut].map(navPathname))
  const seen = new Set<string>()
  const uncovered: NavItem[] = []
  const items = navItems(nav)
  for (const item of items) {
    const path = navPathname(item.to)
    if (done.has(path) || seen.has(path)) continue
    seen.add(path)
    uncovered.push(item)
  }
  const navPaths = new Set(items.map((item) => navPathname(item.to)))
  const staleLeftOut = leftOut.filter((to) => !navPaths.has(navPathname(to)))
  return { uncovered, staleLeftOut }
}
