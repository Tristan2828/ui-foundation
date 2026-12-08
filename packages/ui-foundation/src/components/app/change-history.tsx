// A record's change history, read back from the app's write log: who
// changed it, when, through which AI chat if one, and each changed value
// before and after. Built on `Timeline`, so it folds after five ("Show
// All N") and owns its empty state.
//
// The app passes the changes newest first, as its log reads them, and
// `describe`: a key's label and its value's words, the same words its
// screens use. A key `describe` leaves out (null) isn't shown, and an
// update whose every key is left out isn't an entry at all. A key whose
// value is the same before and after is left out too, so an app may
// spread a nested value into keys of its own before passing it.
//
// One change reads: the person in semibold ("Someone" once the account is
// gone), "via <chat>" muted when an AI chat made it ("via an AI chat" once
// the chat is gone), then a line per changed key: its label muted, the old
// value struck through, an arrow, the new one. "None" muted for an empty
// value. A `long` key (notes) reads "Changed" with Show, which opens the
// before and after under it. A create, delete or restore is one line:
// "added the game", "deleted the game", "restored the game".
//
// Dates read as the app's do: "Today", "Dec 5", "Nov 28, 2025" in an
// earlier year, with the time on hover.
import { useId, useState, type ReactNode } from 'react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Timeline, type TimelineItem } from '@/components/app/timeline'

export type ChangeHistoryItem = {
  /** Unique in the list: the log row's id. */
  id: string
  /** When, as an ISO date-time. */
  at: string
  action: 'create' | 'update' | 'delete' | 'restore'
  /** Who made it; null once their account is removed. */
  byName: string | null
  /** An AI chat made it. */
  viaChat: boolean
  /** The chat's name; null for a change made in the app, or a chat that's gone. */
  chatName: string | null
  /** The changed keys' old values (null for a create). */
  before: Record<string, unknown> | null
  /** The changed keys' new values. */
  after: Record<string, unknown>
}

export type ChangeHistoryKey = {
  /** What the key is called on the record's page: "Status". */
  label: string
  /** A value's words; only called for a value that isn't empty. */
  format: (value: unknown) => ReactNode
  /** A long text (notes): "Changed", with its before and after behind Show. */
  long?: boolean
}

export type ChangeHistoryProps = {
  changes: readonly ChangeHistoryItem[]
  /** The record's noun, in a sentence: "the game". */
  noun: string
  /** A key's label and its value's words; return null to leave the key out. */
  describe: (key: string) => ChangeHistoryKey | null
  /** Under the list when the history stops short: "Showing the newest 200." */
  footnote?: ReactNode
  /** What an empty history says. Defaults to "No changes logged yet". */
  emptyText?: string
  /** The list's name for screen readers. Defaults to "Changes". */
  label?: string
  /** What "today" is, for the dates. Defaults to now: pass it to pin a test. */
  now?: Date
  className?: string
}

const VERBS = { create: 'added', delete: 'deleted', restore: 'restored' } as const

const isEmpty = (value: unknown) =>
  value === null ||
  value === undefined ||
  (typeof value === 'string' && value.trim() === '') ||
  (Array.isArray(value) && value.length === 0)

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

const dayFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const yearFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const fullFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })

const localDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/** A change's date as the timeline shows it, its day for machines and the time on hover. */
function changeDate(at: string, now: Date = new Date()) {
  const date = new Date(at)
  const day = localDay(date)
  const shown =
    day === localDay(now) ? 'Today' : date.getFullYear() === now.getFullYear() ? dayFormat.format(date) : yearFormat.format(date)
  return { date: shown, dateTime: day, dateTitle: fullFormat.format(date) }
}

function Value({ value, format }: { value: unknown; format: ChangeHistoryKey['format'] }) {
  return isEmpty(value) ? <span className="text-muted-foreground">None</span> : <>{format(value)}</>
}

function LongChange({ label, before, after, format }: { label: string; before: unknown; after: unknown; format: ChangeHistoryKey['format'] }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <li data-slot="change-history-line" className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-muted-foreground">{label}</span>
        <span>Changed</span>
        <Button
          variant="link"
          size="sm"
          className="h-auto p-0"
          aria-expanded={open}
          aria-controls={id}
          aria-label={`${open ? 'Hide' : 'Show'} the ${label} change`}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Hide' : 'Show'}
        </Button>
      </div>
      <div id={id} hidden={!open} className="flex flex-col gap-2 border-l border-border pl-3">
        <div>
          <div className="type-caption text-muted-foreground">Before</div>
          <del className="whitespace-pre-wrap text-muted-foreground">
            <Value value={before} format={format} />
          </del>
        </div>
        <div>
          <div className="type-caption text-muted-foreground">After</div>
          <ins className="whitespace-pre-wrap no-underline">
            <Value value={after} format={format} />
          </ins>
        </div>
      </div>
    </li>
  )
}

type Line = { key: string; old: unknown; now: unknown; described: ChangeHistoryKey }

/** An update's lines: each changed key `describe` names, in the log's order. */
function linesOf(change: ChangeHistoryItem, describe: ChangeHistoryProps['describe']): Line[] {
  const before = change.before ?? {}
  const keys = [...new Set([...Object.keys(before), ...Object.keys(change.after)])]
  return keys.flatMap((key) => {
    const old = before[key]
    const now = change.after[key]
    if (same(old, now)) return []
    const described = describe(key)
    return described ? [{ key, old, now, described }] : []
  })
}

function Lines({ lines }: { lines: Line[] }) {
  return (
    <ul className="mt-1 flex flex-col gap-1">
      {lines.map(({ key, old, now, described: { label, format, long } }) =>
        long ? (
          <LongChange key={key} label={label} before={old} after={now} format={format} />
        ) : (
          <li key={key} data-slot="change-history-line" className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-muted-foreground">{label}</span>
            <span className="sr-only">from</span>
            <del className="text-muted-foreground">
              <Value value={old} format={format} />
            </del>
            <span aria-hidden="true" className="text-muted-foreground">
              →
            </span>
            <span className="sr-only">to</span>
            <ins className="no-underline">
              <Value value={now} format={format} />
            </ins>
          </li>
        ),
      )}
    </ul>
  )
}

export function ChangeHistory({
  changes,
  noun,
  describe,
  footnote,
  emptyText = 'No changes logged yet',
  label = 'Changes',
  now,
  className,
}: ChangeHistoryProps) {
  const today = now ?? new Date()
  const items: TimelineItem[] = changes.flatMap((change) => {
    const lines = change.action === 'update' ? linesOf(change, describe) : []
    // An update with nothing the app shows isn't an entry.
    if (change.action === 'update' && lines.length === 0) return []
    const who = (
      <div>
        <span className="font-semibold">{change.byName ?? 'Someone'}</span>
        {change.viaChat && <span className="text-muted-foreground"> via {change.chatName ?? 'an AI chat'}</span>}
        {change.action !== 'update' && (
          <span>
            {' '}
            {VERBS[change.action]} {noun}
          </span>
        )}
      </div>
    )
    return [
      {
        id: change.id,
        ...changeDate(change.at, today),
        body: (
          <div data-slot="change-history-change">
            {who}
            {lines.length > 0 && <Lines lines={lines} />}
          </div>
        ),
      },
    ]
  })
  return (
    <div data-slot="change-history" className={cn('flex min-w-0 flex-col gap-2', className)}>
      <Timeline label={label} items={items} emptyText={emptyText} />
      {footnote && items.length > 0 && <p className="type-caption text-muted-foreground">{footnote}</p>}
    </div>
  )
}
