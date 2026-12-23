// A long text's headings as a list to jump with, beside <Markdown> or the
// rich-text editor given the same `foldKey`: each heading a button that
// opens its section (and any it sits under) and brings it into view, with
// Fold all and Open all above (when a toggle heading has something to
// fold). Every top-level heading is listed, plain or toggle, as folding
// sees them (src/lib/markdown-fold.ts); the deepest levels are left out
// (`depth`), so a long text's outline stays a list of its parts.
//
// In a RichTextEditor that can be typed in, the jump puts the caret at the
// end of the heading's line, so typing goes on there (Ctrl/Cmd+Alt+[
// folds from it); not on a touch screen, where the caret would raise the
// keyboard over the heading just brought into view. Elsewhere it lands on
// the heading's fold button, so from
// the keyboard the next Enter folds what was just opened. NotesOutlineSheet is the same
// outline in a sheet, for a screen with no room beside the text: picking a
// heading closes the sheet first and jumps once it has gone, as a modal
// sheet's scroll lock puts the page back where it was when it closes. Beside a RichTextEditor with
// the same `foldKey`, the outline lists the editor's own headings, as it
// edits (src/hooks/fold-store.ts's heading store), and parses nothing;
// otherwise it reads the Markdown it's given.
import { useRef } from 'react'
import { ChevronRightIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { headingStore, useFolds } from '@/hooks/fold-store'
import { useOutline } from '@/hooks/outline-headings'
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion'
import { allFoldable, openTo, type FoldHeading } from '@/lib/markdown-fold'

export type NotesOutlineProps = {
  /**
   * The text whose headings are listed, beside <Markdown>. Beside a
   * RichTextEditor with the same `foldKey` it isn't needed: the editor's
   * headings are listed, current as it's edited, and this text is read
   * only while no editor with the key is mounted.
   */
  markdown?: string
  /** The `foldKey` of the <Markdown> or RichTextEditor showing the text. */
  foldKey: string
  /**
   * How many heading levels are listed, from the text's highest down: 2
   * (the default) lists `#` and `##` in a text that starts at `#`.
   */
  depth?: number
  /** With fewer listed headings than this, the outline shows nothing. 2 by default. */
  minHeadings?: number
  /** Names the outline's landmark. "Outline" by default. */
  'aria-label'?: string
  className?: string
}

const INDENT = ['pl-2', 'pl-6', 'pl-10', 'pl-14', 'pl-18', 'pl-22']

// The element showing the heading `id` in the text under `foldKey`.
function headingElement(foldKey: string, id: string) {
  for (const scope of document.querySelectorAll<HTMLElement>('[data-fold-scope]')) {
    if (scope.dataset.foldScope !== foldKey) continue
    for (const heading of scope.querySelectorAll<HTMLElement>('[data-fold-id]')) if (heading.dataset.foldId === id) return heading
  }
  return null
}

// Whether the jump to `id` puts the caret in the text: an editable
// RichTextEditor under `foldKey` that has the heading, and a pointer that
// isn't a finger (on a touch screen the caret raises the keyboard, so the
// jump only scrolls there).
function caretTakes(foldKey: string, id: string) {
  if (window.matchMedia?.('(pointer: coarse)').matches) return false
  return headingStore.caret(foldKey)?.takes(id) ?? false
}

// The jump: the heading's section (and any it sits under) opened, then,
// once the text has opened up to it, brought into view, with the caret at
// the end of its line in an editor that can be typed in (not on a touch
// screen), else its fold button focused.
function useJump(foldKey: string, headings: readonly FoldHeading[] | undefined) {
  const [folded, setFolded] = useFolds(foldKey)
  const reducedMotion = usePrefersReducedMotion()
  return (id: string) => {
    if (headings) setFolded(openTo({ headings }, folded, id))
    requestAnimationFrame(() => {
      const heading = headingElement(foldKey, id)
      if (!heading) return
      const typing = caretTakes(foldKey, id)
      if (typing) headingStore.caret(foldKey)?.put(id)
      heading.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' })
      if (typing) return
      const button = heading.querySelector<HTMLElement>('[data-slot="fold-button"]')
      if (button && getComputedStyle(button).visibility !== 'hidden') button.focus({ preventScroll: true })
    })
  }
}

type OutlineListProps = {
  foldKey: string
  outline: NonNullable<ReturnType<typeof useOutline>>
  onPick: (id: string) => void
  'aria-label': string
  className?: string
}

function OutlineList({ foldKey, outline, onPick, 'aria-label': ariaLabel, className }: OutlineListProps) {
  const [folded, setFolded] = useFolds(foldKey)
  const { headings, listed, top } = outline
  const foldable = allFoldable({ headings })
  const anyFolded = [...folded].some((id) => foldable.has(id))
  const allFolded = [...foldable].every((id) => folded.has(id))

  return (
    <nav aria-label={ariaLabel} data-slot="notes-outline" className={cn('flex min-w-0 flex-col gap-2', className)}>
      {foldable.size > 0 && (
        <div className="flex flex-wrap gap-1">
          <Button size="xs" variant="outline" disabled={allFolded} onClick={() => setFolded(foldable)}>
            Fold All
          </Button>
          <Button size="xs" variant="outline" disabled={!anyFolded} onClick={() => setFolded(new Set())}>
            Open All
          </Button>
        </div>
      )}
      <ul className="flex flex-col">
        {listed.map((heading) => {
          const isFolded = heading.foldable && folded.has(heading.id)
          return (
            <li key={heading.id}>
              <button
                type="button"
                onClick={() => onPick(heading.id)}
                className={cn(
                  'flex w-full min-w-0 items-center gap-1 rounded-md py-1 pr-2 text-left type-body text-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-11 pointer-coarse:py-2.5',
                  INDENT[Math.min(heading.level - top, INDENT.length - 1)],
                  heading.level > top && 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span className="min-w-0 flex-1 truncate">{heading.text || 'Untitled section'}</span>
                {isFolded && (
                  <>
                    <ChevronRightIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="sr-only"> (folded)</span>
                  </>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function NotesOutline({
  markdown,
  foldKey,
  depth = 2,
  minHeadings = 2,
  'aria-label': ariaLabel = 'Outline',
  className,
}: NotesOutlineProps) {
  const outline = useOutline(foldKey, { markdown, depth, minHeadings })
  const jump = useJump(foldKey, outline?.headings)
  if (!outline) return null
  return <OutlineList foldKey={foldKey} outline={outline} onPick={jump} aria-label={ariaLabel} className={className} />
}

export type NotesOutlineSheetProps = Omit<NotesOutlineProps, 'className'> & {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** `right` (the default) where the outline would sit beside the text; `bottom` on a phone. */
  side?: 'right' | 'bottom'
  /** The sheet's title. "Headings" by default. */
  title?: string
}

/**
 * NotesOutline in a sheet, opened on demand where there's no room for it
 * beside the text (a narrow window, a phone). Picking a heading closes the
 * sheet, then jumps to it, landing as the outline's jump does (the caret
 * in an editor that can be typed in, except on a touch screen, and then
 * the focus kept from going back to the button that opened the sheet); Esc, the
 * close button and a click outside close it without a jump. With no
 * outline to show (fewer than `minHeadings`), it shows nothing: offer it
 * only when `useOutlineHeadings` lists some.
 */
export function NotesOutlineSheet({
  markdown,
  foldKey,
  depth = 2,
  minHeadings = 2,
  'aria-label': ariaLabel = 'Outline',
  open,
  onOpenChange,
  side = 'right',
  title = 'Headings',
}: NotesOutlineSheetProps) {
  const outline = useOutline(foldKey, { markdown, depth, minHeadings })
  const jump = useJump(foldKey, outline?.headings)
  // The heading picked, jumped to once the sheet has gone.
  const picked = useRef<string | null>(null)
  const pick = (id: string) => {
    picked.current = id
    onOpenChange(false)
  }
  // A picked heading in an editor that can be typed in takes the caret,
  // and a picked toggle heading its fold button; otherwise the focus goes
  // back where it was before the sheet opened.
  const finalFocus = () => {
    const id = picked.current
    if (!id) return true
    return !(caretTakes(foldKey, id) || outline?.headings.find((heading) => heading.id === id)?.toggle)
  }

  return (
    <Sheet
      open={open && outline !== null}
      onOpenChange={(next) => onOpenChange(next)}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) {
          picked.current = null
          return
        }
        const id = picked.current
        picked.current = null
        if (id) jump(id)
      }}
    >
      <SheetContent
        side={side}
        finalFocus={finalFocus}
        className={cn(side === 'right' ? 'w-80 sm:max-w-80' : 'max-h-[70dvh] rounded-t-xl', 'gap-0')}
      >
        <SheetHeader className="pr-12">
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        {outline && (
          <OutlineList
            foldKey={foldKey}
            outline={outline}
            onPick={pick}
            aria-label={ariaLabel}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4"
          />
        )}
      </SheetContent>
    </Sheet>
  )
}
