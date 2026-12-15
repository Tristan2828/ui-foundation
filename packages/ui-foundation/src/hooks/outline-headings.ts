// The headings NotesOutline lists for the text under a `foldKey`: the
// editor's own while one with the key is mounted, else the Markdown
// given, parsed; the top `depth` levels, and none under `minHeadings`.
import { useMemo } from 'react'
import { useFoldHeadings } from '@/hooks/fold-store'
import { markdownFoldPlan, type FoldHeading } from '@/lib/markdown-fold'

export type OutlineHeadingsOptions = {
  /** The text, read only while no RichTextEditor with the key is mounted (NotesOutline's `markdown`). */
  markdown?: string
  /** NotesOutline's `depth`: 2 by default. */
  depth?: number
  /** NotesOutline's `minHeadings`: 2 by default. */
  minHeadings?: number
}

// Every heading of the text under `foldKey` (what folding and the jump
// need) and the ones the outline lists, or null when it shows nothing.
export function useOutline(foldKey: string, { markdown, depth = 2, minHeadings = 2 }: OutlineHeadingsOptions) {
  const live = useFoldHeadings(foldKey)
  // Parsed only with no editor publishing under the key.
  const parsed = useMemo(() => (live || markdown === undefined ? null : markdownFoldPlan(markdown).headings), [live, markdown])
  const headings = live ?? parsed
  return useMemo(() => {
    if (!headings || headings.length === 0) return null
    const top = Math.min(...headings.map((heading) => heading.level))
    const listed = headings.filter((heading) => heading.level < top + depth)
    return listed.length < minHeadings ? null : { headings, listed, top }
  }, [headings, depth, minHeadings])
}

/**
 * The headings NotesOutline lists for the text under `foldKey`, current as
 * the editor with that key is edited: empty when the outline would show
 * nothing (fewer than `minHeadings`). For a menu that offers the outline
 * only when there is one.
 */
export function useOutlineHeadings(foldKey: string, options: OutlineHeadingsOptions = {}): readonly FoldHeading[] {
  return useOutline(foldKey, options)?.listed ?? NONE
}

const NONE: readonly FoldHeading[] = []
