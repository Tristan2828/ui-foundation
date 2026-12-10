// GitHub-flavoured Markdown as the package reads it, the same in every
// parser (the renderer, the editor, and the helpers that find tasks, folds
// and headings by offset), so they all agree on what the text holds.
//
// Only `~~words~~` strikes through. A single tilde is how people write
// "about" or a range (`2~3 to 5~6 times`), so remark-gfm's single-tilde
// strikethrough is off: those words read as written. The editor writes a
// strikethrough as `~~` anyway.
import remarkGfm, { type Options } from 'remark-gfm'
import type { Pluggable } from 'unified'

export const GFM_OPTIONS: Options = { singleTilde: false }

/** remark-gfm with the package's options, for a unified pipeline or react-markdown. */
export const remarkGfmPlugin: Pluggable = [remarkGfm, GFM_OPTIONS]

// What a serializer's text handler is handed, as far as this needs it
// (mdast-util-to-markdown's `State` and `Info`).
type UnsafePattern = { character: string; before?: string; after?: string; [key: string]: unknown }
type SerializeState = { unsafe: UnsafePattern[]; safe: (value: string, info: unknown) => string }

/**
 * Writes a text node with a lone `~` left as typed. GFM's serializer
 * escapes every `~` in running text (`\~`), as if a single tilde could
 * strike through; with `singleTilde: false` only a pair can, so this
 * escapes a `~` only when another `~` follows it. Used as the editor's
 * `text` handler, so an edited paragraph keeps "About ~5 to ~6".
 */
export function textKeepingLoneTilde(node: { value: string }, _parent: unknown, state: SerializeState, info: unknown): string {
  const saved = state.unsafe
  state.unsafe = saved.map((pattern) =>
    pattern.character === '~' && pattern.before === undefined && pattern.after === undefined ? { ...pattern, after: '~' } : pattern,
  )
  try {
    return state.safe(node.value, info)
  } finally {
    state.unsafe = saved
  }
}
