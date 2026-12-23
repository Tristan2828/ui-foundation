// Where the caret is in a block of text, kept across the control starting
// over (editable-value.tsx): a value saved elsewhere reloading under the
// caret, and a click-to-open note opening where it was clicked,
// the read view's text becoming the editor's.
//
// A spot is the innermost block holding the caret (a paragraph, a list
// item's text, a heading, a cell), told apart by its text and which of
// the blocks with that text it is, and the caret's offset in its text.
// Matching by text, not position, survives the read view and the editor
// nesting blocks differently (a tight list's item is a paragraph in the
// editor); the block's place among all blocks is the fallback when its
// text changed (the reload changed that block).
//
// A field that starts over while the focus is elsewhere (a note behind
// another tab, a search box beside it) keeps its caret too. The page's
// selection is somewhere else then, so the editor says where its own caret
// is, and the one that takes its place puts it there itself as it's built:
// no focus taken, nothing scrolled. EditableValue gives its control a
// CaretKeeper for that (`CaretKeeperContext`).
import { createContext } from 'react'

const BLOCKS = 'p, li, h1, h2, h3, h4, h5, h6, pre, blockquote, td, th, dt, dd, summary'

export type CaretSpot = {
  /** The block's text. */
  text: string
  /** Which of the blocks with that text it is (0 for the first). */
  nth: number
  /** Its place among all the blocks: the fallback when no block has its text. */
  index: number
  /** The caret's offset in the block's text. */
  offset: number
}

// The blocks that hold no other block: the ones text is typed into.
function leafBlocks(root: Element): Element[] {
  return [...root.querySelectorAll(BLOCKS)].filter((block) => !block.querySelector(BLOCKS))
}

function spotIn(root: Element, node: Node, offset: number): CaretSpot | null {
  const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement
  const blocks = leafBlocks(root)
  const block = blocks.find((candidate) => candidate.contains(element))
  if (!block) return null
  const text = block.textContent ?? ''
  const range = document.createRange()
  range.setStart(block, 0)
  range.setEnd(node, offset)
  return {
    text,
    nth: blocks.filter((candidate) => (candidate.textContent ?? '') === text).indexOf(block),
    index: blocks.indexOf(block),
    offset: range.toString().length,
  }
}

/** The caret's spot in `root`, or null when it isn't in a block there. */
export function caretSpot(root: Element): CaretSpot | null {
  const selection = document.getSelection()
  if (!selection?.anchorNode || !root.contains(selection.anchorNode)) return null
  return spotIn(root, selection.anchorNode, selection.anchorOffset)
}

/** The spot a click at (x, y) points at in `root` (the read view). */
export function spotAtPoint(root: Element, x: number, y: number): CaretSpot | null {
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
    caretRangeFromPoint?: (x: number, y: number) => Range | null
  }
  const position = doc.caretPositionFromPoint?.(x, y)
  if (position) return root.contains(position.offsetNode) ? spotIn(root, position.offsetNode, position.offset) : null
  const range = doc.caretRangeFromPoint?.(x, y)
  if (range) return root.contains(range.startContainer) ? spotIn(root, range.startContainer, range.startOffset) : null
  return null
}

/** The spot of a point in `root`'s DOM, or null when it isn't in a block there. */
export function spotAt(root: Element, node: Node, offset: number): CaretSpot | null {
  return root.contains(node) ? spotIn(root, node, offset) : null
}

/** Where `spot` is in `root` now: its block and the point in it. Null when `root` has no blocks yet. */
export function findSpot(root: Element, spot: CaretSpot): { block: Element; node: Node; offset: number } | null {
  const blocks = leafBlocks(root)
  if (blocks.length === 0) return null
  const same = blocks.filter((block) => (block.textContent ?? '') === spot.text)
  const block = same[Math.min(spot.nth, same.length - 1)] ?? blocks[Math.min(spot.index, blocks.length - 1)]
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  let left = Math.min(spot.offset, (block.textContent ?? '').length)
  let node: Node | null = walker.nextNode()
  let target: { node: Node; offset: number } = { node: block, offset: 0 }
  while (node) {
    const length = node.textContent?.length ?? 0
    if (left <= length) {
      target = { node, offset: left }
      break
    }
    left -= length
    const next = walker.nextNode()
    if (!next) target = { node, offset: length }
    node = next
  }
  return { block, ...target }
}

/**
 * Puts the caret at `spot` in an editable `root` and brings its block into
 * view if it isn't (no jump when it is). False when `root` has no blocks yet.
 */
export function placeCaret(root: HTMLElement, spot: CaretSpot): boolean {
  const found = findSpot(root, spot)
  if (!found) return false
  const { block } = found
  if (document.activeElement !== root) root.focus({ preventScroll: true })
  document.getSelection()?.collapse(found.node, found.offset)
  const box = block.getBoundingClientRect()
  if (box.bottom < 0 || box.top > window.innerHeight) block.scrollIntoView({ block: 'center' })
  return true
}

/**
 * Puts the caret at `spot` once the editor in `container` has drawn its
 * text (a rich-text editor builds itself a moment after it mounts), then
 * once more in the frame after, past the editor's own first focus.
 */
export function placeCaretWhenReady(container: () => Element | null, spot: CaretSpot, frames = 60): () => void {
  let left = frames
  let placed = false
  let handle = 0
  // Once the person acts (a key, a click), the caret is theirs.
  const stop = () => {
    cancelAnimationFrame(handle)
    document.removeEventListener('keydown', stop, true)
    document.removeEventListener('pointerdown', stop, true)
  }
  const step = () => {
    const editable = container()?.querySelector<HTMLElement>('[contenteditable="true"]')
    if (editable && placeCaret(editable, spot)) {
      if (placed) return stop()
      placed = true
    }
    if (--left > 0) handle = requestAnimationFrame(step)
    else stop()
  }
  document.addEventListener('keydown', stop, true)
  document.addEventListener('pointerdown', stop, true)
  handle = requestAnimationFrame(step)
  return stop
}

/**
 * A field's caret, kept while its editor starts over without the focus.
 * EditableValue makes one per field; the editor in it reports its caret
 * and, taking another's place, asks where to put its own.
 */
export class CaretKeeper {
  private reader: (() => CaretSpot | null) | null = null
  private kept: { spot: CaretSpot | null } | null = null

  /** The editor in the field says where its caret is, focused or not. Returns its withdrawal. */
  report(read: () => CaretSpot | null): () => void {
    this.reader = read
    return () => {
      if (this.reader === read) this.reader = null
    }
  }

  /** Where the editor's caret is now: null when it's in no block, undefined with no editor up. */
  read(): CaretSpot | null | undefined {
    return this.reader?.()
  }

  /**
   * The field starts over without the focus, its caret read just before.
   * With no editor up to read (one already on its way), what was noted for
   * that one stays.
   */
  keep(spot: CaretSpot | null | undefined) {
    if (spot !== undefined) this.kept = { spot }
  }

  /** Whether the editor being drawn takes the place of one that didn't have the focus, so it mustn't take it. */
  get keeping(): boolean {
    return this.kept !== null
  }

  /** What was noted, once: the editor puts its caret there, or leaves the focus alone when there's no spot. */
  take(): { spot: CaretSpot | null } | null {
    const kept = this.kept
    this.kept = null
    return kept
  }
}

export const CaretKeeperContext = createContext<CaretKeeper | null>(null)
