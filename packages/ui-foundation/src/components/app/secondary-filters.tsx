// A table toolbar's less-used filters behind one "Filters" button, so a
// table with many filters still starts near the top of the page. The primary filters (search, status, whatever most
// visits use) stay in the toolbar; this goes beside them, holding the rest:
//
// - The button says how many of its filters are on ("Filters 2", named
//   "Filters, 2 active"), and opens them in a popover, or a sheet from the
//   bottom on a phone. Base UI gives focus back to the button on close.
// - Each filter that's on shows beside the button as a chip with a remove
//   button, so a filtered list never looks unfiltered while they're
//   hidden; "Clear filters" takes them all off. Both are here too, in the
//   panel's footer.
// - It holds no filter state of its own. Its filters report themselves
//   (filter-chips.ts): each FilterSelect, FilterDate or FilterMultiChoice
//   inside it gives its chip's words and its clear, so the count, the chips
//   and Clear Filters follow its controls, and with them the URL. They stay
//   mounted while the panel is closed, hidden, so they can. An app that
//   passes `active` (and `onClear`) draws exactly those instead.
// - Esc in a filter's open list closes the list only (Base UI's lists keep
//   their Esc); the next one closes the panel.
import { useState, type ReactNode } from 'react'
import { SlidersHorizontalIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useIsPhone } from '@/hooks/use-is-phone'
import { useFilterChipList } from './filter-chips'

/** A filter that's on: its chip's text ("In stock: No") and how to take it off. */
export type ActiveFilter = {
  id: string
  label: string
  onRemove: () => void
}

export type SecondaryFiltersProps = {
  /** The filter controls the button opens, each with its own label. */
  children: ReactNode
  /**
   * The filters among them that are on now, in the order their chips show.
   * Unless set, the chips its filters report (FilterSelect, FilterDate,
   * FilterMultiChoice, `useFilterChip`); set, it wins.
   */
  active?: readonly ActiveFilter[]
  /** Takes every one of them off at once. Unless set, each reported filter's own clear, in one update. */
  onClear?: () => void
  /** The button's text. */
  label?: string
  /** On the wrapper of the button and the chips (`contents`, to put them in a row of the parent's). */
  className?: string
  /**
   * The chips and Clear Filters beside the button. FilterBar turns them
   * off at the page's width, where it shows every filter's chip on a line
   * of its own.
   */
  chips?: boolean
  /**
   * Keeps the filters mounted, hidden, while the panel is closed, so they
   * can report their chips. On unless `active` is set.
   */
  keepMounted?: boolean
}

/** A filter that's on, as a chip: its text and a button that takes it off. */
export function FilterChip({ filter }: { filter: ActiveFilter }) {
  return (
    <span
      data-slot="secondary-filter-chip"
      className="inline-flex h-7 items-center gap-0.5 rounded-md bg-muted pr-0.5 pl-2 type-caption text-foreground"
    >
      {filter.label}
      <Button variant="ghost" size="icon-xs" aria-label={`Remove filter: ${filter.label}`} onClick={filter.onRemove}>
        <XIcon aria-hidden="true" />
      </Button>
    </span>
  )
}

export function SecondaryFilters({
  children,
  active: activeGiven,
  onClear: onClearGiven,
  label = 'Filters',
  className,
  chips = true,
  keepMounted,
}: SecondaryFiltersProps) {
  const isMobile = useIsPhone()
  const [open, setOpen] = useState(false)
  // Its own list of what its filters report, unless the app says what's on.
  const reports = useFilterChipList()
  const reporting = activeGiven === undefined
  const active = activeGiven ?? reports.chipsOf()
  const onClear = onClearGiven ?? reports.clearOf()
  const mounted = keepMounted ?? reporting
  const filters = reporting ? reports.provide('secondary', children) : children
  const count = active.length

  const trigger = (
    // Named by its content, not an aria-label, so the name holds the visible
    // text ("Filters 1") the way voice control reads it (WCAG 2.5.3, axe's
    // label-content-name-mismatch): "Filters, 1 active". The comma
    // sits inside the label's span at font size 0: every child of the flex
    // button, and any sr-only or inline-block span, counts as a block and
    // gets a space before it in the name ("Filters , 1 active").
    <Button variant="outline">
      <SlidersHorizontalIcon aria-hidden="true" />
      <span>
        {label}
        {count > 0 && <span className="text-[0px]">,</span>}
      </span>
      {count > 0 && (
        <>
          <span className="rounded-full bg-primary px-1.5 type-caption text-primary-foreground tabular-nums">
            {count}
          </span>
          <span className="sr-only"> active</span>
        </>
      )}
    </Button>
  )

  const footer = (
    <div className="flex justify-end gap-2">
      <Button variant="ghost" size="sm" disabled={count === 0} onClick={onClear}>
        Clear Filters
      </Button>
      <Button size="sm" onClick={() => setOpen(false)}>
        Done
      </Button>
    </div>
  )

  return (
    <div data-slot="secondary-filters" className={cn('flex flex-wrap items-center gap-2', className)}>
      {isMobile ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={trigger} />
          <SheetContent side="bottom" keepMounted={mounted} className="max-h-[85svh] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>{label}</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col gap-3 px-4 [&>*]:w-full">{filters}</div>
            <SheetFooter>{footer}</SheetFooter>
          </SheetContent>
        </Sheet>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger render={trigger} />
          <PopoverContent align="start" keepMounted={mounted} className="w-auto min-w-64 gap-3 p-3">
            <PopoverTitle>{label}</PopoverTitle>
            <div className="flex flex-col gap-3">{filters}</div>
            {footer}
          </PopoverContent>
        </Popover>
      )}
      {chips && active.map((filter) => <FilterChip key={filter.id} filter={filter} />)}
      {chips && count > 1 && (
        <Button variant="ghost" size="sm" onClick={onClear}>
          Clear Filters
        </Button>
      )}
    </div>
  )
}
