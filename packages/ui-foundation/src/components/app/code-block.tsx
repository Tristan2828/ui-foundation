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
//
// A copy button sits at the top right, beside the language (CodeCopyButton,
// the editor's block has it too). It shows while the pointer is over the
// block or focus is in it, and always on a touch screen; never printed. It
// copies the code alone (no fence, no language), turns to a tick for a
// moment and says "Copied" to a screen reader; a clipboard the browser
// keeps closed is said in a toast. Read, it's a tab stop. A block with no
// language has no row for it to take: the button floats over the code's
// top right corner, so showing it never changes the block's height.
import { useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { CheckIcon, CopyIcon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { useCodeHighlighter } from '@/hooks/use-code-highlighter'
import { codeRuns, SYNTAX_CLASS, type CodeRun } from '@/lib/code-highlight'
import { codeLanguage, codeLanguageLabel } from '@/lib/code-languages'
import { codeScrollName, SIDE_SCROLL_FOCUS, watchSideScroll } from './prose-table-scroll'

/**
 * The row above a block's code that holds its language and its copy
 * button (the editor's node view draws the same). With the button alone
 * in it (no language shown), it floats over the code's top right corner
 * instead of taking a line of its own.
 */
export const CODE_LANGUAGE_ROW =
  'flex items-center justify-end gap-0.5 px-1.5 pt-1.5 print:hidden has-[>[data-slot=code-copy]:only-child]:absolute has-[>[data-slot=code-copy]:only-child]:top-0 has-[>[data-slot=code-copy]:only-child]:right-0'

/** How long the copy button stays a tick, in ms. */
const COPIED_FOR = 1500

export type CodeCopyButtonProps = {
  /** The code to copy, read when it's pressed. */
  code: () => string
  /** A tab stop (read), or out of the tab order (edited: Tab indents the code). */
  tabbable: boolean
  /** Shown whatever the pointer does (the editor's caret is in the block). */
  shown?: boolean
}

/** A code block's copy button: the code alone onto the clipboard, a tick and "Copied" once it's there. */
export function CodeCopyButton({ code, tabbable, shown = false }: CodeCopyButtonProps) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), COPIED_FOR)
    return () => window.clearTimeout(timer)
  }, [copied])
  const copy = () => {
    setCopied(false)
    navigator.clipboard.writeText(code()).then(
      () => setCopied(true),
      () => toast.error("Couldn't copy the code", { description: 'The browser kept the clipboard closed. Select the code and copy it instead.' }),
    )
  }
  return (
    <span data-slot="code-copy" className="flex">
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        tabIndex={tabbable ? undefined : -1}
        aria-label="Copy Code"
        // Edited, a press never takes the caret from the text.
        onMouseDown={(event) => event.preventDefault()}
        onClick={copy}
        className={cn(
          'relative text-foreground hover:bg-foreground/10 hover:text-foreground focus-visible:opacity-100 pointer-coarse:opacity-100',
          'pointer-coarse:before:absolute pointer-coarse:before:top-1/2 pointer-coarse:before:left-1/2 pointer-coarse:before:size-10 pointer-coarse:before:-translate-1/2 pointer-coarse:before:content-[\'\']',
          shown || copied ? 'opacity-100' : 'opacity-0 group-hover/code:opacity-100 group-focus-within/code:opacity-100',
        )}
      >
        {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      </Button>
      {/* Always there, so a screen reader hears "Copied" arrive. */}
      <span role="status" className="sr-only">
        {copied ? 'Copied' : ''}
      </span>
    </span>
  )
}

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
    <div {...rest} data-slot="code-block" data-language={language || undefined} className={cn('group/code relative flex flex-col rounded-lg bg-muted', className)}>
      <div data-slot="code-language" className={CODE_LANGUAGE_ROW}>
        <CodeLanguageLabel language={language} />
        {/* The parser leaves a last block's closing newline on its code. */}
        <CodeCopyButton code={() => code.replace(/\n$/, '')} tabbable />
      </div>
      <pre ref={preRef} className={cn('overflow-x-auto rounded-b-lg p-3 font-mono text-foreground', SIDE_SCROLL_FOCUS, label ? 'pt-1' : 'rounded-t-lg')}>
        {/* As wide as its longest line, so the watcher sees a line grow. */}
        <code className="block w-max min-w-full">{coloured(code, runs)}</code>
      </pre>
    </div>
  )
}
