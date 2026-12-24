// DataTable's tools from the list and record page standards, each drawn by
// data-table.tsx: the saved views' pills, the Columns menu, a
// row's actions, the row list a phone gets and a capped list's
// View all. Kept here so data-table.tsx stays about the table.
import { useState, type ReactNode } from 'react'
import type { Navigator } from 'react-router'
import { ChevronDownIcon, Columns3Icon, EllipsisIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { toggleVariants } from '@/components/ui/toggle'
import { DeleteAction, type DeleteActionProps } from './delete-action'
import { IconAction } from './icon-action'
import type { IconComponent } from './icon-component'
import { navCountText } from './app-shell-nav'
import { PILL_CLASS, PillGroup } from './pill-filter'
import { groupMenuViews, splitViews } from './split-views'
import { togglePick, type ColumnsPick } from './table-columns'

// --- saved views ----------------------------------------------------------

/**
 * A saved view as DataTable's `views` reads it: useTableUrlState's
 * TableView, which has these two among its fields.
 */
export type DataTableView = {
  /** The pill's word ("Current"); the view's id unless set. */
  label?: string
  /** The columns this view shows; while it's on they win over the Columns menu. */
  columns?: readonly string[]
  /**
   * How many records the view holds, after its label: "Needs a Look · 3".
   * The app counts them with its own query; the table doesn't.
   * null, undefined and 0 show no count, as the sidebar's counts and
   * EntityView's tab counts don't, and past 99 it reads "99+". It's part
   * of the pill's name ("Needs a Look, 3"). A view that has the key at all,
   * even undefined while the count loads, keeps room for a two-digit count
   * from the first render, so the pills don't move when it arrives.
   */
  count?: number | null
  /**
   * The view sits in the More Views menu, never a pill, however many
   * pills there are room for (DataTable `viewsShown`): for a view opened
   * now and then (Rate Played) that would crowd the row.
   */
  inMenu?: boolean
  /**
   * In the More Views menu, the views with the same group sit together
   * under it as a heading ("Your Views"), before the views with none. A
   * grouped view that's a pill draws as any pill.
   */
  group?: string
}

/** A view as ViewPills draws it. */
export type ViewPill = { id: string; label: string; count?: number | null; counted?: boolean; inMenu?: boolean; group?: string }

/** An item at the foot of the More Views menu ("Manage Views…"); a pick closes the menu. */
export type DataTableViewsMenuItem = { label: string; onSelect: () => void }

// The pills on one line that scrolls sideways under 48rem, wrapping wider,
// with More Views as the line's last item when any view is left over. The
// padding keeps the focus ring inside the scroll box.
export function ViewPills({
  views,
  value,
  onValueChange,
  label,
  shown,
  menuFooter,
  end,
}: {
  views: readonly ViewPill[]
  value: string | null
  onValueChange: (id: string) => void
  label: string
  /** How many pills before the rest go in the More Views menu; all unless set. */
  shown?: number
  /** Items at the foot of More Views, after a line; the button shows for them alone. */
  menuFooter?: readonly DataTableViewsMenuItem[]
  /** After the pills and More Views, on their line. */
  end?: ReactNode
}) {
  const { pills, menu } = splitViews(views, shown)
  const footer = menuFooter ?? []
  return (
    <div data-slot="data-table-views" className="max-md:-mx-1 max-md:overflow-x-auto max-md:p-1">
      <div className="flex flex-wrap items-center gap-1 max-md:w-max max-md:flex-nowrap">
        <PillGroup
          label={label}
          allLabel={null}
          options={pills.map((view) => ({ value: view.id, label: view.label, count: view.count, counted: view.counted }))}
          // No pill's id matches '' (filters set by hand, or a view in the
          // menu), so none is pressed.
          value={value !== null && pills.some((view) => view.id === value) ? value : ''}
          onValueChange={onValueChange}
          className="max-md:w-max max-md:flex-nowrap"
        />
        {menu.length > 0 || footer.length > 0 ? (
          <MoreViews views={menu} value={value} onValueChange={onValueChange} footer={footer} />
        ) : null}
        {end !== undefined && end !== null && end !== false ? (
          <div data-slot="data-table-views-end" className="flex items-center max-md:shrink-0">
            {end}
          </div>
        ) : null}
      </div>
    </div>
  )
}

// "Needs a Look · 3" as the pills draw it: nothing at 0 or while loading,
// "99+" past 99.
function viewText(view: ViewPill) {
  const count = navCountText(view.count ?? undefined)
  return count !== undefined ? `${view.label} · ${count}` : view.label
}

// The views left over, in a menu after the pills. While one of them is on,
// the button reads its label (and count) and is pressed like a pill. Each
// group is a section under its heading, before the views with none; the
// footer's items come last, after a line.
function MoreViews({
  views,
  value,
  onValueChange,
  footer,
}: {
  views: readonly ViewPill[]
  value: string | null
  onValueChange: (id: string) => void
  footer: readonly DataTableViewsMenuItem[]
}) {
  const active = views.find((view) => view.id === value)
  const sections = groupMenuViews(views)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        // Drawn as a pill (the toggle's outline look, not Button's), so it
        // is the pills' height and presses the same way in both themes.
        render={
          <button
            type="button"
            data-slot="data-table-more-views"
            aria-pressed={active !== undefined}
            className={cn(toggleVariants({ variant: 'outline', size: 'sm' }), PILL_CLASS, 'gap-1 pr-2')}
          />
        }
      >
        <span className="tabular-nums">{active ? viewText(active) : 'More Views'}</span>
        <ChevronDownIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-max min-w-44 max-w-(--available-width)">
        {sections.map((section, index) => (
          <MoreViewsSection
            key={section.heading ?? ''}
            heading={section.heading}
            views={section.views}
            value={value}
            onValueChange={onValueChange}
            separated={index > 0}
          />
        ))}
        {footer.length > 0 ? (
          <>
            {sections.length > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuGroup data-slot="more-views-footer">
              {footer.map((item) => (
                <DropdownMenuItem key={item.label} onClick={item.onSelect}>
                  {item.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// One section of More Views: a radio group, named by its heading when it
// has one, pressed only while the view on is one of its own.
function MoreViewsSection({
  heading,
  views,
  value,
  onValueChange,
  separated,
}: {
  heading: string | null
  views: readonly ViewPill[]
  value: string | null
  onValueChange: (id: string) => void
  separated: boolean
}) {
  const active = views.find((view) => view.id === value)
  return (
    <>
      {separated ? <DropdownMenuSeparator /> : null}
      <DropdownMenuRadioGroup
        data-slot="more-views-section"
        value={active?.id ?? ''}
        onValueChange={(id: string) => {
          if (id !== value) onValueChange(id)
        }}
      >
        {heading !== null ? <DropdownMenuLabel data-slot="more-views-heading">{heading}</DropdownMenuLabel> : null}
        {views.map((view) => {
          const count = navCountText(view.count ?? undefined)
          return (
            <DropdownMenuRadioItem
              key={view.id}
              value={view.id}
              // A pick is the menu's whole job, as a pill's press is: it
              // closes the menu (a radio item keeps it open by default,
              // and its overlay would take the page's next click).
              closeOnClick
              // Read as "Rate Played, 3", as its pill would be.
              aria-label={count !== undefined ? `${view.label}, ${count}` : undefined}
              className="gap-4"
            >
              <span>{view.label}</span>
              {count !== undefined ? (
                <span data-slot="more-views-count" className="ml-auto text-muted-foreground tabular-nums">
                  {count}
                </span>
              ) : null}
            </DropdownMenuRadioItem>
          )
        })}
      </DropdownMenuRadioGroup>
    </>
  )
}

// --- the Columns menu -----------------------------------------------------

export type DataTableColumnsMenu = {
  /**
   * Where the pick is remembered on this device, one key per list
   * (`"my-app:medications:columns"`).
   */
  storageKey: string
  /** The button's text: "Columns" unless set. */
  label?: string
}

type ColumnsMenuProps = {
  /** Every column the menu can tick, in order, with its name. */
  columns: readonly { id: string; label: string }[]
  /** Every column id showing now, ticked or not tickable. */
  visible: readonly string[]
  /** Columns always shown (the name, the actions): never in the menu. */
  fixed: readonly string[]
  pick: ColumnsPick | null
  onPickChange: (pick: ColumnsPick | null) => void
  /** A view on that sets its own columns: the ticks show them and can't change. */
  setByView: boolean
}

// The menu's items alone: the Columns menu's, and the framed look's
// settings menu's first group (data-table.tsx's TableSettingsMenu).
export function ColumnsMenuItems({ columns, visible, fixed, pick, onPickChange, setByView }: ColumnsMenuProps) {
  const ids = [...fixed, ...columns.map((column) => column.id)]
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel>{setByView ? 'Set by This View' : 'Show Columns'}</DropdownMenuLabel>
        {columns.map((column) => (
          <DropdownMenuCheckboxItem
            key={column.id}
            checked={visible.includes(column.id)}
            disabled={setByView}
            onCheckedChange={(checked) => onPickChange(togglePick(ids, visible, column.id, checked, pick))}
          >
            {column.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuGroup>
      {pick && !setByView ? (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => onPickChange(null)}>Reset to the List's Columns</DropdownMenuItem>
        </>
      ) : null}
    </>
  )
}

export function ColumnsMenu({ label = 'Columns', ...props }: ColumnsMenuProps & { label?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" data-slot="data-table-columns-menu" />}>
        <Columns3Icon aria-hidden="true" />
        {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <ColumnsMenuItems {...props} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// --- row actions ----------------------------------------------------------

/**
 * A row's Delete that confirms: DeleteAction's props, opened from the
 * row's ⋯ menu (or its icon, when it's the row's only action). `name` is
 * the row's (`rowName`) unless set.
 */
export type DataTableRowDelete = Omit<DeleteActionProps, 'name' | 'trigger' | 'open' | 'onOpenChange' | 'size'> & {
  name?: string
}

/** One of a row's actions (DataTable `rowActions`). */
export type DataTableRowAction = {
  /** What it does ("Delete"): the menu item's text, or the icon's tooltip and name when it's the only one. */
  label: string
  /** Drawn alone when it's the row's only action, beside the label in the ⋯ menu. */
  icon?: IconComponent
  /** `destructive` for Delete and the like. */
  tone?: 'default' | 'destructive'
  disabled?: boolean
} & (
  | { onSelect: () => void; delete?: never }
  /** Opens DeleteAction's confirm for the row: `{ label: 'Delete', icon: Trash2Icon, tone: 'destructive', delete: { kind, remove, restore, id } }`. */
  | { delete: DataTableRowDelete; onSelect?: never }
)

/**
 * A row's actions: one is its icon (or its words), two or more a ⋯ menu.
 * `rowLabel` (the row's name) goes in each one's accessible name, so a
 * screen reader's list of buttons tells the rows apart: "Actions for Fern"
 * (its tooltip still "Actions"), "Delete Fern" for a lone Delete (as
 * DeleteAction names it), unless the label already holds the name.
 */
export function RowActions({ actions, rowLabel }: { actions: readonly DataTableRowAction[]; rowLabel?: string }) {
  // The Delete whose confirm is open, by its label (a menu closes on a
  // pick, so the confirm is drawn beside the menu, not in it).
  const [confirming, setConfirming] = useState<string | null>(null)
  if (actions.length === 0) return null
  const only = actions.length === 1 ? actions[0] : undefined
  const confirmOf = (action: DataTableRowAction) => {
    const props = action.delete
    if (!props) return null
    return (
      <DeleteAction
        key={`confirm-${action.label}`}
        {...props}
        name={props.name ?? rowLabel ?? 'this record'}
        verb={props.verb ?? (action.label === 'Delete' ? undefined : action.label)}
        trigger={null}
        open={confirming === action.label}
        onOpenChange={(open) => setConfirming(open ? action.label : null)}
      />
    )
  }
  const select = (action: DataTableRowAction) => (action.delete ? setConfirming(action.label) : action.onSelect?.())
  const confirms = actions.map(confirmOf)
  if (only) {
    const named = rowLabel && !only.label.includes(rowLabel) ? `${only.label} ${rowLabel}` : undefined
    const button = only.icon ? (
      <IconAction
        icon={only.icon}
        label={only.label}
        accessibleName={named}
        tone={only.tone}
        size="sm"
        variant="ghost"
        disabled={only.disabled}
        onClick={() => select(only)}
        data-slot="data-table-row-action"
      />
    ) : (
      <Button
        variant="ghost"
        size="sm"
        disabled={only.disabled}
        onClick={() => select(only)}
        aria-label={named}
        data-slot="data-table-row-action"
        className={cn(only.tone === 'destructive' && 'text-destructive-text')}
      >
        {only.label}
      </Button>
    )
    return (
      <>
        {button}
        {confirms}
      </>
    )
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <IconAction
              icon={EllipsisIcon}
              label="Actions"
              accessibleName={rowLabel ? `Actions for ${rowLabel}` : undefined}
              size="sm"
              variant="ghost"
              data-slot="data-table-row-actions"
            />
          }
        />
        <DropdownMenuContent align="end" className="w-max min-w-44 max-w-(--available-width) whitespace-nowrap">
          {actions.map((action) => {
            const Icon = action.icon
            return (
              <DropdownMenuItem
                key={action.label}
                variant={action.tone === 'destructive' ? 'destructive' : 'default'}
                disabled={action.disabled}
                onClick={() => select(action)}
              >
                {Icon ? <Icon aria-hidden="true" /> : null}
                {action.label}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      {confirms}
    </>
  )
}

// --- the line under a row's title ----------------------------------------

/**
 * DataTable's `titleLine`: one muted line, cut at its end, under the title
 * in the table and in a phone's row alike. Nothing when the row has none.
 */
export function TitleLine({ maxWidth, children }: { maxWidth?: string; children: ReactNode }) {
  if (children === null || children === undefined || children === '' || typeof children === 'boolean') return null
  return (
    <span data-slot="data-table-title-line" className="block min-w-0 truncate type-caption text-muted-foreground" style={{ maxWidth }}>
      {children}
    </span>
  )
}

// --- a row list on a phone -----------------------------------------------

/** What a row shows in the row list a phone gets (DataTable `phoneRow`). */
export type DataTablePhoneRow<TData> = {
  /** The record's name: plain text, since the whole row is the link or button. */
  title: (row: TData) => ReactNode
  /** Beside the name, at the end of the line: the status badge. */
  status?: (row: TData) => ReactNode
  /** The facts that matter (two, usually) on one muted line under it, between dots; empty ones are left out. */
  facts?: (row: TData) => readonly ReactNode[]
  /**
   * A control at the row's start, outside the link: the tick that
   * completes a to-do from its row, say. Its clicks are its own, so it
   * never opens the record; it gets a 44px-wide column, centred, and its
   * own label (the row's title is in the link, not around it).
   */
  lead?: (row: TData) => ReactNode
}

// The whole row is the target, 44px at least, lit as a table row is on hover.
const PHONE_TARGET_CLASS =
  'flex min-h-11 min-w-0 flex-1 flex-col justify-center gap-0.5 px-2 py-2 text-left outline-none ' +
  'focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset'
const PHONE_OPENS_CLASS = 'cursor-pointer hover:bg-(--table-hover)'

export function PhoneRow<TData>({
  row,
  phoneRow,
  line,
  actions,
  highlighted,
  href,
  onOpen,
  onKeyDown,
}: {
  row: TData
  phoneRow: DataTablePhoneRow<TData>
  /** DataTable's `titleLine`, between the title and the facts. */
  line?: ReactNode
  actions?: ReactNode
  highlighted: boolean
  /** The record's address: the row is a link to it. */
  href?: string
  /** What a plain click (or Enter) on the row does; with no `href`, the row is a button. */
  onOpen?: () => void
  /** The row's link or button's keys, before its own click (DataTable's `onKeyOpen`). */
  onKeyDown?: (event: React.KeyboardEvent) => void
}) {
  const facts = (phoneRow.facts?.(row) ?? []).filter((fact) => fact !== null && fact !== undefined && fact !== '' && fact !== false)
  const content = (
    <>
      <span className="flex min-w-0 items-baseline justify-between gap-3">
        <span className="min-w-0 type-body font-medium break-words text-foreground">{phoneRow.title(row)}</span>
        {phoneRow.status ? <span className="shrink-0">{phoneRow.status(row)}</span> : null}
      </span>
      <TitleLine>{line}</TitleLine>
      {facts.length > 0 ? (
        <span className="flex flex-wrap gap-x-1.5 type-caption text-muted-foreground">
          {facts.map((fact, index) => (
            <span key={index} className="inline-flex gap-x-1.5">
              {index > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="sr-only">, </span>
                </>
              ) : null}
              {fact}
            </span>
          ))}
        </span>
      ) : null}
    </>
  )
  return (
    <li
      data-slot="data-table-phone-row"
      data-highlighted={highlighted || undefined}
      className={cn(
        'flex items-center gap-1 border-b border-border last:border-b-0',
        highlighted &&
          '[--muted-foreground:var(--table-highlight-muted-foreground)] bg-(--table-highlight) shadow-[inset_3px_0_0_0_var(--info-text)]',
      )}
    >
      {phoneRow.lead ? (
        <span data-slot="data-table-phone-row-lead" className="flex w-11 shrink-0 items-center justify-center self-stretch">
          {phoneRow.lead(row)}
        </span>
      ) : null}
      {href !== undefined ? (
        <a
          href={href}
          className={cn(PHONE_TARGET_CLASS, PHONE_OPENS_CLASS)}
          onKeyDown={onKeyDown}
          onClick={(event) => {
            if (!onOpen || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onOpen()
          }}
        >
          {content}
        </a>
      ) : onOpen ? (
        <button type="button" className={cn(PHONE_TARGET_CLASS, PHONE_OPENS_CLASS)} onKeyDown={onKeyDown} onClick={onOpen}>
          {content}
        </button>
      ) : (
        <div className={PHONE_TARGET_CLASS}>{content}</div>
      )}
      {actions ? <div className="shrink-0 pr-1">{actions}</div> : null}
    </li>
  )
}

export const PHONE_LIST_CLASS = 'flex flex-col overflow-hidden rounded-lg border border-border'

export function PhoneRowsSkeleton() {
  return (
    <ul className={PHONE_LIST_CLASS} data-state="loading" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <li key={index} className="flex flex-col gap-1.5 border-b border-border px-2 py-2.5 last:border-b-0">
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-3 w-2/5" />
        </li>
      ))}
    </ul>
  )
}

// --- a capped list's View all ---------------------------------------------

/** Where a capped list's whole list is (DataTable `viewAll`). */
export type DataTableViewAll = {
  /** The list, filtered to this record (`/health/visits?provider=12`). */
  to: string
  /** How many there are: the table's `total` unless set. */
  total?: number
  /** The link's text: "View all <total>" unless set. */
  label?: string
}

export function ViewAllLink({ viewAll, total, navigator }: { viewAll: DataTableViewAll; total: number; navigator?: Navigator }) {
  return (
    <a
      data-slot="data-table-view-all"
      href={navigator ? navigator.createHref(viewAll.to) : viewAll.to}
      className="self-start rounded-sm type-body font-medium text-link underline decoration-link/40 hover:decoration-link underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      onClick={(event) => {
        if (!navigator || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        void navigator.push(viewAll.to)
      }}
    >
      {viewAll.label ?? `View All ${total}`}
    </a>
  )
}
