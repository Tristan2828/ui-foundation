// A code block in written text, as <Markdown> draws it, and the parts the
// rich-text editor's block shares with it (its language's label and row),
// so a note reads the same either way: the code on
// --muted in the mono face, coloured by its language
// (src/lib/code-highlight.ts), and the language's name at its top right.
// A block with no language, or one not in the list, is plain; one not in
// the list still shows the fence's word. Neither the label nor the
// editor's picker is printed. A line wider than the text scrolls the code
// sideways, and only while one does the code is a tab stop and a region
// named for its language and first line, which the arrow keys scroll
// (prose-table-scroll.ts).
import { useEffect, useMemo, useRef, type ComponentProps, type ReactNode } from 'react'
import { cn } from 'cn'
import { useCodeHighlighter } from '@/hooks/use-code-highlighter'
import { codeRuns, SYNTAX_CLASS, type CodeRun } from '@/lib/code-highlight'
import { codeLanguage, codeLanguageLabel } from '@/lib/code-languages'
import { codeScrollName, SIDE_SCROLL_FOCUS, watchSideScroll } from './prose-table-scroll'

/** The row above a block's code that holds its language (the editor's node view draws the same). */
export const CODE_LANGUAGE_ROW = 'flex justify-end px-1.5 pt-1.5 print:hidden'

/** The language's name, read-only: as tall as the editor's picker, so a block keeps its size. */
export function CodeLanguageLabel({ language }: { language: string | null | undefined }) {
  const label = codeLanguageLabel(language)
  if (!label) return null
  return <span className="flex h-6 items-center px-1.5 type-caption text-foreground">{label}</span>
}

// The code, its coloured runs as spans.
function coloured(code: string, runs: CodeRun[]): ReactNode[] {
  const parts: ReactNode[] = []
  let at = 0
  for (const run of runs) {
    if (run.from > at) parts.push(code.slice(at, run.from))
    parts.push(
      <span key={run.from} className={SYNTAX_CLASS[run.token]}>
        {code.slice(run.from, run.to)}
      </span>,
    )
    at = run.to
  }
  if (at < code.length) parts.push(code.slice(at))
  return parts
}

export type CodeBlockProps = {
  /** The fence's language as written (```py: `py`), or none. */
  language: string | null | undefined
  /** The code. */
  code: string
} & Omit<ComponentProps<'div'>, 'children'>

/** A fenced code block, read-only: coloured by its language, its name above it. */
export function CodeBlock({ language, code, className, ...rest }: CodeBlockProps) {
  const label = codeLanguageLabel(language)
  const highlighter = useCodeHighlighter(codeLanguage(language) !== null)
  const runs = useMemo(() => (highlighter ? codeRuns(highlighter, language, code) : []), [highlighter, language, code])
  const preRef = useRef<HTMLPreElement>(null)
  // Watched again after each render: new code, a new name.
  useEffect(() => {
    const pre = preRef.current
    if (!pre) return
    const region = watchSideScroll(pre, pre.firstElementChild, codeScrollName(label, code))
    return () => region.destroy()
  })
  return (
    <div {...rest} data-slot="code-block" data-language={language || undefined} className={cn('flex flex-col rounded-lg bg-muted', className)}>
      {label && (
        <div data-slot="code-language" className={CODE_LANGUAGE_ROW}>
          <CodeLanguageLabel language={language} />
        </div>
      )}
      <pre ref={preRef} className={cn('overflow-x-auto rounded-b-lg p-3 font-mono text-foreground', SIDE_SCROLL_FOCUS, label ? 'pt-1' : 'rounded-t-lg')}>
        {/* As wide as its longest line, so the watcher sees a line grow. */}
        <code className="block w-max min-w-full">{coloured(code, runs)}</code>
      </pre>
    </div>
  )
}
