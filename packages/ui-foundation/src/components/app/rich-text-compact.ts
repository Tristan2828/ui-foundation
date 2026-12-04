// Whether the screen is a touch screen or a narrow one: where the keyboard
// has no Tab, so the toolbars carry Indent and Outdent for list items
// (rich-text-toolbar.tsx), and the tools strip keeps them when it has
// nothing else (rich-text-tools-bar.tsx).
import { useEffect, useState } from 'react'

const COMPACT = '(pointer: coarse), (max-width: 767px)'

export function useCompact(): boolean {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia(COMPACT).matches)
  useEffect(() => {
    const query = window.matchMedia(COMPACT)
    const update = () => setCompact(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return compact
}
