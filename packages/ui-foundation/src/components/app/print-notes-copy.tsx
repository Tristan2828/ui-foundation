// The printed copy itself: a title, a subtitle and the sections, portaled
// into <body> while printing (use-print-notes.tsx says when). Its content is
// the sections' own markup, read-only (PrintingContext): <Markdown> prints
// whole, unfolded, with tables ruled and room in their empty cells to write.
// styles/index.css "Printed notes" hides everything else on paper and keeps
// it light even in the dark theme and under a palette; on screen it never
// shows.
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PrintingContext } from './print-context'

/** One section of the printed copy. */
export type PrintNotesSection = {
  /**
   * Its label on paper, small capitals with a rule under it. Left out, the
   * content follows the title with no label of its own: one note's text.
   */
  title?: string
  /** The section's content (a `<Markdown>`, say), or its fields as label/value rows. */
  content?: ReactNode
  fields?: { label: string; value: ReactNode }[]
  /** Printed when there's no content. Default "Not set". */
  emptyLabel?: string
  /** Room to write under each item of its numbered lists, for questions answered by hand. */
  answerSpace?: boolean
}

/** What's printed: a heading, a line under it, and the sections. */
export type PrintNotesContent = {
  /** The printed copy's heading, an <h1>: the record's or the note's name. */
  title?: string
  /** A line under the title, in muted body type. */
  subtitle?: ReactNode
  sections: PrintNotesSection[]
}

function isEmpty(value: ReactNode) {
  return value === null || value === undefined || value === false || value === '' || (Array.isArray(value) && value.length === 0)
}

function PrintedSection({ section }: { section: PrintNotesSection }) {
  return (
    <section data-answer-space={section.answerSpace ? '' : undefined} className="flex flex-col gap-3">
      {/* A label with a rule under it, so the text's own headings (on
          their bands) stay the larger ones. */}
      {section.title !== undefined && (
        <h2 className="border-b border-border pb-1 type-label tracking-[0.08em] text-muted-foreground uppercase">{section.title}</h2>
      )}
      {section.fields ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 type-body">
          {section.fields.map((field) => (
            <div key={field.label} className="contents">
              <dt className="type-label text-muted-foreground">{field.label}</dt>
              <dd className="min-w-0 break-words text-foreground">{isEmpty(field.value) ? '—' : field.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="min-w-0 type-body break-words text-foreground">
          {isEmpty(section.content) ? <span className="text-muted-foreground">{section.emptyLabel ?? 'Not set'}</span> : section.content}
        </div>
      )}
    </section>
  )
}

/** The copy, in a portal into <body>: rendered only while printing. */
export function PrintedNotes({ title, subtitle, sections }: PrintNotesContent) {
  return createPortal(
    <PrintingContext.Provider value={true}>
      <article data-print-notes="" data-slot="print-notes" className="hidden flex-col gap-6 bg-background text-foreground print:flex">
        <header className="flex flex-col gap-1">
          <h1 className="type-heading-1 break-words">{title}</h1>
          {subtitle && <div className="type-body break-words text-muted-foreground">{subtitle}</div>}
        </header>
        {sections.map((section, index) => (
          <PrintedSection key={section.title ?? index} section={section} />
        ))}
      </article>
    </PrintingContext.Provider>,
    document.body,
  )
}
