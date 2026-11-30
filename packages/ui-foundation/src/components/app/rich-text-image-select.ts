// Which image the rich-text editor's selection is, and its description
// set (rich-text-image-box.tsx draws the button and the box). DOM-free
// but the image's element, so its rules are unit tested in node
// (tests/rich-text-image-select.test.ts).
import { NodeSelection, type EditorState } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import type { BoxAnchor } from './rich-text-box-anchor'

/** The image the selection is, with where it is and what it says now. */
export type SelectedImage = { pos: number; alt: string }

/** The selected image, when the selection is one image and nothing else. */
export function selectedImage(state: EditorState): SelectedImage | null {
  const { selection } = state
  if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'image') return null
  return { pos: selection.from, alt: String(selection.node.attrs.alt ?? '') }
}

/**
 * A tap on an image selects it, as a click does. ProseMirror leaves a
 * touch's selection to the browser, which puts the caret beside an image.
 */
export function selectTappedImage(view: EditorView, event: Event): void {
  const target = event.target
  if (!view.editable || !(target instanceof HTMLImageElement) || !view.dom.contains(target)) return
  const pos = view.posAtDOM(target, 0)
  const node = view.state.doc.nodeAt(pos)
  if (node?.type.name !== 'image') return
  const { selection } = view.state
  if (selection instanceof NodeSelection && selection.from === pos) return
  view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
}

/** The description set on the image at `pos`, as one step (one undo), the image kept selected. */
export function setImageDescription(view: Pick<EditorView, 'state' | 'dispatch'>, pos: number, description: string): boolean {
  const node = view.state.doc.nodeAt(pos)
  if (!node || node.type.name !== 'image') return false
  const alt = description.replace(/\s+/g, ' ').trim()
  if (alt === node.attrs.alt) return true
  view.dispatch(view.state.tr.setNodeAttribute(pos, 'alt', alt))
  return true
}

/** The image's element on screen, for the button and the box. */
export function imageElement(view: EditorView, pos: number): HTMLElement | null {
  const dom = view.nodeDOM(pos)
  return dom instanceof HTMLElement ? dom : null
}

/** The box's anchor: the image itself (the box opens under it). */
export function imageAnchor(view: EditorView, pos: number): BoxAnchor {
  return {
    getBoundingClientRect: () => {
      const image = imageElement(view, pos)?.getBoundingClientRect()
      return image ? new DOMRect(image.left, image.top, image.width, image.height) : new DOMRect()
    },
    contextElement: view.dom,
  }
}
