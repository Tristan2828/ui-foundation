// Edits a list of sub-records inside a parent's form: one row per item,
// each with move up / move down / remove, and an Add button below. The one
// control for every "sub-records" section of an entity plan
// (conventions/docs/entity-plan-template.md): Widget's checklist, a task's
// checklist and links.
//
// It owns the row chrome only. Each item's fields are the app's (rendered
// by `renderItem`), and so is the state: pass react-hook-form's
// useFieldArray `fields`, `append`, `remove` and `move`, so the items save
// with the parent's form and their errors bind like any other field.
//
// A long list of rich items can show each item as one line instead
// (`summary`): the line is a button that opens the item to its fields,
// one item at a time (list-editor-rows.ts), with the row buttons beside
// it. And `onDuplicate` puts a Duplicate button beside Remove, for lists
// whose items repeat with small changes. Without either, every item shows
// its fields, as before.
//
// On a phone the row buttons would crowd the item (a long name wrapping
// to three lines), so below md each row has one ⋯ button instead, whose
// menu holds the same Move Up, Move Down, Duplicate and Remove. From md
// up the buttons sit beside the item as they always have.
//
// Editing a list in place on a view (editable-list.tsx) is built on it
// too, so the rows and their buttons match the form's: there, `add` is the
// in-place Add box, and `disabled` holds the buttons while a change saves.
//
// The order buttons are RowOrder's (row-order.tsx): the focus stays on Up
// or Down at either end, and a move is announced. Remove puts the focus on
// the row that takes the removed one's place (its Remove, or its ⋯ on a
// phone), else the row before, else Add. `itemNoun` names the rows
// ("link 2") and Add ("Add link") from one word.
//
// A list saved as one draft (its own Save Changes) keeps a removed item
// listed, struck through with Undo, until the save (`removed`); moves pass
// over it. Its rows can carry the draft's marks (New, Edited, Changed
// Elsewhere), a menu of their own actions (`rowMenu`, or every button in
// one ⋯ with `menu="always"`), a question under the row (`below`) and
// column names above the list (`header`). The row buttons' room is one
// width on every row and the header (a subgrid), so columns an app draws
// inside `renderItem` line up down the list.
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRightIcon, CopyIcon, PlusIcon, Trash2Icon, Undo2Icon } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { followOpenItem, isItemOpen, liveNeighbour } from './list-editor-rows'
import { RowOrder } from './row-order'

/** An item's state in an app's draft: New, Edited, or Changed Elsewhere (saved by someone else since the draft began). */
export type ListEditorMark = 'new' | 'changed' | 'conflict'

// The row's marks, for ListEditorMarks inside the row's renderItem.
const RowMarks = createContext<{ marks: readonly ListEditorMark[]; removed: boolean } | null>(null)

/**
 * Where an item's marks go, inside its `renderItem` (after its name). An
 * item that doesn't render it has its marks at the row's end. Outside a
 * ListEditor row it draws nothing.
 */
export function ListEditorMarks() {
  const row = useContext(RowMarks)
  if (!row) return null
  return <MarkBadges marks={row.marks} removed={row.removed} placed />
}

// Badges a removed row's strike doesn't cross. A line-through reaches every
// in-flow box under the one that sets it, flex items included (a badge in a
// flex row is one, however inline-flex it is), but not into an atomic
// inline. So the badges sit in an inline-flex box inside a plain block: a
// flex item itself, the block is struck, but holds no text of its own to
// draw the line through. A zero line height keeps the block as tall as the
// badges.
function Unstruck({ className, children, ...rest }: { className?: string; children: ReactNode; 'data-slot': string; 'data-marks-placed'?: string }) {
  return (
    <span {...rest} className={cn('inline-block leading-[0]', className)}>
      <span className="inline-flex flex-wrap items-center gap-1 align-top leading-normal">{children}</span>
    </span>
  )
}

/**
 * An app's own badges in a ListEditor row (a status, a range), inside its
 * `renderItem`: a removed row strikes its text through but never these.
 * A badge put straight into a flex row would be struck with it.
 */
export function ListEditorBadges({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <Unstruck data-slot="list-editor-badges" className={className}>
      {children}
    </Unstruck>
  )
}

// New and Edited, then Removed, then Changed Elsewhere. A removed item
// shows Removed in place of New and Edited; a delete can still conflict.
// Unstruck, so a removed row's strike doesn't cross them.
function MarkBadges({ marks, removed, placed }: { marks: readonly ListEditorMark[]; removed: boolean; placed: boolean }) {
  const badges = [
    !removed && marks.includes('new') && (
      <Badge key="new" variant="outline-info">
        New
      </Badge>
    ),
    !removed && marks.includes('changed') && (
      <Badge key="changed" variant="outline-info">
        Edited
      </Badge>
    ),
    removed && (
      <Badge key="removed" variant="outline-destructive">
        Removed
      </Badge>
    ),
    marks.includes('conflict') && (
      <Badge key="conflict" variant="outline-warning">
        Changed Elsewhere
      </Badge>
    ),
  ].filter(Boolean)
  if (badges.length === 0) return null
  return (
    <Unstruck
      data-slot="list-editor-marks"
      data-marks-placed={placed ? '' : undefined}
      // At the row's end only when the item didn't place them itself.
      className={cn(!placed && 'ml-auto shrink-0 self-center group-has-[[data-marks-placed]]/row:hidden')}
    >
      {badges}
    </Unstruck>
  )
}

// The rows' names: from a noun ("link" gives "link 2" and "Add link"), or
// written out, `itemName` and `addLabel` together.
type ListEditorNaming =
  | {
      /**
       * What an item is, lower case: "link" names the rows "link 1",
       * "link 2" for their buttons ("Move link 2 up", "Remove link 2") and
       * Add "Add link". `itemName` or `addLabel` still override it.
       */
      itemNoun: string
      itemName?: (index: number) => string
      addLabel?: string
    }
  | {
      itemNoun?: undefined
      /**
       * How the row buttons name an item for a screen reader, e.g.
       * (i) => `item ${i + 1}` gives "Move item 2 up", "Remove item 2".
       * A summary line is named by it too: "item 2: Squat · 3 × 8 at 60 kg".
       */
      itemName: (index: number) => string
      /** The Add button's text, e.g. "Add item". */
      addLabel: string
    }

export type ListEditorProps = ListEditorNaming & ListEditorBase

export function ListEditor({
  items,
  renderItem,
  summary,
  invalid,
  onAdd,
  onRemove,
  onMove,
  onDuplicate,
  itemNoun,
  itemName: ownItemName,
  addLabel: ownAddLabel,
  emptyText = 'Nothing added yet.',
  max,
  add,
  disabled = false,
  removed,
  onRestore,
  rowMenu,
  menu,
  marks,
  below,
  header,
  'aria-label': ariaLabel,
}: ListEditorProps) {
  const itemName = ownItemName ?? ((index: number) => `${itemNoun} ${index + 1}`)
  const addLabel = ownAddLabel ?? `Add ${itemNoun}`
  return (
    <ListEditorBody
      {...{ items, renderItem, summary, invalid, onAdd, onRemove, onMove, onDuplicate, itemName, addLabel, emptyText, max, add, disabled }}
      {...{ removed, onRestore, rowMenu, menu, marks, below, header }}
      aria-label={ariaLabel}
    />
  )
}

type ListEditorBase = {
  /** One entry per item, with a stable key (useFieldArray's `fields`). */
  items: readonly { id: string }[]
  /** The item's own fields, for the item at this index. */
  renderItem: (index: number) => ReactNode
  /**
   * Shows each item as one line, this text (e.g. "Squat · 3 × 8 at 60 kg"),
   * that opens to its `renderItem` fields on a click, Enter or Space. One
   * item is open at a time; one just added or duplicated opens. For a long
   * list of rich items. Without it, every item shows its fields.
   */
  summary?: (index: number) => ReactNode
  /**
   * With `summary`: the item at this index has an error to show, e.g.
   * (i) => !!errors.steps?.[i]. It opens, beside the open one, until the
   * error clears, so a refused save never hides why. react-hook-form's
   * focus on the first error then makes that item the open one.
   */
  invalid?: (index: number) => boolean
  /** The Add button's action. Not needed with `add`. */
  onAdd?: () => void
  onRemove: (index: number) => void
  onMove: (from: number, to: number) => void
  /**
   * Puts a Duplicate button beside Remove. The app inserts the copy right
   * after the original, e.g. (i) => insert(i + 1, { ...getValues(`steps.${i}`) }),
   * leaving out anything a copy mustn't share (a saved id). With `summary`,
   * the copy opens. Disabled once `max` is reached, as Add is.
   */
  onDuplicate?: (index: number) => void
  /** Shown instead of the list when it's empty. */
  emptyText?: string
  /** The most items allowed; Add and Duplicate are disabled once reached. */
  max?: number
  /** In place of the Add button: what adds an item (editing in place's Add box). */
  add?: ReactNode
  /** The row buttons and Add can't be used (a change is saving). */
  disabled?: boolean
  /** Names the list (e.g. the field's label). */
  'aria-label'?: string
  /**
   * A draft's removed item: the item at this index is removed but stays
   * in `items` until the app's draft is saved. It's drawn muted and
   * struck through, marked Removed, never opens, and its only button is
   * Undo ("Undo removing <name>"), which calls `onRestore`. Moves pass
   * over it, and it doesn't count toward `max`. With `removed`, Remove
   * calls `onRemove` and the app marks the item; the focus goes to its
   * Undo, and from Undo back to the row's ⋯ (or its Remove from md up).
   */
  removed?: (index: number) => boolean
  /** Undo for a removed item. Needed with `removed`. */
  onRestore?: (index: number) => void
  /**
   * The row's own actions, first in its ⋯ menu, before Move Up:
   * DropdownMenuItem, or a DropdownMenuGroup with a DropdownMenuLabel,
   * DropdownMenuSeparator between groups. From md up, without
   * `menu="always"`, a ⋯ after the row buttons holds them.
   */
  rowMenu?: (index: number) => ReactNode
  /**
   * Where the row's buttons are. 'phone' (the default): beside the row
   * from md up, one ⋯ below md. 'always': one ⋯ at every width, holding
   * `rowMenu`, Move Up, Move Down, Duplicate and Remove, for rows that
   * read as text. Below md that ⋯ is 44px.
   */
  menu?: 'phone' | 'always'
  /**
   * The item's state in an app's draft, each a badge: 'new' (New) and
   * 'changed' (Edited) tint the row; 'conflict' (Changed Elsewhere) is a
   * warning, saved elsewhere since the draft began. The badges go where
   * the item puts `<ListEditorMarks />`, else at the row's end, before
   * its buttons (after the summary, with `summary`). A removed item
   * shows Removed in place of New and Edited.
   */
  marks?: (index: number) => readonly ListEditorMark[]
  /**
   * A line under the item, across the row and its buttons, never struck
   * through: a question the row asks before it can be saved.
   */
  below?: (index: number) => ReactNode
  /**
   * A line above the items, laid out as an item's content is (the
   * column names of a list whose items are columns), with the row
   * buttons' room kept empty so its columns line up with the items'.
   * Shown from md up; hidden from screen readers, as each item's values
   * read for themselves.
   */
  header?: ReactNode
}

function ListEditorBody({
  items,
  renderItem,
  summary,
  invalid,
  onAdd,
  onRemove,
  onMove,
  onDuplicate,
  itemName,
  addLabel,
  emptyText,
  max,
  add,
  disabled = false,
  removed,
  onRestore,
  rowMenu,
  menu = 'phone',
  marks,
  below,
  header,
  'aria-label': ariaLabel,
}: ListEditorBase & { itemName: (index: number) => string; addLabel: string; emptyText: string }) {
  // A draft's removed items stay listed; the rest are the live ones, which
  // the moves, the "2 of 5" and `max` count.
  const gone = items.map((_, index) => removed?.(index) ?? false)
  const goneKey = gone.map((flag) => (flag ? '1' : '0')).join('')
  const liveCount = gone.filter((flag) => !flag).length
  const livePlace = (index: number) => gone.slice(0, index).filter((flag) => !flag).length
  const atMax = max !== undefined && liveCount >= max

  // The open item, by id. When the ids change (an add, a move, a remove),
  // it follows them here, in the render that shows the change, so a new
  // item's fields are already there when react-hook-form focuses them.
  const ids = items.map((item) => item.id)
  const [open, setOpen] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const [seen, setSeen] = useState(ids)
  if (seen.join('\n') !== ids.join('\n')) {
    setSeen(ids)
    setOpen(followOpenItem({ before: seen, after: ids, open, opening }))
    setOpening(false)
  }

  // An add or a duplicate asks for the item it makes to open. The app's
  // action runs in the same click, so its new id arrives with the ask.
  const addItem = () => {
    setOpening(true)
    onAdd?.()
  }
  const duplicate = (index: number) => {
    setOpening(true)
    onDuplicate?.(index)
  }

  // Remove takes the row away with its button: the focus goes to the row
  // now in its place (its Remove, or its ⋯ on a phone), else the row
  // before, else Add, once the list has re-rendered without it. A draft's
  // removed row stays, so the focus goes to its Undo; Undo gives it back
  // to the row's Remove (or its ⋯).
  const list = useRef<HTMLUListElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const removedAt = useRef<{ at: number; targets: string } | null>(null)
  // A move is said once the list shows it ("link 1, 1 of 3"), by one live
  // region beside the list: one in each row would be read as its text.
  // A list that saves first (editing in place) re-orders later: it's said
  // once the ids are no longer the ones the move was asked from. The place
  // and count are among the live items.
  const movedTo = useRef<{ to: number; id: string; from: string } | null>(null)
  const said = useRef<HTMLDivElement>(null)
  const idsNow = ids.join('\n')
  useLayoutEffect(() => {
    const move = movedTo.current
    if (move === null || move.from === idsNow || !said.current) return
    movedTo.current = null
    const now = idsNow.split('\n')
    const at = now.includes(move.id) ? now.indexOf(move.id) : move.to
    const flags = [...goneKey].map((flag) => flag === '1')
    const place = flags.slice(0, at).filter((flag) => !flag).length
    const count = flags.filter((flag) => !flag).length
    said.current.textContent = `${itemName(at)}, ${place + 1} of ${count}`
  }, [idsNow, goneKey, itemName])
  useLayoutEffect(() => {
    const focus = removedAt.current
    if (focus === null) return
    removedAt.current = null
    const rows = [...(list.current?.children ?? [])]
    const row = rows[Math.min(focus.at, rows.length - 1)]
    const target = [...(row?.querySelectorAll<HTMLElement>(focus.targets) ?? [])].find((element) => element.checkVisibility())
    ;(target ?? addButton.current)?.focus()
  }, [items, goneKey])
  const remove = (index: number) => {
    removedAt.current = { at: index, targets: '[data-undo], [data-remove], [data-slot="list-editor-row-menu"]' }
    // A removed row never opens.
    if (removed) setOpen((current) => (current === items[index]?.id ? null : current))
    onRemove(index)
  }
  const restore = (index: number) => {
    removedAt.current = { at: index, targets: '[data-remove], [data-slot="list-editor-row-menu"]' }
    onRestore?.(index)
  }

  // The row's buttons: RowOrder's Up and Down, then Duplicate and Remove,
  // beside the item from md up, all in one ⋯ menu on a phone. Both are
  // drawn and CSS shows one, so nothing jumps while the width is found;
  // the hidden one is out of the accessibility tree too.
  // RowOrder counts the live rows; a move goes to the next live item.
  const rowButtons = (index: number, name: string) => (
    <RowOrder
      index={livePlace(index)}
      count={liveCount}
      name={name}
      onMove={(from, to) => {
        const target = liveNeighbour(gone, index, to > from ? 1 : -1)
        if (target === null) return
        movedTo.current = { to: target, id: items[index]!.id, from: idsNow }
        onMove(index, target)
      }}
      announce={false}
      disabled={disabled}
      menuOnly={menu === 'always'}
      menuItemsBefore={rowMenu?.(index)}
      slots={{ buttons: 'list-editor-row-buttons', menu: 'list-editor-row-menu' }}
      buttons={
        <>
          {onDuplicate && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Duplicate ${name}`}
              disabled={disabled || atMax}
              focusableWhenDisabled
              onClick={() => duplicate(index)}
            >
              <CopyIcon />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            data-remove=""
            aria-label={`Remove ${name}`}
            disabled={disabled}
            focusableWhenDisabled
            onClick={() => remove(index)}
          >
            <Trash2Icon />
          </Button>
        </>
      }
      menuItems={
        <>
          {onDuplicate && (
            <DropdownMenuItem disabled={atMax} onClick={() => duplicate(index)}>
              <CopyIcon aria-hidden="true" />
              Duplicate
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => remove(index)}>
            <Trash2Icon aria-hidden="true" />
            Remove
          </DropdownMenuItem>
        </>
      }
    />
  )

  // A removed row's only button.
  const undoButton = (index: number, name: string) => (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      data-undo=""
      aria-label={`Undo removing ${name}`}
      disabled={disabled}
      focusableWhenDisabled
      onClick={() => restore(index)}
      className={cn(menu === 'always' && 'max-md:h-11')}
    >
      <Undo2Icon aria-hidden="true" />
      Undo
    </Button>
  )

  // The list is a two-column grid (the items, then the row buttons' room)
  // that the header, the list and each row share as a subgrid, so the
  // buttons' room is as wide as the widest row's on every row.
  return (
    <div className="flex flex-col gap-2">
      {items.length === 0 ? (
        <p className="type-caption text-muted-foreground">{emptyText}</p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-1 gap-y-1">
          {header != null && (
            <div
              aria-hidden="true"
              data-slot="list-editor-header"
              className="col-span-2 grid grid-cols-subgrid type-caption text-muted-foreground max-md:hidden"
            >
              <div className="flex min-w-0 items-start gap-2">{header}</div>
            </div>
          )}
          <ul ref={list} aria-label={ariaLabel} className="col-span-2 grid grid-cols-subgrid gap-y-2">
            {items.map((item, index) => {
              const name = itemName(index)
              const isRemoved = gone[index]!
              const rowMarks = marks?.(index) ?? []
              const tint = isRemoved ? undefined : rowMarks.includes('new') ? 'new' : rowMarks.includes('changed') ? 'changed' : undefined
              const endMarks = marks && <MarkBadges marks={rowMarks} removed={isRemoved} placed={false} />
              const trailing = (
                <div className="flex items-start justify-end gap-1">{isRemoved ? undoButton(index, name) : rowButtons(index, name)}</div>
              )
              const underneath = below?.(index)
              const rowProps = {
                'data-removed': isRemoved ? '' : undefined,
                'data-mark': tint,
                'data-conflict': rowMarks.includes('conflict') ? '' : undefined,
                className: cn(
                  'group/row col-span-2 grid grid-cols-subgrid items-start gap-y-2',
                  // New and Edited rows are tinted; the ring carries the
                  // tint past the content's edge without moving it.
                  tint && 'rounded-sm bg-muted/50 ring-4 ring-muted/50',
                  isRemoved && 'text-muted-foreground',
                ),
              }
              const line = underneath != null && underneath !== false && <div className="col-span-2 min-w-0">{underneath}</div>
              if (!summary) {
                return (
                  <li key={item.id} {...rowProps}>
                    <RowMarks.Provider value={{ marks: rowMarks, removed: isRemoved }}>
                      <div className={cn('flex min-w-0 items-start gap-2', isRemoved && 'line-through')}>
                        {renderItem(index)}
                        {endMarks}
                      </div>
                      {trailing}
                      {line}
                    </RowMarks.Provider>
                  </li>
                )
              }
              // A summary line: the whole line is the button (named by the
              // item's name, then its summary), the row buttons beside it,
              // and the fields under it while it's open. Clicking the line
              // again closes it; an item with an error stays open. Going into
              // an item's fields makes it the open one, so one opened by its
              // error doesn't close under the caret once the error clears.
              // A removed item's line is plain text: it never opens.
              const summaryText = (
                <>
                  <span className="sr-only">{name}: </span>
                  <span className="min-w-0 flex-1 truncate">{summary(index)}</span>
                  {endMarks}
                </>
              )
              return (
                <li key={item.id} {...rowProps}>
                  <RowMarks.Provider value={{ marks: rowMarks, removed: isRemoved }}>
                    {isRemoved ? (
                      <>
                        <div className="flex min-h-7 min-w-0 items-center gap-1.5 px-1.5 py-1 type-body line-through">
                          <ChevronRightIcon aria-hidden="true" className="invisible size-4 shrink-0" />
                          {summaryText}
                        </div>
                        {trailing}
                      </>
                    ) : (
                      <Collapsible
                        open={isItemOpen({ id: item.id, open, invalid: invalid?.(index) ?? false })}
                        onOpenChange={(next) => setOpen((current) => (next ? item.id : current === item.id ? null : current))}
                        className="col-span-2 grid grid-cols-subgrid items-start gap-y-2"
                      >
                        <CollapsibleTrigger className="group/summary flex min-h-7 min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-1 text-left type-body text-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
                          <ChevronRightIcon
                            aria-hidden="true"
                            className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]/summary:rotate-90 motion-reduce:transition-none"
                          />
                          {summaryText}
                        </CollapsibleTrigger>
                        {trailing}
                        <CollapsibleContent
                          className="col-span-2 flex min-w-0 items-start gap-2 pl-7"
                          onFocus={() => setOpen(item.id)}
                        >
                          {renderItem(index)}
                        </CollapsibleContent>
                      </Collapsible>
                    )}
                    {line}
                  </RowMarks.Provider>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      <div ref={said} aria-live="polite" className="sr-only" />
      {add ?? (
        <div>
          <Button ref={addButton} type="button" variant="outline" size="sm" onClick={addItem} disabled={disabled || atMax}>
            <PlusIcon />
            {addLabel}
          </Button>
        </div>
      )}
    </div>
  )
}
