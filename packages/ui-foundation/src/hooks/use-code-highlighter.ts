// The code highlighter for a component that colours code (<Markdown>'s
// code blocks, code-block.tsx): asked for only when one is wanted, shared
// by every block, and every block drawn again once its grammars arrive.
import { useEffect, useSyncExternalStore } from 'react'
import { loadCodeHighlighter, loadedCodeHighlighter, onCodeHighlighterLoaded, type CodeHighlighter } from '@/lib/code-highlight'

/**
 * The highlighter, once its grammars are here: asked for when `wanted`
 * (a block with a language in the list is on screen), never otherwise.
 */
export function useCodeHighlighter(wanted: boolean): CodeHighlighter | null {
  const highlighter = useSyncExternalStore(onCodeHighlighterLoaded, loadedCodeHighlighter, loadedCodeHighlighter)
  useEffect(() => {
    // A failed load leaves the block plain; the next block to mount asks again.
    if (wanted && !highlighter) loadCodeHighlighter().catch(() => {})
  }, [wanted, highlighter])
  return highlighter
}
