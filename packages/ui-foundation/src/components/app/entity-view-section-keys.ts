// Each of a view's sections' React key: its tab and its title, so two
// tabs can each have a "Notes"; two sections sharing both get a number
// after the first, so they never share state (an open editor, a folded
// group), and development says so, since a reader can't tell them apart.
const KEYS = new WeakMap<object, string>()

// The app's Vite sets import.meta.env; read so a build without it never throws.
const DEV = Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV)

type Keyed = { title: string; tab?: string }

/** Gives every section its key, once per render, before any is drawn. */
export function keySections(sections: readonly Keyed[]) {
  const seen = new Map<string, number>()
  for (const section of sections) {
    const base = `${section.tab ?? ''}\u241f${section.title}`
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    KEYS.set(section, count === 1 ? base : `${base}#${count}`)
    if (count === 2 && DEV) {
      console.warn(
        `EntityView: two sections are titled "${section.title}"${section.tab ? ` on the ${section.tab} tab` : ''}. Give each a title of its own: a reader can't tell them apart.`,
      )
    }
  }
}

/** A section's key, as keySections gave it; its title for one it didn't see. */
export function sectionKey(section: Keyed): string {
  return KEYS.get(section) ?? section.title
}
