// A record's dated history: updates, changes, a
// care log. Dates line up in a tabular column on the left, a dot and a
// thin line between, the entry on the right, so it reads as a history
// instead of a stack of paragraphs. The newest `initial` (5) show, then
// "Show all N": a long history stays short and the entries after it stay
// where they were.
//
// Items are given newest first, as the app sorts them. An entry has its
// date (`date`, already formatted; `dateTime` the machine-readable day
// for the <time>, `dateTitle` more of it on hover), an optional `kind` ("Visit", "Note") as a muted line
// under the body, the `body` (text, or markup such as <Markdown inline>),
// and `edit`: the entry's own control (an edit button, a menu), at its
// end. Under 24rem of the timeline's own width (a phone, a narrow
// dialog) the date moves above its entry and the column goes.
//
// Edited in place: an item with an `editor` gets an Edit button at its
// end, which turns the entry into its form where it stands, the date
// column and the dot kept; `add` puts an Add button above the entries,
// which opens the new entry's form at the top, where it will land, with
// today in the date column. One is open at a time (opening another closes
// it). The form gets `done`, to call after Save or Cancel: the caret goes
// into the form when it opens and back to its Edit (or Add) after. The
// app keeps no open state of its own.
//
// It owns all four states: loading (`isLoading`, three rows of its own
// grid in skeleton, so nothing moves when the entries arrive), an error
// (`error`, ErrorState with Try Again when `onRetry` is given), empty
// ("Nothing yet", `emptyText`, never a blank) and the entries.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { PencilIcon, PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import type { AppError } from '@/api/contracts'
import { ErrorState } from '@/components/app/error-state'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatPlainDate, localToPlainDate } from '@/lib/plain-date'

export type TimelineItem = {
  /** Unique in the list; a stored id when there is one. */
  id: string
  /** The date as shown ("Nov 2", "Nov 2, 2025"): short, one line. */
  date: string
  /** The date for machines ('2026-11-02'), on the <time> element. */
  dateTime?: string
  /** More of the date on hover ("Nov 2, 2026, 2:03 PM"): the <time>'s title. */
  dateTitle?: string
  /** What sort of entry: "Visit", "Call", "Note". A muted line under the body. */
  kind?: string
  body: ReactNode
  /** The entry's own control, at its end (an edit button, a ⋯ menu). */
  edit?: ReactNode
  /**
   * The entry's form, edited in place: Timeline draws an Edit button at
   * the entry's end ("Edit the Nov 2 entry"), and its click shows this in
   * the entry's place, the date kept. Call `done` after Save or Cancel.
   */
  editor?: (done: () => void) => ReactNode
}

export type TimelineAdd = {
  /** The Add button's words, in title case ("Add a Visit"). */
  label: string
  /** The new entry's form, at the top of the timeline. Call `done` after Save or Cancel. */
  editor: (done: () => void) => ReactNode
  /** The new entry's date as shown. Defaults to today ("Dec 10"). */
  date?: string
  /** The new entry's date for machines. Defaults to today ('2026-12-10'). */
  dateTime?: string
}

export type TimelineProps = {
  items: readonly TimelineItem[]
  /** How many show before "Show all N". Defaults to 5. */
  initial?: number
  /** The list's name for screen readers ("Changes"). */
  label: string
  /** What an empty timeline says. Defaults to "Nothing yet". */
  emptyText?: string
  /** While the entries load: three skeleton rows in the timeline's own grid. */
  isLoading?: boolean
  /** The load failed: ErrorState in the timeline's place (it wins over `isLoading`). */
  error?: AppError | null
  /** Try Again on the error. */
  onRetry?: () => void
  /** An Add button above the entries, opening a new entry's form at the top. */
  add?: TimelineAdd
  className?: string
}

const FOCUSABLE =
  'input:not([type=hidden]), select, textarea, button, [contenteditable=true], [tabindex]:not([tabindex="-1"])'

// What's open: an entry by its id, or the new entry.
type Open = { kind: 'edit'; id: string } | { kind: 'add' } | null

// The grid every row shares, the loading rows included: the date column,
// the dot's, the entry; under 24rem the date goes above the entry.
const ROW = 'grid grid-cols-[5.5rem_1rem_minmax(0,1fr)] gap-x-2 @max-[24rem]:grid-cols-[1rem_minmax(0,1fr)]'
const DATE_CELL =
  'col-start-1 row-start-1 pt-px text-right type-caption tabular-nums text-muted-foreground @max-[24rem]:col-start-2 @max-[24rem]:text-left'
const DOT_CELL = 'col-start-2 row-start-1 flex flex-col items-center @max-[24rem]:col-start-1 @max-[24rem]:row-span-2'
const ENTRY_CELL = 'col-start-3 row-start-1 flex min-w-0 items-start gap-2 pb-3 @max-[24rem]:col-start-2 @max-[24rem]:row-start-2'

// Three rows in the timeline's grid, each a date and two lines of entry.
function TimelineSkeleton({ label, className }: { label: string; className?: string }) {
  return (
    <div
      data-slot="timeline"
      data-state="loading"
      role="group"
      aria-busy="true"
      aria-label={label}
      className={cn('@container flex min-w-0 flex-col gap-2', className)}
    >
      <div className="flex flex-col">
        {[0, 1, 2].map((row) => (
          <div key={row} data-slot="timeline-item" className={ROW}>
            <div className={cn(DATE_CELL, 'flex justify-end @max-[24rem]:justify-start')}>
              <Skeleton className="my-0.5 h-3.5 w-12" />
            </div>
            <div aria-hidden="true" className={DOT_CELL}>
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-muted" />
              {row < 2 && <span className="w-px flex-1 bg-border" />}
            </div>
            <div className={ENTRY_CELL}>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-1">
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-3.5 w-16" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Timeline({
  items,
  initial = 5,
  label,
  emptyText = 'Nothing yet',
  isLoading = false,
  error = null,
  onRetry,
  add,
  className,
}: TimelineProps) {
  const [all, setAll] = useState(false)
  const listId = useId()
  const [open, setOpen] = useState<Open>(null)
  const root = useRef<HTMLDivElement>(null)
  const form = useRef<HTMLDivElement>(null)
  // The form last closed: the caret goes back to its Edit, or Add.
  const [closed, setClosed] = useState<Open>(null)
  const openKey = open === null ? null : open.kind === 'add' ? 'add' : `edit:${open.id}`
  useEffect(() => {
    if (openKey !== null) {
      form.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
      return
    }
    const back = closed
    if (!back || !root.current) return
    const buttons = [...root.current.querySelectorAll<HTMLElement>('[data-timeline-control]')]
    const target =
      back.kind === 'edit'
        ? (buttons.find((button) => button.dataset.timelineControl === `edit:${back.id}`) ??
          buttons.find((button) => button.dataset.timelineControl === 'add'))
        : buttons.find((button) => button.dataset.timelineControl === 'add')
    target?.focus()
  }, [openKey, closed])
  const close = (was: Open) => () => {
    setClosed(was)
    setOpen(null)
  }
  if (error) {
    return (
      <div data-slot="timeline" data-state="error" className={className}>
        <ErrorState error={error} onRetry={onRetry} />
      </div>
    )
  }
  if (isLoading) return <TimelineSkeleton label={label} className={className} />
  const adding = open?.kind === 'add' && add !== undefined
  const addButton = add && !adding && (
    <Button variant="outline" size="sm" data-timeline-control="add" onClick={() => setOpen({ kind: 'add' })} className="self-start">
      <PlusIcon aria-hidden="true" />
      {add.label}
    </Button>
  )
  if (items.length === 0 && !add) {
    return (
      <p data-slot="timeline" data-state="empty" className={cn('type-body text-muted-foreground', className)}>
        {emptyText}
      </p>
    )
  }
  const limit = Math.max(1, initial)
  const folds = items.length > limit
  const today = localToPlainDate(new Date())
  const fresh: TimelineItem | null = adding
    ? {
        id: 'timeline-new-entry',
        date: add.date ?? formatPlainDate(today, { month: 'short', day: 'numeric' }),
        dateTime: add.dateTime ?? (add.date === undefined ? today : undefined),
        body: null,
        editor: add.editor,
      }
    : null
  const shown = [...(fresh ? [fresh] : []), ...(folds && !all ? items.slice(0, limit) : items)]
  return (
    <div ref={root} data-slot="timeline" className={cn('@container flex min-w-0 flex-col gap-2', className)}>
      {addButton}
      {shown.length === 0 && (
        <p data-state="empty" className="type-body text-muted-foreground">
          {emptyText}
        </p>
      )}
      {shown.length > 0 && (
      <ol id={listId} aria-label={label} className="flex flex-col">
        {shown.map((item, index) => {
          const isNew = item === fresh
          const editing = isNew || (open?.kind === 'edit' && open.id === item.id && item.editor !== undefined)
          const was: Open = isNew ? { kind: 'add' } : { kind: 'edit', id: item.id }
          return (
          <li
            key={item.id}
            data-slot="timeline-item"
            data-editing={editing || undefined}
            className={ROW}
          >
            <div className={DATE_CELL}>
              {item.dateTime ? (
                <time dateTime={item.dateTime} title={item.dateTitle}>
                  {item.date}
                </time>
              ) : (
                item.date
              )}
            </div>
            <div aria-hidden="true" className={DOT_CELL}>
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
              {index < shown.length - 1 && <span className="w-px flex-1 bg-border" />}
            </div>
            {editing ? (
              <div ref={form} className={ENTRY_CELL}>
                <div className="min-w-0 flex-1 type-body text-foreground">{item.editor?.(close(was))}</div>
              </div>
            ) : (
              <div className={ENTRY_CELL}>
                <div className="min-w-0 flex-1 type-body text-foreground">
                  <div className="break-words">{item.body}</div>
                  {item.kind && <div className="type-caption text-muted-foreground">{item.kind}</div>}
                </div>
                {(item.edit || item.editor) && (
                  <div className="flex shrink-0 items-start gap-1">
                    {item.editor && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Edit the ${item.date} entry`}
                        data-timeline-control={`edit:${item.id}`}
                        onClick={() => setOpen({ kind: 'edit', id: item.id })}
                      >
                        <PencilIcon aria-hidden="true" />
                      </Button>
                    )}
                    {item.edit}
                  </div>
                )}
              </div>
            )}
          </li>
          )
        })}
      </ol>
      )}
      {folds && (
        <Button
          variant="link"
          size="sm"
          aria-expanded={all}
          aria-controls={listId}
          onClick={() => setAll(!all)}
          className="self-start"
        >
          {all ? 'Show Fewer' : `Show All ${items.length}`}
        </Button>
      )}
    </div>
  )
}
