// A code block's colours: lowlight (highlight.js's grammars) reads the
// code, and this turns what it finds into runs of the text, each with one
// syntax token (keyword, string, comment, number, function, type,
// attribute), so the editor (rich-text-code-block.ts, as decorations) and
// <Markdown> (code-block.tsx, as spans) colour a block alike. Each token
// is a theme colour of its own (styles/theme.css "Code in written text",
// design-language.md "Written text (notes)").
//
// The grammars are their own chunk (about 60 KB gzipped), loaded the first
// time a block with a language in the list needs them
// (code-highlight-grammars.ts): text with no code, or none with a
// language, never loads them. A block shows plain until they're here.
import type { createLowlight } from 'lowlight'
import { codeLanguage } from './code-languages'

/** lowlight, with the `common` grammars registered. */
export type CodeHighlighter = ReturnType<typeof createLowlight>

/** The colours a code block's text can take. */
export const SYNTAX_TOKENS = ['keyword', 'string', 'comment', 'number', 'function', 'type', 'attribute'] as const
export type SyntaxToken = (typeof SYNTAX_TOKENS)[number]

/** Each token's classes: its colour (a theme token), and comments in italic. */
export const SYNTAX_CLASS: Record<SyntaxToken, string> = {
  keyword: 'text-syntax-keyword',
  string: 'text-syntax-string',
  comment: 'text-syntax-comment italic',
  number: 'text-syntax-number',
  function: 'text-syntax-function',
  type: 'text-syntax-type',
  attribute: 'text-syntax-attribute',
}

// highlight.js's scopes (its `hljs-*` classes), each to the token it's
// drawn in. A scope that isn't here (params, punctuation, operators, a
// tag's brackets) takes the colour of the scope around it, else the
// text's own.
const SCOPE_TOKEN: Record<string, SyntaxToken> = {
  keyword: 'keyword',
  'selector-tag': 'keyword',
  name: 'keyword',
  meta: 'keyword',
  doctag: 'keyword',
  string: 'string',
  regexp: 'string',
  char: 'string',
  'template-tag': 'string',
  addition: 'string',
  link: 'string',
  comment: 'comment',
  quote: 'comment',
  number: 'number',
  literal: 'number',
  symbol: 'number',
  bullet: 'number',
  deletion: 'number',
  title: 'function',
  section: 'function',
  type: 'type',
  built_in: 'type',
  attr: 'attribute',
  attribute: 'attribute',
  property: 'attribute',
  variable: 'attribute',
  'template-variable': 'attribute',
  'selector-id': 'attribute',
  'selector-class': 'attribute',
  'selector-attr': 'attribute',
  'selector-pseudo': 'attribute',
}

// One element's token, from its classes: `hljs-title class_` (a class's
// name) is a type, `hljs-variable language_` (`this`, `self`) a keyword
// and `hljs-variable constant_` a constant.
function tokenOf(classes: readonly string[]): SyntaxToken | null {
  const scope = classes[0]?.startsWith('hljs-') ? classes[0].slice(5) : null
  if (!scope) return null
  if (scope === 'title' && classes.includes('class_')) return 'type'
  if (scope === 'variable' && classes.includes('language_')) return 'keyword'
  if (scope === 'variable' && classes.includes('constant_')) return 'number'
  return SCOPE_TOKEN[scope] ?? null
}

/** A run of a code block's text in one token: offsets into the code, `to` exclusive. */
export type CodeRun = { from: number; to: number; token: SyntaxToken }

// What lowlight hands back: a hast tree of spans and text.
type HastNode = { type: string; value?: string; properties?: { className?: unknown }; children?: HastNode[] }

/**
 * The coloured runs of `code` as `language` (a fence's language: `py`
 * works as Python), in order, none overlapping; text in no token isn't in
 * a run. Empty when the language isn't one in the list, or is plain text.
 */
export function codeRuns(highlighter: CodeHighlighter, language: string | null | undefined, code: string): CodeRun[] {
  const known = codeLanguage(language)
  if (!known || !code) return []
  let tree: HastNode
  try {
    tree = highlighter.highlight(known.id, code) as HastNode
  } catch {
    return []
  }
  const runs: CodeRun[] = []
  let at = 0
  const walk = (node: HastNode, token: SyntaxToken | null) => {
    if (node.type === 'text') {
      const length = node.value?.length ?? 0
      if (token && length > 0) {
        const last = runs.at(-1)
        if (last && last.to === at && last.token === token) last.to += length
        else runs.push({ from: at, to: at + length, token })
      }
      at += length
      return
    }
    const classes = Array.isArray(node.properties?.className) ? (node.properties.className as string[]) : []
    const own = node.type === 'element' ? tokenOf(classes) : null
    for (const child of node.children ?? []) walk(child, own ?? token)
  }
  walk(tree, null)
  return runs
}

let loaded: CodeHighlighter | null = null
let loading: Promise<CodeHighlighter> | null = null
const listeners = new Set<() => void>()

/** The highlighter, loading its grammars the first time; a failed load is tried again by the next call. */
export function loadCodeHighlighter(): Promise<CodeHighlighter> {
  if (loaded) return Promise.resolve(loaded)
  loading ??= import('./code-highlight-grammars').then(
    (module) => {
      loaded = module.highlighter
      for (const listener of listeners) listener()
      return module.highlighter
    },
    (error: unknown) => {
      loading = null
      throw error
    },
  )
  return loading
}

/** The highlighter if its grammars have loaded, else `null`. */
export function loadedCodeHighlighter(): CodeHighlighter | null {
  return loaded
}

/** Called once the grammars have loaded; returns its unsubscribe. */
export function onCodeHighlighterLoaded(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
