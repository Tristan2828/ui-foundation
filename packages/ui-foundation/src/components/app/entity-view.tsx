// Generic read-only view of one record, the read-side partner of
// EntityForm: the record's title with a few status badges beside it, an
// actions area (Edit, Delete), and sections of label/value rows laid out to
// read rather than as a form. It owns the loading, not-found and error
// states, the way DataTable does for a list.
//
// Deliberately thin, like EntityForm: each value is the screen's own
// markup, built with the same cell patterns as the table's columns
// (badges, names of linked records, a done-count), and <Markdown> for
// long text. This component never formats a field. What it does guarantee
// is that an empty value reads as the plan's "not set" label, never a
// blank.
//
// A value can be any markup, a control included, and so can `badges`:
// that's where quick actions go (cell pattern 17), a value the plan marks
// as changed straight from this page and saved on its own through
// `useRecordUpdate`: a status picked in the header, a yes/no switch,
// checklist items ticked in place.
//
// Editing in place (cell pattern 18): a field, a `content` section or the
// title marked `edit` turns into its form control where it's shown, and
// saves when you leave it. This component runs it (one field open at a
// time, the leave-page prompt); EditableValue is each value's side, and a
// header badge uses it directly. A field not marked is read-only.
// Edit, in `actions`, stays for everything else. A sub-item list
// edits in place too (editInPlace's `list` kind, editable-list.tsx): its
// items added, edited, moved and removed on the page. Long text can
// autosave as it's typed (`autosave`), and be the editor itself, with no
// click to open (`alwaysEditable`).
//
// In the header, `subtitle` under the title (a goal, a one-line summary).
// Around the sections: `notice` (a <Notice>) under the header, across the
// page, for a state that decides what you do with the record; `strip` (a
// <KeyStats>) under that, the record's key numbers; `footer`
// (a <SourceCredit>) after them all, for crediting the data's source.
//
// Opened in a dialog over its list (RecordDialogRoute, record-dialog.tsx),
// the view is the same: its <h1> names the dialog, the back link gives way
// to the dialog's bar (Open full page, Close), and not found's way out
// closes the dialog.
//
// Printing the notes (print-notes.tsx): sections marked `print`
// (the long text: details, prep, questions) give the header a Print notes
// button, which prints those sections alone under the title and
// subtitle, with no rail, shell or buttons, on light paper.
//
// Three layouts. `tabs` (the default, record standard 1A): every section in
// one column capped at max-w-4xl, with no right rail. The short facts
// (sections placed `rail` with no `tab`) are the record's last tab, Details
// (`detailsTab`); a record with no other tab shows them in the column. A
// section placed `rail` *with* a `tab` is a narrow box beside that tab's
// sections (on a phone, under them): short facts only, never free text.
// `column`: one column, `placement` ignored. `rail` (legacy; see consuming.md): a narrow column on the right that stays in view while the main
// column scrolls, one column below the width two need (`mobileOrder`). The
// DOM is in that order at every width, so reading and tab order match the
// screen: beside each other, the columns' places come from the grid, not
// the DOM.
//
// Tabs: a main section with a `tab` goes under a tab list at
// the top of the main column, one tab per distinct name in the order the
// sections first give it, and only the selected tab's sections show. The
// rest of the main column stays above the list, and the rail always shows.
// The selected tab is `?tab=<slug>` (the history entry replaced, its state
// kept, so a record over its list stays the dialog); the first tab is the
// bare address, and an unknown slug reads as the first. Every tab's
// sections stay mounted, hidden, so a field open in place survives a
// switch. With no `tab` on any section, nothing changes.
//
// The tab bar (record standard 3B): bigger underline tabs (16px
// semibold, 14px on a phone), the open one plainly marked: a 3px
// primary line, a primary tint behind it (ui/tabs' line look) and its name
// bold in the theme colour (`text-primary-text`), each
// tab's count beside its name (`tabCounts`; none for zero). The bar sticks
// to the top of whatever scrolls (the page, or a record dialog's body) as
// the record scrolls under it, `tabsStickyTop` below the top, and once
// stuck it shows the record's name above the tabs, so the other tabs and
// the record you're on stay in view. Stuck is measured (a marker just
// above the bar, compared on every scroll), never guessed from the width.
//
// `leading`, left of the title: the record's mark or avatar, with the
// title, subtitle and badges beside it at every width. A rail field's
// label sits to the left of its value (`railFields`, `beside` by default),
// as in an issue tracker's sidebar, stacked again where the
// rail's list is too narrow for both.
//
// The record page standard: `badges` sit on the title's line,
// wrapping under a long title; Print notes is an icon (`IconAction`, its
// words the tooltip and name); an empty value reads as a dash
// (`emptyText`), and `emptyFields="fold"` folds each fields card's empty
// ones behind an "N empty" toggle, still edited in place once opened.
import { createContext, useContext, useEffect, useId, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Link, UNSAFE_LocationContext as LocationContext, useLocation, useNavigate, type Location } from 'react-router'
import { ArrowLeftIcon, ChevronDownIcon } from 'lucide-react'
import { cn } from 'cn'
import type { AppError } from '@/api/contracts'
import { ErrorState, RefreshErrorNotice } from '@/components/app/error-state'
import { queryFlags, type QueryState } from '@/components/app/query-state'
import { NoticeRegion } from '@/components/app/notice'
import { KeyStatsSkeleton } from '@/components/app/key-stats'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { edgeFadeStyle, useEdgeFade } from '@/hooks/use-edge-fade'
import { PrintNotes, type PrintNotesSection } from './print-notes'
import { EditInPlaceContext, type EditInPlace, type EditInPlaceList } from './edit-in-place'
import { keySections, sectionKey } from './entity-view-section-keys'
import { EditInPlaceStore } from './edit-in-place-store'
import { EditableList } from './editable-list'
import { editRowClass, onEditRowClick } from './edit-row'
import { EditableField, EditableValue, LeaveGuard } from './editable-value'
import { onlyForThisPerson, toastLostEdit } from './lost-edit-toast'
import { EmptyText } from './empty-value'
import { EMPTY_DASH, isEmptyValue } from '@/lib/empty-value'
import { useRecordDialog } from './record-dialog-context'
import { FIELD_LABEL, FIELD_ROW, FIELD_ROW_BASE, FIELD_VALUE } from './field-rows'
import { PageTrail, type PageCrumb } from './page-trail'
import { usePageTrail } from './page-trail-context'
import { entityViewTabSlug } from '@/lib/entity-view-tab'
import { FactAction, FactHint } from './fact-extras'
import { KeepPencilRoomContext } from './keep-pencil-room'
import { factsAsFields, statusSectionFirst, useWideParent, type EntityViewFact, type EntityViewFactAction } from './entity-view-facts'

export type EntityViewField = {
  label: string
  /**
   * The value as the screen renders it. `null`, `undefined`, `false`, `''`
   * and an empty array all count as empty and show `emptyLabel` instead,
   * so `{tags.map(...)}` or `{email}` can be passed as they are.
   */
  value?: ReactNode
  /** What an empty value reads as, for this field. Defaults to the view's `emptyText` (a dash). */
  emptyLabel?: string
  /**
   * Editable in place: `editInPlace({...})`, or a ready-made `inPlace`
   * preset, whose `shown` is the value when `value` is left out.
   * Unmarked, the value is read-only.
   */
  edit?: EditInPlace
}

/**
 * A titled card on the view: either label/value rows (`fields`), or one
 * block of content under the heading with no label of its own (`content`),
 * for long text (`<Markdown>`) or a sub-record list, where a label would
 * only repeat the heading. A block that's empty shows `emptyLabel`, the
 * same rule as a field.
 */
export type EntityViewSection = (
  | {
      /** The section's heading (an <h2>). Unique on its tab: two the same are told apart only by their place. */
      title: string
      fields: EntityViewField[]
    }
  | {
      /** The section's heading. */
      title: string
      /**
       * Short facts only: each a typed kind (a status, short
       * text, badges, a count, a link, a short-named record), never free
       * markup. Placed `rail` with no `tab`, the section goes in the facts
       * rail beside the tabs where the view has room (`factsRail`), else
       * in Details, as rows like `fields`.
       */
      facts: EntityViewFact[]
    }
  | {
      title: string
      content: ReactNode
      emptyLabel?: string
      /**
       * The block is editable in place, named by the section's title: long
       * text (`editInPlace({ kind: 'long-text', ... })`), or a list of
       * sub-items (`editInPlace({ kind: 'list', ... })`). A list shows its
       * own items, with `content` above them (a done-count, or nothing),
       * and `emptyLabel` in place of the items when there are none.
       */
      edit?: EditInPlace | EditInPlaceList
      /**
       * With a long-text `edit`, whether the task boxes (`- [ ] item`) of
       * the `<Markdown>` in `content` tick where they're read, saving
       * through `edit`'s save. Default `true`; `false` keeps them pictures.
       */
      tasks?: boolean
    }
) & {
  /**
   * `rail` for the short facts (a summary, label/value fields, a few
   * links), `main` (the default) for long text and long lists. In the
   * `tabs` layout (the default) a `rail` section with no `tab` goes in the
   * Details tab, and one with a `tab` in a narrow box beside that tab's
   * sections (short facts only, never free text). In the `rail` layout it
   * goes in the column on the right. The `column` layout ignores it.
   */
  placement?: EntityViewPlacement
  /**
   * The section is part of the record's printed notes: marking any one
   * adds a Print notes button to the header, which prints the marked
   * sections alone (their content as shown, read-only, nothing folded)
   * under the title and subtitle. `{ answerSpace: true }` also leaves
   * room under each item of the section's numbered lists, to write an
   * answer by hand (a visit's questions).
   */
  print?: boolean | { answerSpace?: boolean }
  /**
   * The tab the section goes under, by name ("Steps", "Used in"). In the
   * `tabs` layout a `rail` section with a tab sits beside the tab's own
   * sections; in the others a `rail` one ignores it. Any main section with a tab
   * adds a tab list to the main column, one tab per name in the order the
   * sections first give it; sections without one stay above the list. The
   * selected tab is in the address, `?tab=<slug of the name>`.
   */
  tab?: string
}

export type EntityViewPlacement = 'main' | 'rail'

/**
 * `tabs` (the default): one column, at most max-w-4xl wide, the
 * short facts (sections placed `rail`) in a Details tab after the record's
 * other tabs. `column`: one column, `placement` ignored. `rail` (legacy;
 * see consuming.md): the content
 * area's whole width, with the sections placed `rail` in a narrow column
 * on the right (one column on a narrow screen, rail first).
 */
export type EntityViewLayout = 'tabs' | 'column' | 'rail'

/**
 * Which column comes first where the rail layout is one column (a phone,
 * or a narrow content area): `rail-first` (the default) or `main-first`.
 */
export type EntityViewMobileOrder = 'rail-first' | 'main-first'

/**
 * How a rail section's fields lay out: `beside` (the default), the label
 * to the left of its value, stacked where the rail's list is narrower than
 * 18rem (a small phone); `stacked`, each label above its value.
 */
export type EntityViewRailFields = 'stacked' | 'beside'

/**
 * What a fields card does with its empty fields: `show` (the default),
 * each with the empty text; `fold`, the filled ones first and an
 * "N empty" toggle that opens the rest, still edited in place.
 */
export type EntityViewEmptyFields = 'show' | 'fold'

export type EntityViewProps = {
  /** The record's name or title, the page's <h1>, and the browser tab's once it loads (`documentTitle`). */
  title?: string
  /**
   * The browser tab's name for this record once it has loaded: `title`
   * unless this says otherwise, read as "<this> · <app>" inside `AppShell`.
   * `false` leaves the tab to the nav ("Widgets · <app>"). Loading, an
   * error, and leaving the view all show the nav's title.
   */
  documentTitle?: string | false
  /** The title is editable in place; `label` is the field's ("Name"). */
  titleEdit?: EditInPlace & { label: string }
  /**
   * Left of the title, top-aligned with it: the record's mark or avatar
   * (an image, an icon, initials), at a size of the screen's own choosing
   * (`size-10` to `size-16`). The title, subtitle and badges sit beside it
   * at every width. Decorative unless it says something the title doesn't:
   * give an image `alt=""`.
   */
  leading?: ReactNode
  /**
   * A line under the title, in muted body type: what the record is for (a
   * goal, a one-line summary). Any markup, an `<EditableValue>` included,
   * so it can be edited in place where it's shown.
   */
  subtitle?: ReactNode
  /**
   * A few status-like values on the title's line, after it, as `<Badge>`s,
   * or as the control that changes one when the plan makes it a quick
   * action (a status `Select`, a yes/no `Switch`). A title too long for
   * them on its line pushes them to the next; `subtitle` stays below.
   */
  badges?: ReactNode
  /**
   * The header's actions: the record's own commands in words (New visit,
   * Mark done), then the universal ones as an `<IconAction>` (Delete, with
   * its confirm dialog, `tone="destructive"`). They follow Print notes.
   */
  actions?: ReactNode
  /**
   * A state that decides what you do with the record, said before
   * anything else (a `<Notice>`): under the header, across the page at
   * every width. Announced when it appears or changes after the page loads.
   */
  notice?: ReactNode
  /**
   * A row of the record's key numbers (`<KeyStats>`) under the header and
   * its notice, across the page at every width: in the rail layout above
   * both columns, so on a phone it comes before the rail and the main
   * column. Left out in a small card dialog (RecordDialogRoute
   * `look="card"`): a tiny record's facts are its few rows, so
   * `cardStrip` keeps it there.
   */
  strip?: ReactNode
  /** Show `strip` in a small card dialog too; off by default. */
  cardStrip?: boolean
  /**
   * How many figures the record's `strip` holds: the loading skeleton
   * keeps a strip's box of that many, so the sections below don't jump
   * down by the strip's height when the record arrives. Left out, the
   * skeleton has no strip.
   */
  stripFigures?: number
  sections: EntityViewSection[]
  /**
   * Below every section (both columns in the rail layout), in small muted
   * type outside any card: where the record's data comes from
   * (`<SourceCredit>`), when its source's terms ask for a credit.
   */
  footer?: ReactNode
  /**
   * `tabs` (the default): the sections placed `rail` are a
   * Details tab after the other tabs (in the column where there's no other
   * tab). `column`: one column, `placement` ignored. `rail`: the sections
   * placed `rail` in a column on the right (legacy; drop it to move to
   * `tabs`).
   */
  layout?: EntityViewLayout
  /**
   * The `tabs` layout's facts tab: its name ("Details" by default). A
   * section of the record's own with this tab joins it.
   */
  detailsTab?: string
  /**
   * Each tab's count, by its name (`{ Updates: 2, Linked: 1 }`): the
   * records it holds, shown beside the name. A tab left out, or at 0,
   * shows none.
   */
  tabCounts?: Readonly<Record<string, number>>
  /**
   * How far from the top the tab bar sticks, for a page with a bar of its
   * own pinned to the top: any CSS length (`'3.5rem'`,
   * `'var(--page-bar-height)'`). Defaults to `0px`.
   */
  tabsStickyTop?: string
  /**
   * In the `rail` layout, where its columns stack (a phone): the rail
   * before the main column (`rail-first`, the default), or the main column
   * straight after the header and its `strip` (`main-first`). Two columns
   * wide, the rail stays on the right either way. The `column` layout
   * ignores it.
   */
  mobileOrder?: EntityViewMobileOrder
  /**
   * The Print notes action's words, when a section is marked `print`: its
   * tooltip and accessible name as an icon, its text as `words`. Defaults
   * to "Print notes".
   */
  printLabel?: string
  /** Print notes as an icon (`icon`, the default) or a button with its words (`words`). */
  printLook?: 'icon' | 'words'
  /** The rail's landmark name (its `<aside>`). Defaults to the title + " details". */
  railLabel?: string
  /**
   * The facts rail, in the `tabs` layout:
   * where the view has room (60rem beside it at Regular, more at the large
   * Text Sizes: a laptop's page, a record dialog), the sections of short
   * facts (`facts`, placed `rail`, no `tab`) go in a column
   * (`--facts-rail-width`: 300px, 375px at Large, 420px at Extra Large)
   * beside the record's body, and leave
   * Details. The strip stays above, full width; the rail starts level with
   * the first content under it (the open tab's first section, or the first
   * card when cards come before the tabs). A Details tab left with
   * nothing isn't drawn. Narrower (a phone), they're in Details. Sections with `fields` or
   * `content` never go in it: a rail holds short values only.
   */
  factsRail?: boolean
  /** The facts rail's landmark name (its `<aside>`). Defaults to the title + " facts". */
  factsRailLabel?: string
  /**
   * In the `rail` layout, a rail section's fields: each label to the left
   * of its value (`beside`, the default), falling back to
   * stacked where the rail is too narrow for both, or above it
   * (`stacked`). Once the rail's sections stack full width on a narrower
   * screen, labels sit beside values either way.
   */
  railFields?: EntityViewRailFields
  /**
   * Empty fields in a fields card (the rail's and the main column's):
   * shown with the empty text (`show`, the default), or folded (`fold`):
   * the card lists its filled fields, then "N empty" opens the rest in
   * their places, each still edited in place. A value set elsewhere moves
   * its field into the card.
   */
  emptyFields?: EntityViewEmptyFields
  /**
   * What an empty value reads as across the view (a field's or a block's
   * own `emptyLabel` wins): a dash by default, in the muted tone, read
   * by a screen reader as "Not set".
   */
  emptyText?: string
  /**
   * The record's query (a gateway detail query's result passes straight
   * in): loading, the error (a `notfound` with it) and Try Again (its
   * `refetch`) come from it. Each of `isLoading`, `error` and `onRetry`
   * given beside it wins over what it says.
   */
  query?: QueryState
  /** True while the record loads. Required without `query`. */
  isLoading?: boolean
  /**
   * The query's error. A `notfound` (including another user's record)
   * shows "Not found" and a way back, never a retry. Any other, before the
   * record has loaded, is the error state; after (a background refetch
   * that failed), the record stays as it is, an open field and its draft
   * with it, and the error shows above it with `onRetry`.
   */
  error?: AppError | null
  /** A promise (a query's `refetch()`) shows Try Again busy until it settles. */
  onRetry?: () => void | Promise<unknown>
  /**
   * The entity's list: a link above the title, and the not-found state's
   * way out. With `trail`, the crumbs above the record, from the top
   * down ("Finance", "Accounts"), the record's title follows them as the
   * page's own crumb and the trail takes the link's place: in AppShell's
   * bar (`usePageTrail`), or, outside the shell, above the title
   * (PageTrail). A record in a dialog shows neither: the dialog's bar
   * is its way back.
   */
  back: { to: string; label: string; trail?: readonly PageCrumb[] }
}

// The view's empty text and whether fields cards fold their empty ones,
// for every section without threading them through each layout.
const EmptyContext = createContext<{ text: string; fold: boolean }>({ text: EMPTY_DASH, fold: false })

// Whether the facts rail is drawn: the record's column then fills
// the room up to the rail (Details' reading-width cap off), and its fields
// rows keep a compact label (`FIELD_ROW.wide`) so the values get the rest.
const BesideFactsRailContext = createContext(false)

// The record's trail: the crumbs above it, then its own title
// once it has loaded; the list's crumb is the last until then.
function recordTrail(back: EntityViewProps['back'], title: string | undefined): PageCrumb[] | null {
  if (!back.trail) return null
  return title ? [...back.trail, { label: title }] : [...back.trail]
}

function BackLink({ back }: { back: EntityViewProps['back'] }) {
  return (
    <Link
      to={back.to}
      className="inline-flex w-fit items-center gap-1 rounded-sm type-label text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ArrowLeftIcon aria-hidden="true" className="size-4" />
      {back.label}
    </Link>
  )
}

function OrEmpty({ value, emptyLabel }: { value: ReactNode; emptyLabel: string | undefined }) {
  const empty = useContext(EmptyContext)
  return isEmptyValue(value) ? <EmptyText text={emptyLabel ?? empty.text} /> : value
}

// A preset shows its own value unless the screen gives one.
const fieldValue = (field: EntityViewField) => (field.value !== undefined ? field.value : field.edit?.shown)

type FieldPlace = keyof typeof FIELD_ROW

// A row as drawn: a field, or a fact with what only a fact has.
type RowField = EntityViewField & { hint?: string; action?: EntityViewFactAction; recordStatus?: boolean }

function FieldRow({ field, place }: { field: RowField; place: FieldPlace }) {
  const value = fieldValue(field)
  // An editable row is the target as a whole: the list's
  // row hover, its pencil at the end, a chevron on a phone.
  const editable = Boolean(field.edit)
  const shown = field.edit ? (
    <EditableValue label={field.label} edit={field.edit} look="row">
      <OrEmpty value={value} emptyLabel={field.emptyLabel} />
    </EditableValue>
  ) : (
    <OrEmpty value={value} emptyLabel={field.emptyLabel} />
  )
  return (
    <div
      className={cn(
        FIELD_ROW_BASE,
        FIELD_ROW[place],
        editable && cn(editRowClass, '-mx-2 px-2 first:pt-2 last:pb-2'),
        // Stars to tap (RatingInput) are five 44px targets on a
        // touch screen: wider than a narrow row's value column, so the
        // label goes above them there.
        'pointer-coarse:has-[[data-slot=rating-input]]:flex!',
      )}
      onClick={editable ? onEditRowClick : undefined}
    >
      <dt className={FIELD_LABEL}>{field.label}</dt>
      <dd className={cn(FIELD_VALUE, field.action && 'flex flex-col items-start gap-1.5')} data-record-status={field.recordStatus ? '' : undefined}>
        {field.hint ? (
          <span className="inline-flex max-w-full flex-wrap items-center gap-x-1">
            <span className="min-w-0 max-w-full">{shown}</span>
            <FactHint label={field.label} hint={field.hint} />
          </span>
        ) : (
          shown
        )}
        {field.action && <FactAction action={field.action} />}
      </dd>
    </div>
  )
}

// A fields card's rows. Folded (`emptyFields="fold"`), the filled fields
// show and the empty ones wait behind "N empty", which opens them in their
// places (the card's order kept) and then reads "Hide empty". Whether a
// field is empty is read on every render, so one filled elsewhere joins
// the card at once.
function FieldList({ fields, place }: { fields: RowField[]; place: FieldPlace }) {
  const empty = useContext(EmptyContext)
  const [open, setOpen] = useState(false)
  const listId = useId()
  const emptyCount = empty.fold ? fields.filter((field) => isEmptyValue(fieldValue(field))).length : 0
  const shown = emptyCount === 0 || open ? fields : fields.filter((field) => !isEmptyValue(fieldValue(field)))
  return (
    <div className="flex flex-col gap-3">
      {shown.length > 0 && (
        <dl id={listId} className="@container/fields flex flex-col divide-y divide-border">
          {shown.map((field) => (
            <FieldRow key={field.label} field={field} place={place} />
          ))}
        </dl>
      )}
      {emptyCount > 0 && (
        <button
          type="button"
          data-slot="entity-view-empty-toggle"
          aria-expanded={open}
          aria-controls={shown.length > 0 ? listId : undefined}
          onClick={() => setOpen((was) => !was)}
          className="inline-flex w-fit items-center gap-1 rounded-sm type-label text-muted-foreground underline underline-offset-3 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-11"
        >
          {open ? 'Hide Empty' : `${emptyCount} Empty`}
          <ChevronDownIcon aria-hidden="true" className={cn('size-3.5 transition-transform', open && 'rotate-180')} />
        </button>
      )}
    </div>
  )
}

function ViewSection({
  section,
  inRail = false,
  railFields = 'beside',
  bare,
  factsRail = false,
  side = false,
}: {
  section: EntityViewSection
  inRail?: boolean
  railFields?: EntityViewRailFields
  /** In a tab's own narrow side column (`TAB_SIDE`): never the wide rows. */
  side?: boolean
  /** In the facts rail: its rows side by side in the rail's narrow card. */
  factsRail?: boolean
  /**
   * In a small card dialog (RecordDialogRoute `look="card"`, record
   * standard 8A): no card round it, its heading a quiet label, or only
   * for a screen reader where it's the dialog's one section.
   */
  bare?: 'label' | 'hidden'
}) {
  const headingId = useId()
  const empty = useContext(EmptyContext)
  const besideFactsRail = useContext(BesideFactsRailContext)
  const place: FieldPlace = factsRail
    ? 'facts'
    : besideFactsRail && !side && bare === undefined
      ? 'wide'
      : !inRail
        ? 'page'
        : railFields === 'beside'
          ? 'railBeside'
          : 'rail'
  const body =
    'fields' in section || 'facts' in section ? (
      <FieldList fields={'fields' in section ? section.fields : factsAsFields(section.facts)} place={place} />
    ) : section.edit?.kind === 'list' ? (
      <div className="flex min-w-0 flex-col gap-2 type-body break-words text-foreground">
        {!isEmptyValue(section.content) && section.content}
        <EditableList label={section.title} edit={section.edit} emptyLabel={section.emptyLabel ?? empty.text} />
      </div>
    ) : (
      <div className="min-w-0 type-body break-words text-foreground">
        {section.edit ? (
          <EditableValue label={section.title} edit={section.edit} tasks={section.tasks}>
            <OrEmpty value={section.content} emptyLabel={section.emptyLabel} />
          </EditableValue>
        ) : (
          <OrEmpty value={section.content} emptyLabel={section.emptyLabel} />
        )}
      </div>
    )
  if (bare) {
    return (
      <section aria-labelledby={headingId} data-slot="entity-view-bare-section" className="flex flex-col gap-2">
        <h2 id={headingId} className={bare === 'hidden' ? 'sr-only' : 'type-label text-muted-foreground'}>
          {section.title}
        </h2>
        {body}
      </section>
    )
  }
  return (
    <section aria-labelledby={headingId}>
      <Card>
        <CardHeader>
          <h2 id={headingId} className="type-section-title text-foreground">
            {section.title}
          </h2>
        </CardHeader>
        <CardContent>{body}</CardContent>
      </Card>
    </section>
  )
}

// The rail layout's columns. The view is a container, so the switch to
// two columns follows the width the page actually has (the sidebar open
// or not), not the window's: two from 56rem (896px), where the main
// column still gets ~32rem beside a 22rem rail. Below that, one column in
// DOM order (header, rail, main, or main first); from it, the grid puts the rail on the
// right of row 1 and main on its left, both starting under the header.
const RAIL_LAYOUT = {
  page: '@container/view flex min-w-0 flex-col gap-6',
  columns: 'flex flex-col gap-6 @4xl/view:grid @4xl/view:grid-cols-[minmax(0,1fr)_--spacing(88)] @4xl/view:items-start',
  rail: '@4xl/view:col-start-2 @4xl/view:row-start-1',
  main: 'flex min-w-0 flex-col gap-6 @4xl/view:col-start-1 @4xl/view:row-start-1',
  // Main alone (no rail sections): the whole row.
  mainAlone: '@4xl/view:col-span-2',
  // Sticky only beside main, and only while the whole rail fits on screen
  // (`data-fits`, measured): a taller one scrolls with the page, so its end
  // is never stuck below the fold.
  sticky: '@4xl/view:data-[fits]:sticky @4xl/view:data-[fits]:top-6',
}

// The facts rail: the record's column at its usual reading width
// (max-w-4xl) and the rail beside it (`--facts-rail-width`: 300px, 375px
// at Large and 420px at Extra Large, so the page grows by the rail's
// extra width at those sizes). The strip stays above both, at
// full width; the rail starts level with the first content under it: the
// first section of the open tab (beside the tab's content, never its bar),
// or the first card when the record's first content isn't the tabs.
const FACTS_RAIL = {
  // Page width wide (data-width="wide" on <html>): no cap, the column fills the page.
  page: 'max-w-[calc(var(--container-4xl)+var(--spacing)*6+var(--facts-rail-width))] page-wide:max-w-none',
  columns: 'grid grid-cols-[minmax(0,1fr)_var(--facts-rail-width)] items-start gap-6',
  main: 'flex min-w-0 flex-col gap-6',
  rail: 'col-start-2 row-start-1 flex min-w-0 flex-col gap-6',
  // The tab bar over the column only: the rail's width and the gap (the
  // bar's own -mx-1 bleed kept on its left).
  barBeside: 'mr-[calc(var(--facts-rail-width)+var(--spacing)*5)]',
}

/** A section of short facts placed `rail` with no tab: the facts rail's, where it's drawn. */
function isRailFacts(section: EntityViewSection) {
  return 'facts' in section && section.placement === 'rail' && section.tab === undefined
}

function SkeletonCard({ rows, stacked }: { rows: number; stacked: boolean }) {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-32" />
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className={cn('flex flex-col gap-1', !stacked && 'sm:flex-row sm:gap-6')}>
            <Skeleton className="h-5 w-32" />
            <Skeleton className={cn('h-5', stacked ? 'w-full' : 'flex-1')} />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// The page's shape before the record arrives, in the layout it will have,
// so nothing jumps when it loads.
function EntityViewSkeleton({
  layout,
  mobileOrder,
  stripFigures,
}: {
  layout: EntityViewLayout
  mobileOrder: EntityViewMobileOrder
  stripFigures?: number
}) {
  const header = (
    <>
      <Skeleton className="h-5 w-24" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-64 max-w-full" />
        <Skeleton className="h-5 w-40" />
      </div>
      {stripFigures !== undefined && stripFigures > 0 && (
        <div data-slot="entity-view-strip">
          <KeyStatsSkeleton figures={stripFigures} />
        </div>
      )}
    </>
  )
  if (layout === 'rail') {
    const main = (
      <div className={RAIL_LAYOUT.main}>
        <SkeletonCard rows={6} stacked={false} />
      </div>
    )
    return (
      <div className={RAIL_LAYOUT.page} data-state="loading" data-layout="rail">
        {header}
        <div className={RAIL_LAYOUT.columns}>
          {mobileOrder === 'main-first' && main}
          <div className={cn(RAIL_LAYOUT.rail, 'flex flex-col gap-6')}>
            <SkeletonCard rows={4} stacked />
          </div>
          {mobileOrder === 'rail-first' && main}
        </div>
      </div>
    )
  }
  return (
    <div className="flex max-w-4xl flex-col gap-6 page-wide:max-w-none" data-state="loading">
      {header}
      {Array.from({ length: 2 }, (_, section) => (
        <SkeletonCard key={section} rows={4} stacked={false} />
      ))}
    </div>
  )
}

// The rail's top offset (top-6) plus as much again below it.
const RAIL_MARGIN_PX = 48

// Whether `element` fits in the window with room around it, re-measured
// whenever it or the window changes size (a field opening in place, a
// rotated phone).
function useFitsWindow() {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const [fits, setFits] = useState(false)
  useEffect(() => {
    if (!element) return
    const measure = () => setFits(element.offsetHeight + RAIL_MARGIN_PX <= window.innerHeight)
    // A ResizeObserver reports once as soon as it observes: the first measure.
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [element])
  return [setElement, fits] as const
}

function Rail({
  label,
  sections,
  fields,
}: {
  label: string
  sections: EntityViewSection[]
  fields: EntityViewRailFields
}) {
  const [ref, fits] = useFitsWindow()
  return (
    <aside
      ref={ref}
      aria-label={label}
      data-fits={fits ? '' : undefined}
      className={cn(RAIL_LAYOUT.rail, RAIL_LAYOUT.sticky, 'flex min-w-0 flex-col gap-6')}
    >
      {sections.map((section) => (
        <ViewSection key={sectionKey(section)} section={section} inRail railFields={fields} />
      ))}
    </aside>
  )
}

const TAB_PARAM = 'tab'

type ViewTab = {
  slug: string
  name: string
  sections: EntityViewSection[]
  /** Short facts beside the tab's sections (`tabs` layout: placed `rail`, with this tab). */
  side: EntityViewSection[]
  /** The facts tab (`detailsTab`): its cards capped at a reading width, their labels beside values. */
  details?: boolean
}

// The tabs, in the order the sections first name them. Two names with one
// slug ("Notes", "notes") are one tab, under the first. `side` sections
// (placed `rail` in the `tabs` layout) go beside their tab's own.
function tabsOf(sections: EntityViewSection[], side: EntityViewSection[] = []) {
  const tabs: ViewTab[] = []
  const tabFor = (name: string) => {
    const slug = entityViewTabSlug(name)
    let tab = tabs.find((each) => each.slug === slug)
    if (!tab) {
      tab = { slug, name, sections: [], side: [] }
      tabs.push(tab)
    }
    return tab
  }
  for (const section of sections) if (section.tab !== undefined) tabFor(section.tab).sections.push(section)
  for (const section of side) if (section.tab !== undefined) tabFor(section.tab).side.push(section)
  return tabs
}

// A tab with short facts beside its sections: two columns once the tab is
// 42rem wide (the side ~18rem), the facts under the sections below that.
const TAB_SIDE = {
  columns:
    'flex min-w-0 flex-col gap-6 @2xl/tab:grid @2xl/tab:grid-cols-[minmax(0,1fr)_--spacing(72)] @2xl/tab:items-start',
  main: 'flex min-w-0 flex-col gap-6',
  side: 'flex min-w-0 flex-col gap-6',
}

function TabBody({ tab, railFields }: { tab: ViewTab; railFields: EntityViewRailFields }) {
  const besideFactsRail = useContext(BesideFactsRailContext)
  if (tab.details) {
    // The facts on their own: a reading width, never the whole page. Beside
    // the facts rail the column is already that (the page's own cap), so
    // they fill it up to the rail, level with the tab bar.
    return (
      <div data-slot="entity-view-details" className={cn('flex w-full min-w-0 flex-col gap-6', !besideFactsRail && 'max-w-2xl')}>
        {tab.sections.map((section) => (
          <ViewSection key={sectionKey(section)} section={section} inRail railFields={railFields} />
        ))}
      </div>
    )
  }
  const main = tab.sections.map((section) => <ViewSection key={sectionKey(section)} section={section} />)
  if (tab.side.length === 0) return main
  return (
    <div className={TAB_SIDE.columns}>
      <div className={TAB_SIDE.main}>{main}</div>
      <aside aria-label={`${tab.name} Facts`} data-slot="entity-view-tab-side" className={TAB_SIDE.side}>
        {tab.side.map((section) => (
          <ViewSection key={sectionKey(section)} section={section} inRail railFields={railFields} side />
        ))}
      </aside>
    </div>
  )
}

// The tab list, under the sections with no tab, and every tab's sections
// (hidden but mounted unless selected). The selected tab is the address's,
// changed in place: the entry replaced, its state kept (a record over its
// list stays the dialog), the scroll where it was.
// Whether the tab bar is stuck: the marker just above it has scrolled
// above the bar's top. Read on every scroll anywhere (a capture listener:
// the page's or a dialog body's) and on resize.
function useStuck() {
  const [marker, setMarker] = useState<HTMLElement | null>(null)
  const [bar, setBar] = useState<HTMLElement | null>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    if (!marker || !bar) return
    const measure = () => setStuck(marker.getBoundingClientRect().top < bar.getBoundingClientRect().top - 1)
    measure()
    window.addEventListener('scroll', measure, { capture: true, passive: true })
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', measure, { capture: true })
      window.removeEventListener('resize', measure)
    }
  }, [marker, bar])
  return { setMarker, setBar, stuck }
}

function MainTabs({
  tabs,
  label,
  railFields = 'beside',
  title,
  counts,
  stickyTop,
  aside,
}: {
  tabs: ViewTab[]
  label: string
  railFields?: EntityViewRailFields
  /** The record's name, above the tabs while the bar is stuck. */
  title?: string
  counts?: Readonly<Record<string, number>>
  stickyTop?: string
  /**
   * The facts rail, when the tabs are the record's first content: it
   * sits beside the open tab, level with its first section, and the tab
   * bar keeps to the column.
   */
  aside?: ReactNode
}) {
  const { setMarker, setBar, stuck } = useStuck()
  const [tabList, setTabList] = useState<HTMLElement | null>(null)
  const fade = useEdgeFade(tabList)
  const countOf = (tab: ViewTab) => {
    if (!counts) return 0
    const key = Object.keys(counts).find((name) => entityViewTabSlug(name) === tab.slug)
    return key ? counts[key] ?? 0 : 0
  }
  const location = useLocation()
  const navigate = useNavigate()
  const asked = new URLSearchParams(location.search).get(TAB_PARAM)
  const selected = tabs.find((tab) => tab.slug === asked)?.slug ?? tabs[0]!.slug
  const select = (slug: string) => {
    const params = new URLSearchParams(location.search)
    if (slug === tabs[0]!.slug) params.delete(TAB_PARAM)
    else params.set(TAB_PARAM, slug)
    const search = params.toString()
    void navigate(
      { pathname: location.pathname, search: search ? `?${search}` : '', hash: location.hash },
      { replace: true, state: location.state, preventScrollReset: true },
    )
  }
  // Kept mounted, the closed tabs are hidden (no box), so beside the rail
  // only the open one takes the first column.
  const panels = tabs.map((tab) => (
    <TabsContent
      key={tab.slug}
      value={tab.slug}
      keepMounted
      className={cn('@container/tab flex min-w-0 flex-col gap-6 [font-size:inherit]', aside !== undefined && 'col-start-1 row-start-1')}
    >
      <TabBody tab={tab} railFields={railFields} />
    </TabsContent>
  ))
  return (
    <Tabs
      value={selected}
      onValueChange={(value) => select(String(value))}
      data-slot="entity-view-tabs"
      className="min-w-0 gap-6"
    >
      <div ref={setMarker} aria-hidden="true" data-slot="entity-view-tabs-marker" className="h-px -mb-6" />
      {/* Sticks as the record scrolls under it (3B); stuck, the record's
          name shows above the tabs. The page's own background, so what
          scrolls under it doesn't show through. Stuck, it grows by the
          name's line, the gap and pt-2, and gives the same back below:
          the bar is in the flow, so without that everything under
          it moved down as it stuck, under a click already in progress. */}
      <div
        ref={setBar}
        data-slot="entity-view-tab-bar"
        data-stuck={stuck ? '' : undefined}
        // A record dialog's body sets --entity-view-sticky-top to minus its
        // padding, so the bar sits at the body's own top edge there.
        style={{ top: stickyTop ?? 'var(--entity-view-sticky-top, 0px)' }}
        className={cn(
          'sticky z-10 -mx-1 flex min-w-0 flex-col gap-1 bg-background px-1 pt-0 data-[stuck]:pt-2 data-[stuck]:mb-[calc(-1*(var(--type-label-leading)+--spacing(3)))] data-[stuck]:shadow-[0_8px_12px_-10px_var(--color-foreground)]',
          aside !== undefined && FACTS_RAIL.barBeside,
        )}
      >
        {stuck && title && (
          <p data-slot="entity-view-tab-bar-title" aria-hidden="true" className="h-(--type-label-leading) truncate type-label font-semibold text-foreground">
            {title}
          </p>
        )}
        {/* Wider than the column (many tabs, a phone), the list scrolls
            sideways on its own, never the page, and fades out at each
            edge with more past it: a cut tab reads as "more this
            way", not as "Deta". A phone has no scrollbar under it; md up
            keeps a thin one for a mouse. The line under the tabs is the
            wrapper's, so the fade doesn't take it with it. */}
        <div data-slot="entity-view-tab-row" className="min-w-0 border-b border-border">
        <TabsList
          ref={setTabList}
          variant="line"
          activateOnFocus
          aria-label={label}
          data-fade-start={fade.start ? '' : undefined}
          data-fade-end={fade.end ? '' : undefined}
          style={edgeFadeStyle(fade)}
          className="h-auto w-full max-w-full justify-start gap-0 overflow-x-auto overflow-y-hidden p-0 md:gap-1 [scrollbar-width:thin] max-md:[scrollbar-width:none] max-md:[&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const count = countOf(tab)
            return (
              <TabsTrigger
                key={tab.slug}
                value={tab.slug}
                className="h-11 flex-none gap-1.5 rounded-b-none px-2.5 text-sm font-semibold text-muted-foreground group-data-horizontal/tabs:after:bottom-0 group-data-horizontal/tabs:after:h-[3px] after:bg-primary data-active:font-bold! data-active:text-primary-text md:px-4 md:text-base dark:text-muted-foreground dark:data-active:text-primary-text"
              >
                {/* The open name is bold: a hidden bold copy (::after, not in
                    the DOM's text or the tab's name) holds every tab at its
                    bold width, so choosing one moves none. */}
                <span
                  data-slot="entity-view-tab-name"
                  data-text={tab.name}
                  className="inline-grid after:invisible after:col-start-1 after:row-start-1 after:h-0 after:font-bold after:content-[attr(data-text)]"
                >
                  <span className="col-start-1 row-start-1">{tab.name}</span>
                </span>
                {count > 0 && (
                  <span
                    data-slot="entity-view-tab-count"
                    className="rounded-full bg-muted px-1.5 text-xs leading-[1.0625rem] font-medium tabular-nums text-foreground"
                  >
                    {count}
                  </span>
                )}
              </TabsTrigger>
            )
          })}
        </TabsList>
        </div>
      </div>
      {/* One wrapper with the rail or without it (`contents`, no box), so
          the panels never remount when the rail comes or goes: a field
          opened in a panel keeps its focus and its state. */}
      <div
        data-slot={aside === undefined ? undefined : 'entity-view-with-facts'}
        className={aside === undefined ? 'contents' : FACTS_RAIL.columns}
      >
        {panels}
        {aside}
      </div>
    </Tabs>
  )
}

// The `tabs` layout's sections (1A): the main column's untabbed sections,
// then the tab list, with the facts (placed `rail`, no tab) as the last
// tab, or in the column in their place when there's no other tab.
function tabsLayout(sections: EntityViewSection[], detailsTab: string) {
  const isFacts = (section: EntityViewSection) => section.placement === 'rail' && section.tab === undefined
  const side = sections.filter((section) => section.placement === 'rail' && section.tab !== undefined)
  const main = sections.filter((section) => section.placement !== 'rail')
  const facts = sections.filter(isFacts)
  const tabs = tabsOf(main, side)
  if (tabs.length === 0 || facts.length === 0) {
    return { above: sections.filter((section) => section.tab === undefined), tabs, factsInColumn: true }
  }
  const slug = entityViewTabSlug(detailsTab)
  const own = tabs.find((tab) => tab.slug === slug)
  if (own) {
    // The record's own tab of that name: the facts join it, drawn as its
    // own facts tab only if it held nothing else.
    own.details = own.sections.length === 0 && own.side.length === 0
    own.sections.push(...facts)
  } else tabs.push({ slug, name: detailsTab, sections: facts, side: [], details: true })
  return { above: main.filter((section) => section.tab === undefined), tabs, factsInColumn: false }
}

export function EntityView({
  title,
  documentTitle,
  titleEdit,
  leading,
  subtitle,
  badges,
  actions,
  notice,
  strip,
  cardStrip = false,
  stripFigures,
  sections: givenSections,
  footer,
  layout = 'tabs',
  detailsTab = 'Details',
  tabCounts,
  tabsStickyTop,
  mobileOrder = 'rail-first',
  railLabel,
  factsRail = false,
  factsRailLabel,
  railFields = 'beside',
  emptyFields = 'show',
  emptyText = EMPTY_DASH,
  printLabel = 'Print Notes',
  printLook = 'icon',
  query,
  isLoading: ownIsLoading,
  error: ownError,
  onRetry: ownOnRetry,
  back,
}: EntityViewProps) {
  const { isLoading, error, onRetry } = queryFlags(query, { isLoading: ownIsLoading, error: ownError, onRetry: ownOnRetry })
  // The record's status first among the sections in its place.
  const sections = statusSectionFirst(givenSections)
  keySections(sections)
  // Editing in place: one store per view, and the leave-page prompt only
  // while a field is open (or one is always editable).
  const [store] = useState(() => new EditInPlaceStore({ onLost: onlyForThisPerson(toastLostEdit) }))
  // Opened over its list (RecordDialogRoute): the heading names the dialog,
  // and the dialog's own bar replaces the back link.
  const dialog = useRecordDialog()
  const editing = useSyncExternalStore(
    store.subscribe,
    () => store.editing,
    () => store.editing,
  )
  // Loaded once at this address: a refetch that fails after that keeps the
  // record on screen (an open draft with it), the error above it. Read
  // through the router's context, so a view outside a router still renders.
  const here = (useContext(LocationContext) as { location: Location } | null)?.location.pathname ?? ''
  const [loadedAt, setLoadedAt] = useState<string | null>(null)
  if (!isLoading && !error && loadedAt !== here) setLoadedAt(here)
  if (isLoading && loadedAt !== null) setLoadedAt(null)
  const refreshError = error && error.kind !== 'notfound' && loadedAt === here ? error : null
  const failed = refreshError ? null : error
  useDocumentTitle(isLoading || failed || documentTitle === false ? undefined : (documentTitle ?? title))
  const trail = recordTrail(back, isLoading || failed ? undefined : (title ?? (documentTitle || undefined)))
  // In the shell, the trail goes up in its bar; a dialog leaves the bar
  // to the list under it.
  const inShell = usePageTrail(dialog ? null : trail)
  // The facts rail: only in the tabs layout, never in a card dialog.
  const [setRoot, wide] = useWideParent<HTMLDivElement>(factsRail && layout === 'tabs' && dialog?.look !== 'card')

  if (failed) {
    // A record that doesn't exist and one that belongs to another user are
    // the same plain 404, so not found never says which, and ErrorState
    // offers no retry for it. Its way out is the list, or the dialog's close.
    return (
      <ErrorState
        error={failed}
        onRetry={onRetry}
        back={failed.kind === 'notfound' ? (dialog ? { label: back.label, onClick: dialog.close } : back) : undefined}
      />
    )
  }

  if (isLoading) return <EntityViewSkeleton layout={layout} mobileOrder={mobileOrder} stripFigures={dialog?.look === 'card' && !cardStrip ? undefined : stripFigures} />

  const printSections: PrintNotesSection[] = sections
    .filter((section) => section.print)
    .map((section) => ({
      title: section.title,
      ...('fields' in section || 'facts' in section
        ? {
            fields: ('fields' in section ? section.fields : factsAsFields(section.facts, true)).map((field) => ({
              label: field.label,
              value: field.value !== undefined ? field.value : field.edit?.shown,
            })),
          }
        : { content: section.content, emptyLabel: section.emptyLabel }),
      answerSpace: typeof section.print === 'object' && section.print.answerSpace === true,
    }))
  const printButton = printSections.length > 0 && (
    <PrintNotes label={printLabel} look={printLook} title={title} subtitle={subtitle} sections={printSections} />
  )
  const railSections = sections.filter((section) => section.placement === 'rail')
  const mainSections = sections.filter((section) => section.placement !== 'rail')
  const tabsLabel = `${title ?? 'Record'} sections`
  // A tiny record in a small card dialog (8A): the facts as plain rows,
  // the dialog's own controls on the title's line.
  const card = dialog?.look === 'card'
  // Tabs: in the `tabs` layout the facts are a tab of their own (1A); in
  // the others a main section's `tab` (a rail one's is ignored).
  const railFacts = wide && !card ? sections.filter(isRailFacts) : []
  const shaped = layout === 'tabs' ? tabsLayout(railFacts.length > 0 ? sections.filter((section) => !isRailFacts(section)) : sections, detailsTab) : null
  const tabs = shaped ? shaped.tabs : tabsOf(mainSections)
  const tabbed = (section: EntityViewSection) => section.placement !== 'rail' && section.tab !== undefined
  const factsAside = railFacts.length > 0 && (
    <aside
      aria-label={factsRailLabel ?? `${title ?? 'Record'} facts`}
      data-slot="entity-view-facts-rail"
      className={FACTS_RAIL.rail}
    >
      {railFacts.map((section) => (
        <ViewSection key={sectionKey(section)} section={section} inRail factsRail />
      ))}
    </aside>
  )
  // The record's first content under the strip is the tab bar: the rail
  // goes in the tabs, beside the open tab's content.
  const factsInTabs = factsAside !== false && shaped !== null && shaped.above.length === 0 && tabs.length > 0
  const tabList = tabs.length > 0 && (
    <MainTabs
      tabs={tabs}
      label={tabsLabel}
      railFields={railFields}
      title={title}
      counts={tabCounts}
      stickyTop={tabsStickyTop}
      aside={factsInTabs ? factsAside : undefined}
    />
  )
  const main = (
    <div className={cn(RAIL_LAYOUT.main, railSections.length === 0 && RAIL_LAYOUT.mainAlone)}>
      {mainSections
        .filter((section) => !tabbed(section))
        .map((section) => (
          <ViewSection key={sectionKey(section)} section={section} />
        ))}
      {tabList}
    </div>
  )
  let body: ReactNode
  if (card) {
    body = (
      <div data-slot="entity-view-card-sections" className="flex flex-col gap-5">
        {sections.map((section) => (
          <ViewSection
            key={sectionKey(section)}
            section={section}
            inRail
            railFields={railFields}
            bare={sections.length === 1 ? 'hidden' : 'label'}
          />
        ))}
      </div>
    )
  } else if (layout === 'rail') {
    body = (
      <div className={RAIL_LAYOUT.columns}>
        {mobileOrder === 'main-first' && main}
        {railSections.length > 0 && (
          <Rail label={railLabel ?? `${title ?? 'Record'} details`} sections={railSections} fields={railFields} />
        )}
        {mobileOrder === 'rail-first' && main}
      </div>
    )
  } else if (shaped) {
    const column = (
      <>
        {shaped.above.map((section) =>
          section.placement === 'rail' ? (
            <ViewSection key={sectionKey(section)} section={section} inRail railFields={railFields} />
          ) : (
            <ViewSection key={sectionKey(section)} section={section} />
          ),
        )}
        {tabList}
      </>
    )
    // The cards (and any tabs after them) on the left, the facts beside
    // them from the first card. Without the rail beside them the same two
    // wrappers have no box (`contents`), so the rail coming or going
    // (`wide`, measured after the first render) remounts nothing in the
    // column.
    const besideCards = factsAside !== false && !factsInTabs
    body = (
      <div
        data-slot={besideCards ? 'entity-view-with-facts' : undefined}
        className={besideCards ? FACTS_RAIL.columns : 'contents'}
      >
        <div className={besideCards ? cn(FACTS_RAIL.main, 'col-start-1 row-start-1') : 'contents'}>{column}</div>
        {besideCards && factsAside}
      </div>
    )
  } else {
    body = (
      <>
        {sections
          .filter((section) => !tabbed(section))
          .map((section) => (
            <ViewSection key={sectionKey(section)} section={section} />
          ))}
        {tabList}
      </>
    )
  }

  return (
    <EditInPlaceContext.Provider value={store}>
    <EmptyContext.Provider value={{ text: emptyText, fold: emptyFields === 'fold' }}>
    <BesideFactsRailContext.Provider value={railFacts.length > 0}>
    <div
      ref={setRoot}
      className={
        layout === 'rail' && !card
          ? RAIL_LAYOUT.page
          : cn('flex flex-col', railFacts.length > 0 ? FACTS_RAIL.page : 'max-w-4xl page-wide:max-w-none', card ? 'gap-4' : 'gap-6')
      }
      data-facts-rail={railFacts.length > 0 ? '' : undefined}
      data-state="success"
      data-layout={layout}
      data-look={card ? 'card' : undefined}
    >
      {editing && <LeaveGuard store={store} />}
      {!dialog && !trail && <BackLink back={back} />}
      {!dialog && trail && !inShell && <PageTrail crumbs={trail} />}

      <header
        className={
          card ? 'flex items-start justify-between gap-3' : 'flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'
        }
      >
        {/* The title keeps at least 16rem beside the actions, which wrap
            under one another (right-aligned) rather than squeeze it: at
            36px buttons a record with many actions (eight) took the whole
            row and left the title 0px wide, a letter per line. */}
        <div className={cn('flex min-w-0 flex-1 items-start gap-3', !card && 'sm:min-w-64 sm:gap-4')}>
        {leading && (
          <div data-slot="entity-view-leading" className="flex shrink-0 items-center">
            {leading}
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {/* The title's line: the title, then the status and badges after
              it, wrapping under a title too long for both. */}
          <div data-slot="entity-view-title-line" className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <h1
              id={dialog?.titleId}
              className={cn('min-w-0 max-w-full break-words text-foreground', card ? 'type-section-title' : 'type-page-title')}
            >
              {titleEdit ? (
                // The title keeps its pencil's room: it ends its line, and a
                // long one fills its column, which a pencil hung past the
                // text would push the page wider than.
                <EditableField label={titleEdit.label} edit={titleEdit} layout="inline" keepPencilRoom>
                  {title}
                </EditableField>
              ) : (
                title
              )}
            </h1>
            {badges && (
              // An inline-edited badge keeps its pencil's room at rest
              // as a strip value does: its room opening on hover
              // moved the badges after it and could wrap the line.
              <KeepPencilRoomContext.Provider value>
                <div data-slot="entity-view-badges" className="flex flex-wrap items-center gap-1.5">
                  {badges}
                </div>
              </KeepPencilRoomContext.Provider>
            )}
          </div>
          {subtitle && (
            <div data-slot="entity-view-subtitle" className="type-body break-words text-muted-foreground">
              {subtitle}
            </div>
          )}
        </div>
        </div>
        {card ? (
          <div data-slot="entity-view-card-controls" className="flex shrink-0 items-center gap-1">
            {printButton}
            {actions}
            {dialog?.controls}
          </div>
        ) : (
          (actions || printButton) && (
            // A button with a hint line under it (ActionHint): the
            // buttons line up by their tops, so it stays level with the rest.
            <div className="flex min-w-0 flex-wrap items-center gap-2 has-[[data-slot=action-hint]]:items-start sm:justify-end">
              {printButton}
              {actions}
            </div>
          )
        )}
      </header>

      {/* Always rendered, so a notice that appears or changes later (a
          tick elsewhere on the page clears it) is announced; one there
          from the start is read in its place. Empty, it takes no gap. */}
      <NoticeRegion data-slot="entity-view-notice" className="flex flex-col gap-3">
        {refreshError && <RefreshErrorNotice error={refreshError} onRetry={onRetry} />}
        {notice}
      </NoticeRegion>

      {strip && (!card || cardStrip) && <div data-slot="entity-view-strip">{strip}</div>}

      {body}

      {footer && (
        <footer data-slot="entity-view-footer" className="type-caption text-muted-foreground">
          {footer}
        </footer>
      )}
    </div>
    </BesideFactsRailContext.Provider>
    </EmptyContext.Provider>
    </EditInPlaceContext.Provider>
  )
}
