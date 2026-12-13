// A picture's width, kept in the Markdown as a comment straight after it,
// in pixels:
//
//   ![Fuse box](/api/files/12/content)<!-- image width: 320 -->
//
// Markdown has nowhere to put a picture's size, and the picture has to
// stay a picture to everything else that reads it: a comment hides itself
// on GitHub and in other renderers, which show the picture alone. No
// comment is the picture's own size.
//
// Neither renderer shows the comment: `remarkImageWidths` takes it off the
// tree and puts the width on the picture before it (the editor's parser
// reads `width`; the read view's HTML takes `hProperties`). A comment that
// isn't this one, or isn't straight after a picture (on the same line), is
// any other raw HTML: shown as its characters, never lost. Both draw the
// picture at that width or the column's, whichever is less, its height
// following (`max-width: 100%`, `height: auto`), on paper too.
//
// The sizes a dragged edge catches on and the picture's bar offers are the
// design language's (IMAGE_SIZES); a width is never wider than the
// picture's own pixels where the editor knows them.

export const MIN_IMAGE_WIDTH = 48
export const MAX_IMAGE_WIDTH = 4000

/** The sizes the picture's bar sets and a dragged edge catches on, within `IMAGE_CATCH` pixels. */
export const IMAGE_SIZES = [
  { label: 'Small', width: 240 },
  { label: 'Medium', width: 480 },
  { label: 'Large', width: 720 },
] as const

export const IMAGE_CATCH = 16

/** A width within the limits, whole pixels. */
export function clampImageWidth(width: number): number {
  return Math.min(MAX_IMAGE_WIDTH, Math.max(MIN_IMAGE_WIDTH, Math.round(width)))
}

/**
 * A dragged width: within the limits and no wider than `most` (the
 * picture's own pixels, the column), and on a size when it's that close
 * to one that fits.
 */
export function catchImageWidth(width: number, most: number = MAX_IMAGE_WIDTH): { width: number; size: string | null } {
  const top = Math.max(MIN_IMAGE_WIDTH, Math.min(most, MAX_IMAGE_WIDTH))
  const clamped = Math.min(top, clampImageWidth(width))
  const size = IMAGE_SIZES.find((one) => one.width <= top && Math.abs(one.width - clamped) <= IMAGE_CATCH)
  return size ? { width: size.width, size: size.label } : { width: clamped, size: null }
}

/** The size a width is, or null when it's none of them. */
export function imageSizeName(width: number | null | undefined): string | null {
  return IMAGE_SIZES.find((one) => one.width === width)?.label ?? null
}

const COMMENT = /^<!--\s*image width:\s*(\d+)\s*-->$/

/** The width a comment gives, or null when it isn't one of these. */
export function parseImageWidth(comment: string): number | null {
  const found = COMMENT.exec(comment.trim())
  return found ? clampImageWidth(Number(found[1])) : null
}

/** The comment for a width. */
export function formatImageWidth(width: number): string {
  return `<!-- image width: ${clampImageWidth(width)} -->`
}

// The little of the Markdown tree (mdast) read and changed here.
type MdNode = {
  type: string
  value?: string
  children?: MdNode[]
  data?: Record<string, unknown>
  [key: string]: unknown
}

function walk(parent: MdNode) {
  const children = parent.children
  if (!children) return
  for (let index = 0; index < children.length; index++) {
    const node = children[index]
    if (node.type !== 'image') {
      walk(node)
      continue
    }
    const next = children[index + 1]
    const width = next?.type === 'html' && typeof next.value === 'string' ? parseImageWidth(next.value) : null
    if (width === null) continue
    node.width = width
    const data = node.data ?? {}
    node.data = { ...data, hProperties: { ...(data.hProperties as Record<string, unknown> | undefined), width, dataWidth: String(width) } }
    children.splice(index + 1, 1)
  }
}

/** Takes each picture's width comment off the tree and puts its width on the picture. */
export function remarkImageWidths() {
  return (tree: unknown) => walk(tree as MdNode)
}
