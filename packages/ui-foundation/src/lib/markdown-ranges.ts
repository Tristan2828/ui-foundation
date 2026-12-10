// A range never wraps at its dash: `2–3×/day`, `10–12`, `Mon–Fri` stay
// on one line, in block and `inline` text alike. A rehype step after the
// others: each range's dash and the characters either side of it go in
// a `<span data-range>` the stylesheet keeps from wrapping
// (`white-space: nowrap`), so the line breaks at a space before or after
// the range instead. The text itself is never changed, and nothing
// invisible is added, so a copied range is what was written.
//
// A range is an en dash (–) between two non-spaces, or a hyphen between
// two digits (`10-12`). A hyphen between letters (`well-known`) and an em
// dash (punctuation, `words—words`) still wrap after the dash. Code, in
// a line or a block, is never touched.

type Node = {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: Node[]
}

// One or more dashes, each with a non-space on both sides: `1–2–3` is one span.
export const RANGE = /\S(?:–\S|(?<=\d)-\d)+/g

const SKIP = new Set(['code', 'pre'])

function split(value: string): Node[] | null {
  RANGE.lastIndex = 0
  if (!RANGE.test(value)) return null
  RANGE.lastIndex = 0
  const out: Node[] = []
  let at = 0
  for (const match of value.matchAll(RANGE)) {
    const start = match.index ?? 0
    if (start > at) out.push({ type: 'text', value: value.slice(at, start) })
    out.push({
      type: 'element',
      tagName: 'span',
      properties: { dataRange: '', className: ['whitespace-nowrap'] },
      children: [{ type: 'text', value: match[0] }],
    })
    at = start + match[0].length
  }
  if (at < value.length) out.push({ type: 'text', value: value.slice(at) })
  return out
}

function walk(node: Node) {
  if (!node.children || SKIP.has(node.tagName ?? '')) return
  const next: Node[] = []
  for (const child of node.children) {
    const parts = child.type === 'text' ? split(child.value ?? '') : null
    if (parts) next.push(...parts)
    else {
      walk(child)
      next.push(child)
    }
  }
  node.children = next
}

/** The rehype plugin: wraps each range so it never wraps at its dash. */
export function rehypeRanges() {
  return (tree: Node) => walk(tree)
}
