// A status enum declared once: each value's kind and word, from which
// every place a status is drawn takes what it needs, so a status reads the
// same in its table cell, record header, facts rail and picker.
//
//   const TASK_STATUSES = defineStatuses({
//     draft: { kind: 'planned', label: 'Draft' },
//     doing: { kind: 'active', label: 'In Progress' },
//     done: { kind: 'done', label: 'Done' },
//   })
//
//   TASK_STATUSES.mark(task.status)        a cell, a header's badges
//   TASK_STATUSES.fact(task.status)        the facts rail's status fact
//   TASK_STATUSES.options                  OptionSelect, ChoiceButtons, inPlace.select
//   <StatusLegend kinds={TASK_STATUSES.kinds} />
//
// Nothing here is new to the components: `options` is the
// `{ value, label, kind }` they already take, and `fact` the rail's
// `kind: 'status'` value.
import type { ReactElement } from 'react'
import { STATUS_KINDS, type StatusKind } from '@/lib/status-kinds'
import { StatusMark } from './status-mark'

/** One status value: the kind it sorts into and its own word. */
export type StatusEntry = { kind: StatusKind; label: string }

export type StatusTable<T extends string> = {
  /** The table as declared. */
  entries: Readonly<Record<T, StatusEntry>>
  /** A value's kind. */
  kindOf: (value: T) => StatusKind
  /** A value's word. */
  labelOf: (value: T) => string
  /** A value's StatusMark; nothing for an unset value. */
  mark: (value: T | null | undefined, options?: { iconOnly?: boolean; className?: string }) => ReactElement | null
  /** The facts rail's status fact for a value: `{ kind: 'status', status, word }`. */
  fact: (value: T) => { kind: 'status'; status: StatusKind; word: string }
  /** Every value as an option with its kind, in the table's order. */
  options: readonly { value: T; label: string; kind: StatusKind }[]
  /** The kinds the table uses, each once, in a legend's order (STATUS_KINDS). */
  kinds: readonly StatusKind[]
}

/** Declares a status enum's kinds and words once (design-language "Status marks"). */
export function defineStatuses<const T extends string>(entries: Record<T, StatusEntry>): StatusTable<T> {
  const values = Object.keys(entries) as T[]
  const used = new Set(values.map((value) => entries[value].kind))
  return {
    entries,
    kindOf: (value) => entries[value].kind,
    labelOf: (value) => entries[value].label,
    mark: (value, options) => {
      if (value === null || value === undefined) return null
      const { kind, label } = entries[value]
      return (
        <StatusMark kind={kind} iconOnly={options?.iconOnly} className={options?.className}>
          {label}
        </StatusMark>
      )
    },
    fact: (value) => ({ kind: 'status', status: entries[value].kind, word: entries[value].label }),
    options: values.map((value) => ({ value, label: entries[value].label, kind: entries[value].kind })),
    kinds: STATUS_KINDS.filter((kind) => used.has(kind)),
  }
}
