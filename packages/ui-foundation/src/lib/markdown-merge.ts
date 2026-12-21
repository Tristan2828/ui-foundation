// Saving rich-text edits back to Markdown without rewriting what the
// person didn't touch.
//
// The rich-text editor (RichTextEditor) loads Markdown into a document and
// serializes it back. Its serializer is faithful to meaning but has its own
// style: bullets, table padding, rules and hard breaks come back written
// its way, and a reference-style link comes back inline. Saving that
// whole would quietly rewrite every note anyone opened. So a save is
// assembled block by block:
//
// - `baseline` is the editor's serialization of the document as loaded,
//   `current` its serialization now. Equal means nothing was edited: the
//   original comes back as it was, byte for byte.
// - Otherwise each top-level block (a paragraph, a heading, a whole list or
//   table) is matched by meaning: original ↔ baseline, then baseline ↔
//   current. A block the person didn't change is written from the
//   original's own source; only a changed or new block is written by the
//   editor (a list in its own marker, else in the document's own bullet and
//   rule marks, `markdownStyle`).
// - Blocks the editor can't show (a link reference's definition) are kept
//   where they were. A block the editor shows its own way (a table it
//   padded, marks it nested differently) and that `meaning` still misses is
//   written as the editor shows it, as long as nothing in it is lost
//   (`content`): no text, address or image. A block the editor drops part
//   of (an image, say) is kept as written, and the guard refuses.
// - A list the editor wrote right beside an untouched one of its kind takes
//   another marker (`*` by a `-` list, `1)` by a `1.` one), since with the
//   same one the two would read as one list. The untouched list keeps its
//   own. With no marker left (a numbered list between a `1.` and a `1)`
//   one), the guard refuses.
// - Guard: the result must mean exactly what the editor shows. If it
//   wouldn't (two blocks fusing, say), the merge throws instead of saving
//   something else; the draft stays on screen.
// - A table and the comment after it that keeps its column widths
//   (markdown-table-widths.ts) are one block: a width changed in the editor
//   is an edit to the table, and an unchanged one keeps the comment as written.
// - A picture's width comment straight after it (markdown-image-widths.ts)
//   is compared by its width, so one written by hand with other spacing
//   still matches the editor's and is kept as written.
// - A code fence's info string after the language (`title="app.js"`,
//   `{1,3}`) is something the editor can't hold: it loads only the
//   language. `meaning` leaves it out, so an untouched fence still matches
//   and is kept as written; `content` counts it, so a fence is never
//   swapped for the editor's copy that lost it.
// - Line endings: a Windows (CRLF) note compares as if it were LF, and what
//   the editor writes goes back in the document's own ending.
// - A link definition goes once nothing in the text uses it any more (no
//   reference to it and no link to its address): select all and delete
//   leaves an empty text, not an invisible definition.
import remarkGfm from 'remark-gfm'
import { GFM_OPTIONS } from './markdown-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { widthsAfterTable } from './markdown-table-widths'
import { formatImageWidth, parseImageWidth } from './markdown-image-widths'

type MdNode = {
  type: string
  position?: { start: { offset?: number }; end: { offset?: number } }
  children?: MdNode[]
  [key: string]: unknown
}

type Block = {
  type: string
  start: number
  end: number
  source: string
  key: string
  content: string
  // References (by identifier) and link or image addresses in the block;
  // for a definition, its own identifier and address.
  references: Set<string>
  urls: Set<string>
}

const processor = unified().use(remarkParse).use(remarkGfm, GFM_OPTIONS)

function parse(markdown: string): MdNode {
  return processor.runSync(processor.parse(markdown)) as unknown as MdNode
}

// Fields that are about how a node was written, not what it means.
const STYLE_ONLY = new Set(['position', 'data', 'spread', 'label', 'referenceType'])

// Fields the editor can't hold, so it loads a node without them: left out
// of `meaning` (the block the editor shows still matches its original) but
// counted by `content` (nothing is lost by writing the editor's copy).
const EDITOR_DROPS = new Set(['meta'])

// Nodes whose children are inline text: compared as runs of marked text.
const INLINE_PARENTS = new Set(['paragraph', 'heading', 'tableCell'])

// A reference link (or image) as the link it stands for, when its
// definition is in the document.
function resolved(node: MdNode, definitions: Map<string, MdNode>): MdNode {
  if (node.type !== 'linkReference' && node.type !== 'imageReference') return node
  const definition = definitions.get(String(node.identifier))
  if (!definition) return node
  return {
    type: node.type === 'linkReference' ? 'link' : 'image',
    url: definition.url,
    title: definition.title ?? null,
    alt: node.alt,
    children: node.children,
  }
}

// The mark an inline node puts on its text, or undefined for text itself.
function markOf(node: MdNode): string | undefined {
  if (node.type === 'strong' || node.type === 'emphasis' || node.type === 'delete') return node.type
  if (node.type === 'link') return `link ${JSON.stringify([node.url, node.title ?? null])}`
  return undefined
}

// Inline content as what a reader sees: each piece of text (or code, an
// image, a break) with the set of marks on it, whichever way they were
// nested. `**[a](u)**` and `[**a**](u)` are the same bold link; a link with
// no text shows nothing.
function runs(nodes: MdNode[], definitions: Map<string, MdNode>, marks: string[] = [], out: Record<string, unknown>[] = []) {
  for (const child of nodes) {
    const node = resolved(child, definitions)
    const mark = markOf(node)
    if (mark) {
      runs(node.children ?? [], definitions, [...marks, mark], out)
      continue
    }
    const set = [...new Set(marks)].sort()
    const last = out.at(-1)
    if (node.type === 'text' && last?.type === 'text' && JSON.stringify(last.marks) === JSON.stringify(set)) {
      last.value = String(last.value) + String(node.value)
    } else {
      out.push({ ...(meaning(node, definitions) as Record<string, unknown>), marks: set })
    }
  }
  return out
}

// A block's meaning as a comparable string: positions and source style
// dropped, a reference link resolved to the link it stands for, inline
// marks compared as a set, and a table's rows all as wide as its widest
// (GFM allows short rows; the editor pads them with empty cells).
function meaning(node: unknown, definitions: Map<string, MdNode>): unknown {
  if (Array.isArray(node)) return node.map((child) => meaning(child, definitions))
  if (!node || typeof node !== 'object') return node
  const md = resolved(node as MdNode, definitions)
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(md).sort()) {
    if (STYLE_ONLY.has(key) || EDITOR_DROPS.has(key)) continue
    const value = md[key]
    // CRLF and LF text mean the same.
    if (typeof value === 'string') out[key] = value.replace(/\r\n?/g, '\n')
    else out[key] = key === 'children' && INLINE_PARENTS.has(md.type) ? runs(md.children ?? [], definitions) : meaning(value, definitions)
  }
  if (LINE_PARENTS.has(md.type)) withoutEndSpaces(out.children as Record<string, unknown>[])
  return finish(md, out)
}

// Blocks whose spaces at either end mean nothing: the editor leaves them
// out of what it writes (rich-text-empty-paragraph.ts), so a note that
// holds one (`&#x20;` at a paragraph's start) still matches what it shows.
const LINE_PARENTS = new Set(['paragraph', 'heading'])

function withoutEndSpaces(children: Record<string, unknown>[]) {
  const first = children[0]
  if (first?.type === 'text') first.value = String(first.value).replace(/^[ \t]+/, '')
  const last = children.at(-1)
  if (last?.type === 'text') last.value = String(last.value).replace(/[ \t]+$/, '')
}

function finish(md: MdNode, out: Record<string, unknown>): unknown {
  if ((md.type === 'link' || md.type === 'image') && out.title === undefined) out.title = null
  if (md.type === 'html' && typeof out.value === 'string') {
    const width = parseImageWidth(out.value)
    if (width !== null) out.value = formatImageWidth(width)
  }
  if (md.type === 'table') {
    const rows = out.children as { children: unknown[] }[]
    const width = Math.max(0, ...rows.map((row) => row.children.length))
    for (const row of rows) {
      while (row.children.length < width) row.children.push({ children: [], type: 'tableCell' })
    }
    const align = (out.align as unknown[] | undefined) ?? []
    out.align = Array.from({ length: width }, (_value, index) => align[index] ?? null)
  }
  return out
}

// Everything in a block a reader could lose: its text (spacing aside),
// code, raw HTML, rules, and every other field `meaning` compares
// (addresses, alt text, a code block's language, a heading's level, task
// boxes), plus what the editor can't hold (`EDITOR_DROPS`). Taken from the
// node's own fields, so a field `meaning` compares can't be missed here.
// Not how any of it is marked or nested (a node's type), nor laid out.
function content(node: MdNode, definitions: Map<string, MdNode>): string {
  const md = resolved(node, definitions)
  let out = ''
  if (md.type === 'thematicBreak') out += '<hr>'
  for (const key of Object.keys(md).sort()) {
    if (key === 'type' || key === 'children' || STYLE_ONLY.has(key)) continue
    const value = md[key]
    if (value === null || value === undefined) continue
    // Text runs on across marks: `a *b*` and `**a b**` hold the same text.
    if (key === 'value' && typeof value === 'string') out += value.replace(/\s+/g, '')
    else out += `<${key}=${JSON.stringify(value)}>`
  }
  for (const child of md.children ?? []) out += content(child, definitions)
  return out
}

// For tests/markdown-merge.test.ts: every field `meaning` compares must be
// one `content` counts; the trimmed match pairs what the whole table pairs;
// a stretch parsed alone gives the blocks the whole parse gives. Not part
// of the package's exports.
export const mergeParts = { parse, meaning, content, match, parseBlocks, blocks }

// References and addresses a block uses (see `Block`).
function uses(node: MdNode, references: Set<string> = new Set(), urls: Set<string> = new Set()) {
  if (node.type === 'linkReference' || node.type === 'imageReference' || node.type === 'definition') {
    references.add(String(node.identifier))
  }
  if (typeof node.url === 'string') urls.add(node.url)
  for (const child of node.children ?? []) uses(child, references, urls)
  return { references, urls }
}

// The blocks of the texts merged lately, by text: an editor merges the
// same original and baseline against each edit, so each is parsed once
// per mount, not once per merge. A few, most recent last.
const PARSED = 8
const parsed = new Map<string, Block[]>()

function blocks(markdown: string): Block[] {
  const known = parsed.get(markdown)
  if (known) {
    parsed.delete(markdown)
    parsed.set(markdown, known)
    return known
  }
  const out = reparsed(markdown) ?? parseBlocks(markdown)
  parsed.set(markdown, out)
  if (parsed.size > PARSED) parsed.delete(parsed.keys().next().value as string)
  return out
}

/**
 * How many texts mergeMarkdown has parsed whole (`parses`) and how many
 * it parsed only the changed stretch of (`stretches`), for
 * tests/markdown-merge-budget.test.ts.
 */
export const mergeStats = { parses: 0, stretches: 0 }

// Below this, a text is parsed whole: it's quick, and the simplest.
const STRETCH_FROM = 20_000

// A text that differs from one parsed lately in one stretch (an edit): the
// blocks before and after that stretch are the earlier text's, moved by
// the length the edit added, and only the stretch is parsed. Null when
// that can't be trusted, and the text is parsed whole:
// - The stretch runs from the last block wholly before the edit to the
//   first wholly after it, and those two must parse back as they were (a
//   fence opened by the edit that swallows what follows, or a line that
//   turns the paragraph above into a heading, changes them).
// - A text with a link or footnote definition: it changes what every
//   reference in the text means (a footnote reference with no definition
//   in reach is plain text), wherever the edit is.
// The blocks are the ones the whole parse gives (tests/markdown-merge.test.ts
// "stretches").
function reparsed(markdown: string): Block[] | null {
  if (markdown.length < STRETCH_FROM) return null
  // The text parsed lately that shares the most with this one, at its
  // start and end.
  let base: { text: string; list: Block[]; prefix: number; suffix: number } | null = null
  for (const [text, list] of parsed) {
    if (list.some(definesLabel)) continue
    const limit = Math.min(text.length, markdown.length)
    let prefix = 0
    while (prefix < limit && text.charCodeAt(prefix) === markdown.charCodeAt(prefix)) prefix++
    let suffix = 0
    while (suffix < limit - prefix && text.charCodeAt(text.length - 1 - suffix) === markdown.charCodeAt(markdown.length - 1 - suffix)) suffix++
    if (!base || prefix + suffix > base.prefix + base.suffix) base = { text, list, prefix, suffix }
  }
  if (!base) return null
  const { text, list, prefix, suffix } = base
  const moved = markdown.length - text.length
  const editEnd = text.length - suffix
  // The last block that ends before the edit (with a character between),
  // and the first that starts after it.
  let left = -1
  while (left + 1 < list.length && list[left + 1].end < prefix) left++
  let right = left + 1
  while (right < list.length && list[right].start <= editEnd) right++
  if (right >= list.length) right = -1
  const from = left >= 0 ? list[left].start : 0
  const to = right >= 0 ? list[right].end + moved : markdown.length
  if (to < from) return null
  const stretch = parseBlocks(markdown, from, to)
  // Counted as a stretch, not a whole parse, once it's used.
  mergeStats.parses -= 1
  const same = (block: Block | undefined, was: Block, by: number) =>
    block !== undefined && block.type === was.type && block.start === was.start + by && block.end === was.end + by && block.key === was.key
  if (left >= 0 && !same(stretch[0], list[left], 0)) return null
  if (right >= 0 && !same(stretch.at(-1), list[right], moved)) return null
  if (stretch.some(definesLabel)) return null
  mergeStats.stretches += 1
  const after = right >= 0 ? list.slice(right + 1).map((block) => ({ ...block, start: block.start + moved, end: block.end + moved })) : []
  return [...list.slice(0, Math.max(left, 0)), ...stretch, ...after]
}

// A block that gives a label its meaning for references anywhere in the text.
const definesLabel = (block: Block) => block.type === 'definition' || block.type === 'footnoteDefinition'

// Where a block's first line starts: a block indented by a few spaces
// (CommonMark allows three) starts at its indent, so its source keeps it.
// Written after a block the editor wrote, `- a\n  - b` without its indent
// would be a nested list.
function lineStart(markdown: string, offset: number): number {
  let start = offset
  while (start > 0 && (markdown[start - 1] === ' ' || markdown[start - 1] === '\t')) start--
  return start === 0 || markdown[start - 1] === '\n' || markdown[start - 1] === '\r' ? start : offset
}

// The blocks of `markdown`, or of its stretch from `from` to `to` (parsed
// alone, its offsets counted in the whole text).
function parseBlocks(markdown: string, from = 0, to = markdown.length): Block[] {
  mergeStats.parses += 1
  const text = from === 0 && to === markdown.length ? markdown : markdown.slice(from, to)
  const tree = parse(text)
  const children = tree.children ?? []
  const definitions = new Map<string, MdNode>()
  // The first definition of a label is the one that counts (CommonMark).
  for (const child of children) {
    if (child.type === 'definition' && !definitions.has(String(child.identifier))) definitions.set(String(child.identifier), child)
  }
  const out: Block[] = []
  for (let index = 0; index < children.length; index++) {
    const child = children[index]
    // A table's widths are part of it: the comment is taken with the table.
    const widths = child.type === 'table' ? widthsAfterTable(child, children[index + 1]) : null
    const last = widths ? children[++index] : child
    const start = lineStart(markdown, from + (child.position?.start.offset ?? 0))
    const end = from + (last.position?.end.offset ?? 0)
    const key = meaning(child, definitions)
    out.push({
      type: child.type,
      start,
      end,
      source: markdown.slice(start, end),
      // Tables with no width set read as they always have.
      key: JSON.stringify(widths?.some((width) => width !== null) ? [key, widths] : key),
      content: content(child, definitions),
      ...uses(child),
    })
  }
  return out
}

// Longest common subsequence by meaning: which `to` block is which `from`
// block, as a map from `to` index to `from` index.
//
// The walk below picks the pairs: equal keys pair, else it steps past the
// `from` block when that loses no length (`lcs(i + 1, j) >= lcs(i, j + 1)`).
// A long note's edit leaves nearly every block where it was, so the table
// of lengths isn't built whole (3,600 blocks a side would be 13 million
// cells): the leading blocks both share pair at once, as the walk pairs
// them anyway, and for the shared trailing blocks S every length the walk
// asks for follows from S's size, since a shared tail adds exactly |S| to
// the longest common subsequence. Only the changed middle gets a table.
// The pairs are the ones the whole table gives, ties included
// (tests/markdown-merge.test.ts "match").
function match(from: Block[], to: Block[]): Map<number, number> {
  const pairs = new Map<number, number>()
  // Shared leading blocks.
  let start = 0
  while (start < from.length && start < to.length && from[start].key === to[start].key) {
    pairs.set(start, start)
    start++
  }
  // Shared trailing blocks (S), not overlapping the leading ones.
  let tail = 0
  while (tail < from.length - start && tail < to.length - start && from[from.length - 1 - tail].key === to[to.length - 1 - tail].key) tail++
  // The changed middles, and the table of their lengths.
  const a = from.length - start - tail
  const b = to.length - start - tail
  const width = b + 1
  const middle = new Int32Array((a + 1) * width)
  for (let i = a - 1; i >= 0; i--) {
    for (let j = b - 1; j >= 0; j--) {
      middle[i * width + j] =
        from[start + i].key === to[start + j].key ? middle[(i + 1) * width + j + 1] + 1 : Math.max(middle[(i + 1) * width + j], middle[i * width + j + 1])
    }
  }
  // lcs(from[start + i..], to[start + j..]): in the middles, the table plus
  // S; past one middle, the rest of S, all of it common.
  const lcs = (i: number, j: number) => {
    if (i < a && j < b) return middle[i * width + j] + tail
    return tail - Math.max(i - a, j - b, 0)
  }
  let i = 0
  let j = 0
  while (i < a + tail && j < b + tail) {
    if (from[start + i].key === to[start + j].key) {
      pairs.set(start + j, start + i)
      i++
      j++
    } else if (lcs(i + 1, j) >= lcs(i, j + 1)) i++
    else j++
  }
  return pairs
}

// The original blocks the editor shows: each matched one, and each run of
// unmatched ones between two matches that the editor shows its own way,
// with nothing lost, as the unmatched blocks it has between the same two.
// Those are written as the editor has them; a definition never is.
function shownOwnWay(originals: Block[], loaded: Block[], loadedToOriginal: Map<number, number>): Set<number> {
  const shown = new Set(loadedToOriginal.values())
  const anchors = [[-1, -1], ...[...loadedToOriginal].map(([to, from]) => [from, to]), [originals.length, loaded.length]]
  for (let k = 1; k < anchors.length; k++) {
    const [fromStart, toStart] = anchors[k - 1]
    const [fromEnd, toEnd] = anchors[k]
    // The original blocks between the two matches (not every block's
    // index each time: a long note has thousands of matches).
    const unmatched: number[] = []
    for (let index = fromStart + 1; index < fromEnd; index++) if (originals[index].type !== 'definition') unmatched.push(index)
    if (unmatched.length === 0) continue
    const before = unmatched.map((index) => originals[index].content).join('')
    const after = loaded
      .slice(toStart + 1, toEnd)
      .map((block) => block.content)
      .join('')
    if (before === after) for (const index of unmatched) shown.add(index)
  }
  return shown
}

// The original's blocks matched to the baseline's, and which the editor
// shows, worked out once per pair (both are the same for every merge an
// editor makes).
type Loaded = { loadedToOriginal: Map<number, number>; shown: Set<number> }
const loadedPairs = new WeakMap<Block[], WeakMap<Block[], Loaded>>()

function loadedAgainst(originals: Block[], loaded: Block[]): Loaded {
  let byLoaded = loadedPairs.get(originals)
  if (!byLoaded) loadedPairs.set(originals, (byLoaded = new WeakMap()))
  let pair = byLoaded.get(loaded)
  if (!pair) {
    const loadedToOriginal = match(originals, loaded)
    pair = { loadedToOriginal, shown: shownOwnWay(originals, loaded, loadedToOriginal) }
    byLoaded.set(loaded, pair)
  }
  return pair
}

export class MarkdownMergeError extends Error {
  constructor() {
    super("This text can't be saved without changing parts you didn't edit. Undo the last change, or edit it in the form.")
    this.name = 'MarkdownMergeError'
  }
}

// An item of the saved document: an original block (by index) or a block
// the editor wrote. `at` orders editor blocks among originals, for placing
// blocks the editor never saw.
type Item = { original: number; at: number } | { written: Block; at: number }

// The markers that tell a list from the one right beside it, by kind: a
// bullet, or what follows a number.
const BULLETS = ['-', '*', '+']
const NUMBER_ENDS = ['.', ')']

// The marker of a list's items; undefined for any other block.
function listMarker(block: Block | undefined): string | undefined {
  return block?.type === 'list' ? /^[ \t]*(?:\d+([.)])|([-*+]))/.exec(block.source)?.slice(1).find(Boolean) : undefined
}

// A list the editor wrote, each of its own items (not a nested list's)
// with `marker` in place of the one it has. One character for another, so
// nothing under an item moves.
function withListMarker(block: Block, marker: string): Block {
  const { source } = block
  let out = ''
  let copied = 0
  for (const item of parse(source).children?.[0].children ?? []) {
    let at = item.position?.start.offset ?? 0
    while (/\d/.test(source[at])) at++
    out += source.slice(copied, at) + marker
    copied = at + 1
  }
  return { ...block, source: out + source.slice(copied) }
}

// Gives each written list in a row of lists with an untouched one a marker
// its neighbours don't have, its own if it can. Outwards from the untouched
// lists, first the ones below each, then the ones above: a numbered list
// has only two markers, so each decides the next one's. A list with no
// marker left keeps its own, and the merge's guard refuses.
function tellListsApart(items: Item[], originals: Block[]) {
  const settled = items.map((item) => ('original' in item ? listMarker(originals[item.original]) : undefined))
  const settle = (k: number, beside: number) => {
    const item = items[k]
    const own = 'written' in item && settled[k] === undefined ? listMarker(item.written) : undefined
    const other = settled[beside]
    if (!('written' in item) || own === undefined || other === undefined) return
    const kind = BULLETS.includes(own) ? BULLETS : NUMBER_ENDS
    if (!kind.includes(other)) return
    const marker = [own, ...kind].find((one) => one !== settled[k - 1] && one !== settled[k + 1]) ?? own
    settled[k] = marker
    if (marker !== own) items[k] = { ...item, written: withListMarker(item.written, marker) }
  }
  for (let k = 1; k < items.length; k++) settle(k, k - 1)
  for (let k = items.length - 2; k >= 0; k--) settle(k, k + 1)
}

/**
 * The Markdown to save: `original` with the edits that turned `baseline`
 * (the editor's serialization as loaded) into `current` (its serialization
 * now), every unchanged top-level block kept as `original` wrote it.
 * Throws `MarkdownMergeError` rather than save something that means other
 * than `current`.
 */
export function mergeMarkdown(original: string, baseline: string, current: string): string {
  if (current === baseline) return original
  // The document's own line ending (its first), for what the editor
  // writes, which is always LF.
  const eol = original[original.indexOf('\n') - 1] === '\r' ? '\r\n' : '\n'
  const ownEnding = (text: string) => (eol === '\n' ? text : text.replace(/\r?\n/g, eol))

  const originals = blocks(original)
  const loaded = blocks(baseline)
  const edited = blocks(current)
  const { loadedToOriginal, shown } = loadedAgainst(originals, loaded)
  const editedToLoaded = match(loaded, edited)

  // Each edited block's original, if it is one unchanged.
  const sources = edited.map((_block, index) => {
    const loadedIndex = editedToLoaded.get(index)
    return loadedIndex === undefined ? undefined : loadedToOriginal.get(loadedIndex)
  })
  // A written block sits between the originals around it: the nearest
  // source before it and after it, found in one pass each way (text
  // written in this sitting can be thousands of blocks with no source).
  const before = new Array<number>(edited.length)
  for (let index = 0, last = -1; index < edited.length; index++) {
    before[index] = last
    last = sources[index] ?? last
  }
  const after = new Array<number>(edited.length)
  for (let index = edited.length - 1, next = originals.length; index >= 0; index--) {
    after[index] = next
    next = sources[index] ?? next
  }
  const items: Item[] = edited.map((block, index) => {
    const source = sources[index]
    if (source !== undefined) return { original: source, at: source }
    return { written: block, at: (before[index] + after[index]) / 2 }
  })

  // Blocks the editor never showed (definitions, and any block it dropped
  // part of): after whatever came before them in the original.
  originals.forEach((_block, index) => {
    if (shown.has(index)) return
    let position = 0
    for (let k = items.length - 1; k >= 0; k--) {
      if (items[k].at < index) {
        position = k + 1
        break
      }
    }
    items.splice(position, 0, { original: index, at: index })
  })

  // A definition the original used and nothing uses now (no reference to
  // it, no link to its address: the editor writes a reference link inline)
  // goes with the text that used it.
  const inText = (list: Block[]) => list.filter((block) => block.type !== 'definition')
  const usedBefore = new Set(inText(originals).flatMap((block) => [...block.references]))
  const kept = items.map((item) => ('original' in item ? originals[item.original] : item.written))
  const referencesNow = new Set(inText(kept).flatMap((block) => [...block.references]))
  const urlsNow = new Set(inText(kept).flatMap((block) => [...block.urls]))
  for (let k = items.length - 1; k >= 0; k--) {
    const block = kept[k]
    if (block.type !== 'definition') continue
    const [identifier] = block.references
    const [url] = block.urls
    if (usedBefore.has(identifier) && !referencesNow.has(identifier) && !urlsNow.has(url)) items.splice(k, 1)
  }

  tellListsApart(items, originals)

  let out = ''
  items.forEach((item, k) => {
    const previous = items[k - 1]
    if (!previous) {
      if ('original' in item && item.original === 0) out += original.slice(0, originals[0].start)
    } else if ('original' in previous && 'original' in item && item.original === previous.original + 1) {
      out += original.slice(originals[previous.original].end, originals[item.original].start)
    } else {
      out += eol + eol
    }
    out += 'original' in item ? originals[item.original].source : ownEnding(item.written.source)
  })
  // The document ends the way the original ended, whichever block is last
  // now: an edit to the last block adds no newline the person didn't type.
  // Text written from nothing ends the way the editor ends it.
  const ending =
    originals.length > 0
      ? original.slice(originals[originals.length - 1].end)
      : ownEnding(current.slice(edited.at(-1)?.end ?? current.length))
  if (items.length > 0) out += ending

  const saved = blocks(out)
    .filter((block) => block.type !== 'definition')
    .map((block) => block.key)
  const shownNow = edited.filter((block) => block.type !== 'definition').map((block) => block.key)
  if (JSON.stringify(saved) !== JSON.stringify(shownNow)) throw new MarkdownMergeError()
  return out
}

/**
 * An edit to save, or why it can't be: `read` gives the editor's
 * serialization now, and anything it or the merge throws (a refusal, or a
 * fault in either) comes back as `refused` rather than thrown, so the
 * editor reports every one and never loses one in a timer.
 */
export function mergeEdit(original: string, baseline: string, read: () => string): { saved: string } | { refused: unknown } {
  try {
    return { saved: mergeMarkdown(original, baseline, read()) }
  } catch (error) {
    return { refused: error }
  }
}

// One block of a rebased text, and the text it comes from.
type Piece = { from: 'mine' | 'theirs'; index: number; block: Block }

const keysOf = (list: readonly Block[]) => list.map((block) => block.key).join('\n')

/**
 * Both edits at once, block by block: `mine` and `theirs` each started from
 * `base` (the same saved text, edited in two places: this tab and another
 * tab, a phone or an AI chat). Every top-level block only one side changed
 * takes that side's change; a block neither changed keeps `theirs`'s own
 * bytes. Returns null when both changed the same stretch of blocks (or
 * both added text at the same place), when it can't be done without
 * losing one of them: the caller asks the person instead. A three-way
 * merge (diff3) over blocks matched by meaning, as `mergeMarkdown`
 * matches them; it never merges inside a block.
 */
export function rebaseMarkdown(base: string, mine: string, theirs: string): string | null {
  if (mine === base || mine === theirs) return theirs
  if (theirs === base) return mine
  // What's written goes in theirs's own line ending (the text it lands in).
  const eol = theirs[theirs.indexOf('\n') - 1] === '\r' ? '\r\n' : '\n'
  const ownEnding = (text: string) => text.replace(/\r?\n/g, eol)

  const based = blocks(base)
  const lists = { mine: blocks(mine), theirs: blocks(theirs) }
  const texts = { mine, theirs }
  const theirsAt = new Map([...match(based, lists.theirs)].map(([to, from]) => [from, to]))

  // Each side's changes, as stretches of the base replaced by its own
  // blocks (an insertion is an empty stretch).
  type Hunk = { side: Piece['from']; start: number; end: number; from: number; to: number }
  const hunks = (side: Piece['from']): Hunk[] => {
    const pairs = [...match(based, lists[side])].map(([to, from]) => [from, to]).sort((a, b) => a[0] - b[0])
    const out: Hunk[] = []
    let [b, s] = [-1, -1]
    for (const [nextB, nextS] of [...pairs, [based.length, lists[side].length]]) {
      if (nextB > b + 1 || nextS > s + 1) out.push({ side, start: b + 1, end: nextB, from: s + 1, to: nextS })
      ;[b, s] = [nextB, nextS]
    }
    return out
  }
  const keysIn = (hunk: Hunk) => keysOf(lists[hunk.side].slice(hunk.from, hunk.to))
  const mineHunks = hunks('mine')
  const theirsHunks = hunks('theirs')
  // Both changed the same stretch (or added at the same place) in
  // different ways: no merge. The same change on both sides is one.
  const kept: Hunk[] = [...theirsHunks]
  for (const ours of mineHunks) {
    const clash = theirsHunks.find(
      (other) => (ours.start < other.end && other.start < ours.end) || ours.start === other.start,
    )
    if (!clash) kept.push(ours)
    else if (clash.start !== ours.start || clash.end !== ours.end || keysIn(clash) !== keysIn(ours)) return null
  }
  // In base order; at one place, an insertion before a replacement.
  kept.sort((a, b) => a.start - b.start || a.end - b.end)

  const pieces: Piece[] = []
  const add = (from: Piece['from'], index: number) => pieces.push({ from, index, block: lists[from][index] })
  let next = 0
  const keepBase = (until: number) => {
    // Blocks no one changed: as theirs has them.
    for (; next < until; next++) add('theirs', theirsAt.get(next) as number)
  }
  for (const hunk of kept) {
    keepBase(hunk.start)
    for (let index = hunk.from; index < hunk.to; index++) add(hunk.side, index)
    next = Math.max(next, hunk.end)
  }
  keepBase(based.length)

  let out = ''
  pieces.forEach((piece, k) => {
    const previous = pieces[k - 1]
    const list = lists[piece.from]
    if (!previous) {
      if (piece.index === 0) out += ownEnding(texts[piece.from].slice(0, list[0].start))
    } else if (previous.from === piece.from && previous.index === piece.index - 1) {
      out += ownEnding(texts[piece.from].slice(list[previous.index].end, piece.block.start))
    } else {
      out += eol + eol
    }
    out += piece.from === 'theirs' ? piece.block.source : ownEnding(piece.block.source)
  })
  // The text ends the way theirs ends.
  if (pieces.length > 0) {
    const last = lists.theirs.at(-1)
    out += last ? theirs.slice(last.end) : ownEnding(mine.slice(lists.mine.at(-1)?.end ?? mine.length))
  }
  // Guard, as in mergeMarkdown: the result must read as exactly the blocks
  // picked (two blocks fusing across a seam would be something else).
  return keysOf(blocks(out)) === keysOf(pieces.map((piece) => piece.block)) ? out : null
}

/**
 * The document's own marks, for writing a block the person edited the way
 * the rest is written: its bullet (`-`, `*`, `+`) and its thematic break.
 */
export function markdownStyle(markdown: string): { bullet: '-' | '*' | '+'; rule: '-' | '*' | '_' } {
  const bullet = /^\s*([-*+])\s/m.exec(markdown)?.[1] as '-' | '*' | '+' | undefined
  const rule = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/m.exec(markdown)?.[1] as '-' | '*' | '_' | undefined
  return { bullet: bullet ?? '-', rule: rule ?? '-' }
}
