import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { AccentContext, useAccentLoaded } from '@/hooks/use-accent'
import type { AccentChoice } from '@/lib/accents'

export type AccentProps = useRender.ComponentProps<'div'> & {
  /** The accent this part wears, or `app` for the app's own main colour inside a part that wears another. */
  accent: AccentChoice
}

/**
 * One part of a page in a main colour of its own (design-language.md
 * "Section accents"): its fills, links, progress and focus ring, and the
 * menus and dialogs opened from inside it. A `<div>`, or the element given
 * as `render`. A whole page takes `usePageAccent`.
 */
export function Accent({ accent, render, ...props }: AccentProps) {
  useAccentLoaded(accent)
  const element = useRender({
    defaultTagName: 'div',
    props: mergeProps<'div'>({ 'data-accent': accent } as useRender.ComponentProps<'div'>, props),
    render,
  })
  return <AccentContext value={accent}>{element}</AccentContext>
}
