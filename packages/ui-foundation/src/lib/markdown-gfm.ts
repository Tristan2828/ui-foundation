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
