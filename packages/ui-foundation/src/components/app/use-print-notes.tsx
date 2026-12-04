// Printing notes alone, started from anywhere: a Print button (PrintNotes),
// a menu item (a tab's right-click menu, a table row's ⋯), a key. The
// copy (print-notes-copy.tsx) mounts into <body>, then the browser's print
// dialog opens on it, and paper shows the copy and nothing else.
//
// What's typed is printed: a print first reports any typing an editor still
// holds (`flushPendingEdits`).
//
// One copy at a time, across the app: printing from one place takes down a
// copy another place still holds (a phone's, below), so paper never shows
// two.
//
// How long the copy stays depends on the browser. A desktop browser blocks
// in window.print() until the dialog closes, so `afterprint` ends it. A
// phone (Android Chrome, iOS Safari) returns from print() at once and
// fires `afterprint` before its preview is built, and a copy that went then
// would leave the preview to print the whole app page. So when print()
// returns in under a second, that early `afterprint` is ignored and the copy
// stays until the person next touches the page (a pointerdown or a key).
// Hidden on screen, it costs nothing to keep. The one visible side effect:
// the browser's own print (Ctrl+P) made before that touch prints the notes
// copy rather than the page. Otherwise Ctrl+P prints the page as it is.
//
// From a menu: the item's select handler calls print() while the menu is
// closing. Nothing waits for it: the menu's popup, still in its portal,
// is one of <body>'s other children and isn't on paper, and its focus goes
// back to its trigger, never into the copy, which has nothing to focus.
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { flushPendingEdits } from '@/lib/pending-edits'
import { PrintedNotes, type PrintNotesContent } from './print-notes-copy'

/** A print() that returns sooner than this didn't wait for the dialog: a phone's. */
const BLOCKING_PRINT_MS = 1000

/** The copy that's up, wherever it was printed from, and how to take it down. */
let shown: { owner: object; release: () => void } | null = null

/**
 * When a copy is up and when the dialog opens on it: what PrintNotes and
 * `usePrintNotes` share. `start()` reports held typing, takes down any other
 * copy, and asks for this one; the caller renders it while `printing`.
 */
export function usePrintRun(): { printing: boolean; start: () => void } {
  // How many times it's been started since the copy last went: a print
  // while one is up (a browser that never said the dialog closed, or a phone
  // still holding the copy) prints it again rather than doing nothing.
  const [printing, setPrinting] = useState(0)
  // Which hook holds the copy that's up: this one's own mark.
  const [owner] = useState(() => ({}))
  useEffect(() => {
    if (printing === 0) return
    const release = () => setPrinting(0)
    shown = { owner, release }
    // Whether print() waited for the dialog; unknown until it returns, and an
    // `afterprint` inside the call is kept until then.
    let blocked: boolean | undefined = undefined
    let endedInside = false
    const onAfterPrint = () => {
      if (blocked === undefined) endedInside = true
      else if (blocked) release()
    }
    window.addEventListener('afterprint', onAfterPrint)
    const started = performance.now()
    window.print()
    blocked = performance.now() - started >= BLOCKING_PRINT_MS
    if (blocked) {
      if (endedInside) release()
    } else {
      // A phone: the copy waits for the person to come back to the page.
      window.addEventListener('pointerdown', release)
      window.addEventListener('keydown', release)
    }
    return () => {
      window.removeEventListener('afterprint', onAfterPrint)
      window.removeEventListener('pointerdown', release)
      window.removeEventListener('keydown', release)
      if (shown?.owner === owner) shown = null
    }
  }, [printing, owner])
  const start = useCallback(() => {
    // Typing an editor still holds is reported first, so the copy has it.
    flushPendingEdits()
    // Another place's copy goes in the same render this one comes in, so
    // print() finds only this one.
    if (shown && shown.owner !== owner) shown.release()
    setPrinting((count) => count + 1)
  }, [owner])
  return { printing: printing > 0, start }
}

/** What `print()` takes: the notes, or a function that returns them. */
export type PrintNotesInput = PrintNotesContent | (() => PrintNotesContent)

/**
 * Print notes alone from anywhere: a menu item, a key, a button of the
 * app's own. `print(notes)` prints `{ title, subtitle, sections }` (what
 * PrintNotes takes); given a function, it's called after held typing is
 * reported, so it can read the text as typed that moment. `copy` is the
 * printed copy while printing, else null: render it (anywhere in the
 * component; it portals into <body>), or print() prints the page as it is.
 *
 * ```tsx
 * const { print, copy } = usePrintNotes()
 * <ContextMenuItem onClick={() => print(() => ({ title: name, sections: [{ content: <Markdown>{text()}</Markdown> }] }))}>
 *   Print
 * </ContextMenuItem>
 * {copy}
 * ```
 */
export function usePrintNotes(): { print: (notes: PrintNotesInput) => void; copy: ReactNode } {
  const { printing, start } = usePrintRun()
  const [notes, setNotes] = useState<PrintNotesContent | null>(null)
  const print = useCallback(
    (input: PrintNotesInput) => {
      start()
      setNotes(typeof input === 'function' ? input() : input)
    },
    [start],
  )
  return { print, copy: printing && notes ? <PrintedNotes {...notes} /> : null }
}
