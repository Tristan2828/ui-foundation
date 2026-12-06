// The editor's links (milkdown-editor.tsx): what a link edit applies to,
// setting or removing one, and following one (Ctrl/Cmd+click).
import type { EditorState } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { linkHref } from '@/lib/link-href'
import type { PageLinkResolver } from '@/lib/page-link'
import { pageLinkInfo } from './rich-text-page-links'
import { isApple } from './rich-text-shortcuts'

// What a link edit applies to: the selection, or with nothing selected
// the whole link the caret is in (else just the caret), and the address it
// has now (`''` when none).
export type LinkTarget = { from: number; to: number; href: string }

export function linkTarget(state: EditorState): LinkTarget {
  const link = state.schema.marks.link
  const { from, to, empty, $from } = state.selection
  if (!empty) {
    let href = ''
    state.doc.nodesBetween(from, to, (node) => {
      const mark = link.isInSet(node.marks)
      if (mark && !href) href = String(mark.attrs.href)
    })
    return { from, to, href }
  }
  const mark = link.isInSet($from.marks())
  if (!mark) return { from, to, href: '' }
  const start = $from.start()
  let target: LinkTarget = { from, to, href: String(mark.attrs.href) }
  let runFrom = -1
  $from.parent.forEach((child, offset) => {
    const childFrom = start + offset
    const childTo = childFrom + child.nodeSize
    if (!mark.isInSet(child.marks)) {
      runFrom = -1
      return
    }
    if (runFrom < 0) runFrom = childFrom
    if (runFrom <= from && from <= childTo) target = { from: runFrom, to: childTo, href: target.href }
  })
  return target
}

// Following a link. In text that can be edited, a click (or a tap) on a
// link puts the caret in its words, as anywhere else in the text; Ctrl+click
// (Cmd+click on a Mac) opens it in a new tab, and so does Open Link in the
// link box (Ctrl/Cmd+K). In read-only text a plain click opens it too, where the
// browser would otherwise follow it in this tab. Never when the click is
// Shift's or Alt's, or ends a drag; the address goes through linkHref
// again, so a link that came in with the Markdown can't run code
// (`javascript:`) either: that one opens nothing.
//
// The editor's own handling of a Ctrl/Cmd+click is to select the block
// clicked (ProseMirror's node selection), which left the click with a
// selection and nothing followed: `holdFollowPress` keeps that press from
// the editor, so the caret and the selection stay where they were.
//
// A page link (`pageLink`) opens its page in this tab instead (`open`:
// the router's, when there is one), on a plain click as well: it's drawn
// as a page, not as words. A removed page's link opens nothing.
//
// A drag is told by the pointer moving between the press and the click,
// not only by the words it chose: whether a drag selects is the editor's
// and the browser's call (prosemirror-view 1.43, handling the mouse
// itself, leaves the caret where a drag with a mouse on a phone ended).
const presses = new WeakMap<EditorView, { x: number; y: number }>()
const DRAG_SLOP = 4

/** Ctrl on Windows and Linux, Cmd on a Mac: the key held to open a link from editable text. */
export function followKeyHeld(event: MouseEvent): boolean {
  return isApple() ? event.metaKey : event.ctrlKey
}

/** What a link in editable text says on hover: its address, and how to open it. */
export function followHint(href: string): string {
  return `${href}\n${isApple() ? '⌘' : 'Ctrl'}+click to open`
}

/** The link the event is on, inside this editor, if any. */
function linkAt(view: EditorView, event: Event): Element | null {
  const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
  return anchor && view.dom.contains(anchor) ? anchor : null
}

/** Opens a link's address in a new tab, if it's one a link may have. */
export function openLinkInNewTab(written: string): boolean {
  const href = linkHref(written)
  if (!href) return false
  window.open(href, '_blank', 'noopener,noreferrer')
  return true
}

/** Where the mouse went down in the editor: `followLink` doesn't follow a drag. */
export function notePress(view: EditorView, event: MouseEvent) {
  presses.set(view, { x: event.clientX, y: event.clientY })
}

/**
 * A Ctrl/Cmd+press on a link, taken from the editor (true) so it doesn't
 * select the block: the click that follows opens the link.
 */
export function holdFollowPress(view: EditorView, event: MouseEvent): boolean {
  if (event.button !== 0 || event.shiftKey || event.altKey || !followKeyHeld(event)) return false
  if (!linkAt(view, event)) return false
  event.preventDefault()
  return true
}

/** The words a hover is over say how to open the link, in editable text (`followHint`). */
export function linkHintAt(view: EditorView, event: MouseEvent, pages: PageLinkResolver | undefined): string | null {
  if (!view.editable) return null
  const anchor = linkAt(view, event)
  if (!anchor) return null
  const written = anchor.getAttribute('href') ?? ''
  if (pageLinkInfo(pages, written)) return null
  const href = linkHref(written)
  return href ? followHint(href) : null
}

export function followLink(
  view: EditorView,
  event: MouseEvent,
  pages: { resolve: PageLinkResolver | undefined; open: (href: string) => void },
): boolean {
  if (event.button !== 0 || event.shiftKey || event.altKey) return false
  const anchor = linkAt(view, event)
  if (!anchor) return false
  const held = followKeyHeld(event)
  if (!held && !view.state.selection.empty) return false
  const press = presses.get(view)
  if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRAG_SLOP) return false
  const written = anchor.getAttribute('href') ?? ''
  const page = pageLinkInfo(pages.resolve, written)
  if (page) {
    event.preventDefault()
    if (page.removed) return false
    const href = linkHref(written)
    if (!href) return false
    pages.open(href)
    return true
  }
  // Editable text: a plain click is the caret's.
  if (view.editable && !held) return false
  event.preventDefault()
  return openLinkInNewTab(written)
}

// Sets (or, with `href` empty, removes) the link on the target. With
// nothing selected and no link there, the address goes in as the link's
// own text.
export function applyLink(view: EditorView, target: LinkTarget, href: string) {
  const link = view.state.schema.marks.link
  const tr = view.state.tr
  if (target.from === target.to) {
    if (!href) return
    tr.insertText(href, target.from).addMark(target.from, target.from + href.length, link.create({ href }))
  } else {
    tr.removeMark(target.from, target.to, link)
    if (href) tr.addMark(target.from, target.to, link.create({ href }))
  }
  view.dispatch(tr.scrollIntoView())
}
