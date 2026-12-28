// Section accents (design-language.md "Section accents"): a second main
// colour that part of an app on a graphite palette wears, a whole page
// (usePageAccent) or one element (<Accent>, the TV kit's `accent`). The
// accent rides as data-accent, on <html> for a page and on the element
// otherwise, and the blocks in styles/palettes/ do the rest: they declare
// the palette's main colour again wherever data-accent is, so the nearest
// element that names one wins. `app` is the app's own main colour.
//
// Popups are portaled to <body>, out of the element's reach, so each takes
// the accent of where it was opened: by React context (hooks/use-accent.ts)
// or, on a couch screen, from the focused item (accentAt).

export const ACCENTS = ['red'] as const

export type AccentName = (typeof ACCENTS)[number]

/** An accent, or `app`: the app's own main colour, inside a part that wears another. */
export type AccentChoice = AccentName | 'app'

/** The accent an element wears, or undefined when only its page names one. */
export function accentAt(element: Element | null | undefined): AccentChoice | undefined {
  return element?.closest<HTMLElement>('body [data-accent]')?.dataset.accent as AccentChoice | undefined
}

/**
 * The accents pages have named, of which one shows: the newest page's, and
 * a page's over its layout's. Both are the highest `order`, taken at a
 * page's first render, since a layout renders before the page in it. So a
 * page that unmounts late takes away only its own. `show` hears of a
 * removal once the page change is over, so moving between two pages of one
 * accent never passes through none.
 */
export function createPageAccents(show: (accent: AccentName | null) => void) {
  const named = new Map<number, AccentChoice>()
  let orders = 0
  const refresh = () => {
    const accent = named.size > 0 ? named.get(Math.max(...named.keys())) : undefined
    show(accent === undefined || accent === 'app' ? null : accent)
  }
  return {
    nextOrder: () => (orders += 1),
    /** Names the page's accent. Returns what takes it away. */
    name(order: number, accent: AccentChoice): () => void {
      named.set(order, accent)
      refresh()
      return () => {
        named.delete(order)
        queueMicrotask(refresh)
      }
    },
  }
}

/**
 * Puts a page's accent on <html>, with every transition off while the
 * colours change: a button that fades between colours would otherwise show
 * the old one fading out.
 */
function showOnPage(accent: AccentName | null): void {
  const root = document.documentElement
  if ((root.dataset.accent ?? null) === accent) return
  root.dataset.accentSwitch = ''
  if (accent) root.dataset.accent = accent
  else delete root.dataset.accent
  // Reading a size makes the browser work out every style now.
  void document.body.offsetHeight
  delete root.dataset.accentSwitch
}

export const pageAccents = createPageAccents(showOnPage)

/** The file, under the package's styles/, that holds an accent, and a primitive it declares on :root. */
export function accentFile(accent: AccentName): { file: string; declares: string } {
  return { file: `palettes/accent-${accent}.css`, declares: `--palette-accent-${accent}-accent` }
}

const checkedAccents = new Set<AccentName>()

/**
 * Warns once per accent, on the console, when an accent in use has a file
 * the page didn't load: an app that imports core.css rather than
 * styles.css. `read` gives a custom property's value on <html>.
 */
export function warnIfAccentNotLoaded(accent: AccentName, read: (property: string) => string): void {
  if (checkedAccents.has(accent)) return
  checkedAccents.add(accent)
  const { file, declares } = accentFile(accent)
  if (read(declares).trim() !== '') return
  console.warn(
    `ui-foundation: the accent "${accent}" is in use, but its colours aren't loaded (no ${file}). ` +
      `Import, after the palette's files: @tristan2828/ui-foundation/styles/${file}; or import styles.css, which has every accent.`,
  )
}

/** Forgets which accents warnIfAccentNotLoaded looked at, for tests. */
export function resetAccentWarnings(): void {
  checkedAccents.clear()
}
