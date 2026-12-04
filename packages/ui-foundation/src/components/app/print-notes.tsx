// Notes on paper from a Print button: under a title (and a subtitle), the
// sections given and nothing else: no sidebar, no header bar, no rail, no
// buttons. EntityView's Print Notes is one (its sections marked `print`: the
// long text, details, prep, questions); a page of the app's own uses it
// directly, a notes app's note printed under its name as one section with
// no title of its own. A section with `answerSpace` leaves space under each
// item of its numbered lists, for questions answered by hand.
//
// The button is one way in: a menu item or a key prints the same copy with
// `usePrintNotes()`. Both run on use-print-notes.tsx (held typing reported,
// one copy at a time, how long it stays on a desktop and on a phone) and
// print the copy in print-notes-copy.tsx. Ctrl+P prints the page as it is;
// only the button prints the notes alone.
import { PrinterIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { IconAction } from './icon-action'
import { PrintedNotes, type PrintNotesContent } from './print-notes-copy'
import { usePrintRun } from './use-print-notes'

export type { PrintNotesContent, PrintNotesSection } from './print-notes-copy'

export type PrintNotesProps = PrintNotesContent & {
  /** The button's tooltip and accessible name (`look="icon"`), or its words. Default "Print Notes". */
  label?: string
  /** An icon with `label` as its tooltip and name (the default), or a button with its words. */
  look?: 'icon' | 'words'
}

/**
 * A Print button and, while it prints, the printed copy: `title`, then
 * `subtitle`, then each section. The copy mounts, then the browser's print
 * dialog opens on it. Where print() blocks (a desktop browser) it goes when
 * the dialog closes (`afterprint`). Where print() returns at once (a phone)
 * `afterprint` comes too early to mean anything, so the copy goes on the
 * person's next pointerdown or key instead.
 *
 * EntityView draws its own from its sections marked `print`. A page of the
 * app's own (a note always being edited) gives its text as a section:
 * `<PrintNotes label="Print" title={name} sections={[{ content: <Markdown>{text}</Markdown> }]} />`.
 * From a menu item instead: `usePrintNotes()`.
 */
export function PrintNotes({ label = 'Print Notes', look = 'icon', title, subtitle, sections }: PrintNotesProps) {
  const { printing, start } = usePrintRun()
  // The copy is drawn from the props of each render, so text reported by
  // the press (held typing) is in it by the time the dialog opens.
  return (
    <>
      {look === 'icon' ? (
        <IconAction icon={PrinterIcon} label={label} onClick={start} />
      ) : (
        <Button variant="outline" onClick={start}>
          <PrinterIcon />
          {label}
        </Button>
      )}
      {printing && <PrintedNotes title={title} subtitle={subtitle} sections={sections} />}
    </>
  )
}
