// A table in written text, <Markdown>'s or the editor's, sits in a box
// that scrolls sideways when the table is wider than the text. A box that
// scrolls has to be reachable from the keyboard (axe's
// scrollable-region-focusable), or someone without a mouse can never see
// its right-hand columns. So, only while the table overflows, the box is
// a tab stop and a named region: "Table, scrolls sideways", then its
// columns, which tell two tables on a page apart (two regions with one
// name are axe's landmark-unique) and say which table it is. With the
// arrow keys it then scrolls. A table that fits is left alone: no tab
// stop and no region, nothing to reach that does nothing.
//
// A code block read, in <Markdown> (code-block.tsx) or a read-only editor
// (rich-text-node-views.ts), is the same: its `pre` scrolls sideways under
// a line longer than the text is wide, so while one does it's a tab stop
// and a region named for its language and first line. Editable, the caret
// scrolls a block, so it's no stop there.
//
// It follows what scrolls: a ResizeObserver on the box (the text's width
// changing) and on what's in it (a column added, a cell's text growing, a
// longer line) checks again each time either changes size.

/** The box's focus ring, from the semantic tokens: on the box's own classes. */
export const SIDE_SCROLL_FOCUS = 'outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

/** A table's scroll box's focus ring. */
export const TABLE_SCROLL_FOCUS = SIDE_SCROLL_FOCUS

// The columns named in the region's name; past them, an ellipsis.
const NAMED_COLUMNS = 3

// The characters of a code block's first line named in its region's name.
const NAMED_CODE = 40

/**
 * The region's accessible name: "Table, scrolls sideways", then the
 * header row's first few columns ("…: Part, Width, Depth"). Empty
 * headers are skipped; with none, the phrase alone.
 */
export function tableScrollName(columns: readonly string[]): string {
  const named = columns.map((column) => column.replace(/\s+/g, ' ').trim()).filter(Boolean)
  if (named.length === 0) return 'Table, scrolls sideways'
  const shown = named.slice(0, NAMED_COLUMNS).join(', ')
  return `Table, scrolls sideways: ${shown}${named.length > NAMED_COLUMNS ? ', …' : ''}`
}

/**
 * A table's scroll box, as DataTable names it: with the app's own label,
 * a region called "<label>, scrolls sideways"; without, a group called
 * from its columns (`tableScrollName`), since two tables on a page can
 * share their columns and two regions with one name are axe's
 * landmark-unique. A group is named and reached the same way, but is no
 * landmark.
 */
export function tableScrollBox(
  label: string | null | undefined,
  columns: readonly string[],
): { name: string; role: SideScrollRole } {
  return label ? { name: `${label}, scrolls sideways`, role: 'region' } : { name: tableScrollName(columns), role: 'group' }
}

/**
 * A code block's region name: "Code, scrolls sideways" ("Python code, …"
 * with a language's name), then the start of its first line with words
 * in it, which tells two blocks on a page apart. With no words, the
 * phrase alone.
 */
export function codeScrollName(language: string | null | undefined, code: string): string {
  const what = language ? `${language} code` : 'Code'
  const line = code
    .split('\n')
    .map((text) => text.replace(/\s+/g, ' ').trim())
    .find(Boolean)
  if (!line) return `${what}, scrolls sideways`
  const shown = line.length > NAMED_CODE ? `${line.slice(0, NAMED_CODE).trimEnd()}…` : line
  return `${what}, scrolls sideways: ${shown}`
}

/**
 * The box's role while it scrolls: `region`, a landmark, for a name that
 * says which box it is; `group`, named the same but no landmark, for one
 * that can repeat on a page.
 */
export type SideScrollRole = 'region' | 'group'

/** What the box needs of its element: as much as tests can fake. */
type ScrollBox = Pick<HTMLElement, 'scrollWidth' | 'clientWidth' | 'setAttribute' | 'removeAttribute' | 'getAttribute'>

export type SideScrollRegion = {
  /** The region's name, while it overflows. */
  setName: (name: string) => void
  /** Checks again whether what's in the box overflows. The observers call it; a test can too. */
  check: () => void
  /**
   * Takes the tab stop off until `resume`, the rest kept: for a press in
   * the editor's box, whose focus belongs to the text, not the box.
   */
  suspend: () => void
  resume: () => void
  /** Stops watching. The box keeps whatever it last was. */
  destroy: () => void
}

export type TableScrollRegion = Omit<SideScrollRegion, 'setName'> & {
  /** The header row's texts, for the name: called again when they change (the editor's edits). */
  setColumns: (columns: readonly string[]) => void
}

// Set only when it differs, so a check that finds nothing new writes
// nothing (the editor reads its own DOM's mutations).
function set(box: ScrollBox, name: string, value: string | null) {
  if (box.getAttribute(name) === value) return
  if (value === null) box.removeAttribute(name)
  else box.setAttribute(name, value)
}

/**
 * Watches a box that scrolls sideways: a tab stop and a region named
 * `name` while what's in it is wider than the box, nothing while it fits.
 * `content` is what scrolls in it (observed for its size; the box alone
 * when absent). `role` is `group` for a box whose name is made up from
 * what's in it and can repeat on a page (DataTable's unlabelled tables):
 * a group is named and reached the same way but is no landmark, so two
 * alike are no landmark-unique.
 */
export function watchSideScroll(
  box: ScrollBox,
  content: Element | null | undefined,
  name: string,
  role: SideScrollRole = 'region',
): SideScrollRegion {
  let label = name
  let suspended = false
  const check = () => {
    // scrollWidth counts what's hidden past the right edge; the two are
    // whole pixels, so content that just fits measures equal.
    const overflows = box.scrollWidth > box.clientWidth
    set(box, 'tabindex', overflows && !suspended ? '0' : null)
    set(box, 'role', overflows ? role : null)
    set(box, 'aria-label', overflows ? label : null)
  }
  // Server rendering and tests have no ResizeObserver: one check, then
  // whatever the box was.
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check)
  if (observer) {
    observer.observe(box as Element)
    if (content) observer.observe(content)
  }
  check()
  return {
    setName: (next) => {
      label = next
      check()
    },
    check,
    suspend: () => {
      suspended = true
      check()
    },
    resume: () => {
      suspended = false
      check()
    },
    destroy: () => observer?.disconnect(),
  }
}

/**
 * Watches a table's scroll box: a tab stop and a named region while the
 * table is wider than the box, nothing while it fits. `table` is what
 * scrolls in it (observed for its size; the box alone when absent).
 */
export function watchTableScroll(
  box: ScrollBox,
  table?: Element | null,
  columns: readonly string[] = [],
): TableScrollRegion {
  const { setName, ...region } = watchSideScroll(box, table, tableScrollName(columns))
  return { ...region, setColumns: (next) => setName(tableScrollName(next)) }
}

/** A rendered table's header row, as texts: the header cells of its first row. */
export function headerTexts(table: Element | null | undefined): string[] {
  const row = table?.querySelector('tr')
  return row ? Array.from(row.querySelectorAll('th'), (cell) => cell.textContent ?? '') : []
}
