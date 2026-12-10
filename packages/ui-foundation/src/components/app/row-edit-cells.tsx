// The cells a small entity edited in its rows is made of (cell pattern
// 18, "In a table's rows"): a name, a single choice and an optional link,
// and a line of text, a day, a rating, a choice that can be empty and
// several choices. Each is an EditableValue over `editInPlace`, so DataTable
// runs it like any editable value: one cell open at a time, "Saving…" and
// a refusal (a taken name's 422) in the cell, the leave-page prompt.
//
// Each is named by its `label`, the column and the row ("Name of Home"),
// so its pencil reads "Edit Name of Home". `save` is the record's
// single-field save (`useRecordUpdate` with `optimistic: false,
// toastOnError: false`, `mutateAsync`): rejecting with the AppError keeps
// the draft open with the reason under it. Render one from a column's
// `cell` inside a component that calls the save hook (a hook can't be
// called in a column definition).
import type { ReactNode } from 'react'
import { ExternalLinkIcon } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { linkHref, linkRule } from '@/lib/link-href'
import type { PlainDate } from '@/lib/plain-date'
import { editInPlace, type EditInPlace, type EditInPlaceOptions } from './edit-in-place'
import { inPlace, type InPlaceOption, type InPlaceRatingConfig } from './edit-in-place-presets'
import { EditableField } from './editable-value'
import { MultiPick, type MultiPickOption } from './multi-pick'

type Schema<TValue> = EditInPlaceOptions<unknown, TValue>['schema']

export type NameCellProps = {
  /** The cell's name, column and row: "Name of Home". */
  label: string
  /** The saved name. */
  value: string
  /** Saves the new name (already checked by `schema`). Rejects with the AppError. */
  save: (name: string) => Promise<unknown>
  /** The form's rule for the name (`schema.shape.name`): checked before anything is sent. */
  schema?: Schema<string>
  /** How the name shows at rest (an icon beside it). Defaults to the name. */
  children?: ReactNode
  /** The input's width class. Defaults to `w-48`. */
  inputClassName?: string
}

/** A name in one line: Enter saves, the form's rule runs first, a taken name's 422 shows in the cell. */
export function NameCell({ label, value, save, schema, children, inputClassName = 'w-48' }: NameCellProps) {
  return (
    <EditableField
      keepPencilRoom
      label={label}
      layout="inline"
      edit={editInPlace<string>({
        kind: 'text',
        value,
        schema,
        save,
        control: (props) => (
          <Input
            id={props.id}
            className={inputClassName}
            value={props.value}
            readOnly={props.disabled}
            aria-invalid={props.invalid || undefined}
            aria-label={props.label}
            aria-describedby={props.describedBy}
            onChange={(event) => props.onChange(event.target.value)}
          />
        ),
      })}
    >
      {children ?? value}
    </EditableField>
  )
}

export type ChoiceCellProps<T extends string> = {
  /** The cell's name, column and row: "Colour of Home". */
  label: string
  /** The saved value. */
  value: T
  /** Every value, in the order the list shows them. */
  options: readonly T[]
  /** How a value shows: at rest, on the open trigger and in the list (a swatch and its word). */
  render: (value: T) => ReactNode
  /** Saves the picked value. Rejects with the AppError. */
  save: (value: T) => Promise<unknown>
  /** The trigger's width class. Defaults to `w-40`. */
  triggerClassName?: string
}

/** A single choice: its list opens with the cell, a pick saves, closing it with no pick gives up. */
export function ChoiceCell<T extends string>({
  label,
  value,
  options,
  render,
  save,
  triggerClassName = 'w-40',
}: ChoiceCellProps<T>) {
  return (
    <EditableField
      keepPencilRoom
      label={label}
      layout="inline"
      edit={editInPlace<T>({
        kind: 'choice',
        value,
        save,
        control: (props) => (
          <Select
            value={props.value}
            onValueChange={(next) => {
              if (next) props.commit(next as T)
            }}
            disabled={props.disabled}
            defaultOpen
            modal={false}
            onOpenChange={(open) => {
              if (!open) props.cancel()
            }}
          >
            <SelectTrigger
              id={props.id}
              className={triggerClassName}
              aria-invalid={props.invalid || undefined}
              aria-label={props.label}
              aria-describedby={props.describedBy}
            >
              <SelectValue>{(shown: T) => render(shown)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option} value={option}>
                  {render(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ),
      })}
    >
      {render(value)}
    </EditableField>
  )
}

export type LinkCellProps = {
  /** The cell's name, column and row: "Website of Home". */
  label: string
  /** The saved address, or null when there's none. */
  value: string | null
  /** Saves the address, or null to clear it (the box left blank). Rejects with the AppError. */
  save: (link: string | null) => Promise<unknown>
  /** The link's text at rest. Defaults to the address without its scheme. */
  linkText?: string | ((href: string) => ReactNode)
  /** What the cell says with no address. Defaults to "Not set". */
  emptyLabel?: string
  /** The input's width class. Defaults to `w-64`. */
  inputClassName?: string
}

// A web or email address (`example.com` gains https://), blank for none.
// Another scheme (`javascript:`) or a space inside the address is refused
// before anything is sent: `linkRule`, shared with `inPlace.link`.
const LINK_RULE: Schema<string | null> = linkRule

/**
 * A link out of the app as LinkCell shows one at rest: the link tone,
 * underlined, an external-link mark, opening in a new tab (said to a
 * screen reader). `href` must be one `linkHref` returned.
 */
export function LinkOut({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-sm text-link underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
      <ExternalLinkIcon aria-hidden="true" className="ml-0.5 inline size-3 align-baseline" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

function shownLinkText(href: string, linkText: LinkCellProps['linkText']) {
  if (typeof linkText === 'function') return linkText(href)
  return linkText ?? href.replace(/^(https?:\/\/|mailto:)/i, '').replace(/\/$/, '')
}

/** An optional link: shown as a link out (or the not-set label), edited as one line; blank clears it. */
export function LinkCell({ label, value, save, linkText, emptyLabel = 'Not set', inputClassName = 'w-64' }: LinkCellProps) {
  // Only an address the editor would have saved is shown as a link: a
  // stored `javascript:` reads as text, never as something to click.
  const href = value ? linkHref(value) : null
  return (
    <EditableField
      keepPencilRoom
      label={label}
      layout="inline"
      edit={editInPlace<string, string | null>({
        kind: 'text',
        value: value ?? '',
        schema: LINK_RULE,
        save,
        control: (props) => (
          <Input
            id={props.id}
            type="url"
            inputMode="url"
            className={inputClassName}
            value={props.value}
            placeholder="https://"
            readOnly={props.disabled}
            aria-invalid={props.invalid || undefined}
            aria-label={props.label}
            aria-describedby={props.describedBy}
            onChange={(event) => props.onChange(event.target.value)}
          />
        ),
      })}
    >
      {!value ? (
        <span className="text-muted-foreground">{emptyLabel}</span>
      ) : href ? (
        <LinkOut href={href}>{shownLinkText(href, linkText)}</LinkOut>
      ) : (
        value
      )}
    </EditableField>
  )
}

// ─── More cells: a line of text, a day, a rating, a choice that can be
// empty, and several choices. Each is an EditableValue over the matching
// `inPlace` preset (several choices over MultiPick), so it reads, checks
// and saves exactly as the same field does on a record's view.

export type TextCellProps = {
  /** The cell's name, column and row: "Author of Dune". */
  label: string
  /** The saved text, or null when there's none. */
  value: string | null
  /** Saves the trimmed text, or null for a blank box. Rejects with the AppError. */
  save: (text: string | null) => Promise<unknown>
  /** The most characters it takes. */
  maxLength?: number
  /** What the cell says with no text. Defaults to the dash ("Not set"). */
  emptyLabel?: string
  /** The input's width class. Defaults to `w-48`. */
  inputClassName?: string
}

/** One line of optional text: Enter saves, a blank box clears it. */
export function TextCell({ label, value, save, maxLength, emptyLabel, inputClassName = 'w-48' }: TextCellProps) {
  return (
    <EditableField
      keepPencilRoom
      label={label}
      layout="inline"
      emptyLabel={emptyLabel}
      edit={withInputClass(inPlace.text({ value, save, maxLength }), inputClassName)}
    />
  )
}

export type DateCellProps = {
  /** The cell's name, column and row: "Watched of Dune". */
  label: string
  /** The saved day, `'YYYY-MM-DD'`, or null. */
  value: PlainDate | null
  /** Saves the day, or null when it's cleared. Rejects with the AppError. */
  save: (day: PlainDate | null) => Promise<unknown>
  /** How the day reads. Defaults to `{ dateStyle: 'medium' }`. */
  format?: Intl.DateTimeFormatOptions
  /** What the cell says with no day. Defaults to the dash. */
  emptyLabel?: string
}

/** A day in DateField (its calendar opens with the cell; a pick saves), as every other day in the app. */
export function DateCell({ label, value, save, format, emptyLabel }: DateCellProps) {
  return (
    <EditableField keepPencilRoom label={label} layout="inline" emptyLabel={emptyLabel} edit={inPlace.date({ value, save, format })} />
  )
}

export type RatingCellProps = {
  /** The cell's name, column and row: "Rating of Dune". */
  label: string
  /** The saved score, or null for none. */
  value: number | null
  /** Saves the score, or null when the set star is pressed again. Rejects with the AppError. */
  save: (score: number | null) => Promise<unknown>
  /** How many stars. Defaults to 5. */
  max?: number
  /** Stars (the default) or hearts. */
  glyph?: InPlaceRatingConfig['glyph']
}

/** A score as stars, always there: a click on a star saves it, pressing it again clears it. */
export function RatingCell({ label, value, save, max, glyph }: RatingCellProps) {
  return <EditableField keepPencilRoom label={label} layout="inline" edit={inPlace.rating({ value, save, max, glyph })} />
}

export type OptionalChoiceCellProps<T extends string | number> = {
  /** The cell's name, column and row: "Format of Dune". */
  label: string
  /** The saved value, or null when there's none. */
  value: T | null
  /** Every option, in the order the list shows them, after "Not set". */
  options: readonly InPlaceOption<T>[]
  /** Saves the pick, or null for "Not set". Rejects with the AppError. */
  save: (value: T | null) => Promise<unknown>
  /** How an option reads at rest, on the trigger and in the list (a badge). Defaults to its label. */
  render?: (value: T, label: string) => ReactNode
  /** The none option's words and the empty cell's. Defaults to "Not set" in the list, the dash in the cell. */
  emptyLabel?: string
}

/** A single choice that can be empty: its list opens with the cell, starting with "Not set"; a pick saves. */
export function OptionalChoiceCell<T extends string | number>({ label, value, options, save, render, emptyLabel }: OptionalChoiceCellProps<T>) {
  return (
    <EditableField
      keepPencilRoom
      label={label}
      layout="inline"
      emptyLabel={emptyLabel}
      edit={inPlace.select<T>({ value, options, save, render, emptyLabel })}
    />
  )
}

export type MultiChoiceCellProps<T extends string | number> = {
  /** The cell's name, column and row: "Tags of Dune". */
  label: string
  /** The saved picks. */
  value: readonly T[]
  /** Every option, in the order they're offered and shown. */
  options: readonly MultiPickOption<T>[]
  /** Saves the picks, in the options' order. Rejects with the AppError. */
  save: (value: T[]) => Promise<unknown>
  /** How the picks read at rest. Defaults to their labels, comma-separated. */
  render?: (value: readonly T[]) => ReactNode
  /** What the cell says with none picked. Defaults to the dash. */
  emptyLabel?: string
  /** The picker's width class. Defaults to `w-64`. */
  pickerClassName?: string
}

/** Several choices: Enter picks, leaving the cell saves; order alone isn't a change. */
export function MultiChoiceCell<T extends string | number>({
  label,
  value,
  options,
  save,
  render,
  emptyLabel,
  pickerClassName = 'w-64',
}: MultiChoiceCellProps<T>) {
  const ordered = (picked: readonly T[]) => options.map((option) => option.id).filter((id) => picked.includes(id))
  const labels = ordered(value).map((id) => options.find((option) => option.id === id)?.label ?? String(id))
  return (
    <EditableField
      keepPencilRoom
      label={label}
      layout="inline"
      emptyLabel={emptyLabel}
      edit={editInPlace<T[]>({
        kind: 'multi',
        value: ordered(value),
        save,
        isEqual: (a, b) => [...a].sort().join() === [...b].sort().join(),
        control: (props) => (
          <div className={pickerClassName}>
            <MultiPick
              id={props.id}
              options={options}
              value={props.value}
              onValueChange={(picked) => props.onChange(ordered(picked))}
              readOnly={props.disabled}
              aria-label={props.label}
              aria-describedby={props.describedBy}
            />
          </div>
        ),
      })}
    >
      {value.length === 0 ? undefined : render ? render(ordered(value)) : labels.join(', ')}
    </EditableField>
  )
}

// A preset's text box at the cell's width.
function withInputClass(edit: EditInPlace, className: string): EditInPlace {
  return { ...edit, control: (props) => <div className={className}>{edit.control(props)}</div> }
}
