// The editor's links (milkdown-editor.tsx): what a link edit applies to,
// setting or removing one, and following one on a click.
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

// A click (or a tap) on a link opens it in a new tab, the way the read
// view's links open (markdown.tsx), so notes that are always the editor
// still work as notes; so does Ctrl+click (Cmd+click on a Mac), and Open
// Link in the link box (Ctrl/Cmd+K, rich-text-link-box.tsx). Not when the
// click chose words (a drag ends in a click too), extends the selection
// (Shift) or is Alt's; the address goes through linkHref again, so a link
// that came in with the Markdown can't run code (`javascript:`) either:
// that one opens nothing. Read-only too, where the browser would
// otherwise follow it in this tab. To edit a link's words, put the caret
// in them from the keyboard or drag over them; Ctrl/Cmd+K edits its
// address.
//
// The editor's own handling of a Ctrl/Cmd+press is to select the block
// clicked (ProseMirror's node selection), which left the click with a
// selection and nothing followed: `holdFollowPress` keeps that press from
// the editor, so the link opens and the caret stays where it was.
//
// A page link (`pageLink`) opens its page in this tab instead (`open`:
// the router's, when there is one), and a removed page's link opens
// nothing.
//
// A drag is told by the pointer moving between the press and the click,
// not only by the words it chose: whether a drag selects is the editor's
// and the browser's call (prosemirror-view 1.43, handling the mouse
// itself, leaves the caret where a drag with a mouse on a phone ended).
const presses = new WeakMap<EditorView, { x: number; y: number }>()
const DRAG_SLOP = 4

/** Ctrl on Windows and Linux, Cmd on a Mac: the key a click on a link may hold. */
export function followKeyHeld(event: MouseEvent): boolean {
  return isApple() ? event.metaKey : event.ctrlKey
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

export function followLink(
  view: EditorView,
  event: MouseEvent,
  pages: { resolve: PageLinkResolver | undefined; open: (href: string) => void },
): boolean {
  if (event.button !== 0 || event.shiftKey || event.altKey) return false
  const anchor = linkAt(view, event)
  if (!anchor) return false
  // A Ctrl/Cmd+press kept the selection as it was (holdFollowPress).
  if (!followKeyHeld(event) && !view.state.selection.empty) return false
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
