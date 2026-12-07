// lowlight with highlight.js's `common` grammars: its own chunk, loaded
// only through loadCodeHighlighter (code-highlight.ts), the first time a
// code block with a language needs it. Import it nowhere else.
import { common, createLowlight } from 'lowlight'

export const highlighter = createLowlight(common)
