// A list's filter toolbar, for DataTable's
// `toolbar`: search, the list's most-used filters out ("primary", usually
// two), and the rest behind a Filters button (SecondaryFilters, its chips
// beside it). No captions over the controls: each names itself, "Any
// status" while it's off and "Status: Active" once it holds a value
// (FilterSelect, FilterDate, FilterMultiChoice).
//
// At the page's width the controls are one line, and under it a line
// holds a chip for every filter that's on, primary ones too, then Clear
// All when two or more are. Each control still shows its own value.
//
// Below 48rem the search and Filters share one line and every filter,
// primary ones included, is in Filters' bottom sheet; the chips of the ones
// that are on follow on the next line. So a phone gets two lines of
// controls, then the rows.
//
// It holds no filter state: values come from the URL like every filter
// (useTableUrlState). The chips, Clear and Clear All come from the filters
// themselves: each control inside the bar reports its chip's words and its
// clear (filter-chips.ts), so the app passes none of them. An app that
// passes `primaryActive` or `active` draws exactly those instead, and an
// `onClear` or `onClearAll` it passes wins over the filters' own.
import type { KeyboardEvent, ReactNode } from 'react'
import { cn } from 'cn'
import { SearchIcon } from 'lucide-react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useFocusOnArrival } from '@/hooks/use-focus-on-arrival'
import { useIsPhone } from '@/hooks/use-is-phone'
import { useDataTableRows } from './data-table-rows'
import { useFilterChip, useFilterChipList } from './filter-chips'
import { filterName } from './filter-name'
import { MultiChoice, type MultiChoiceOption } from './multi-choice'
import { FilterChip, SecondaryFilters, type ActiveFilter } from './secondary-filters'

export type FilterBarSearch = {
  value: string
  onChange: (value: string) => void
  /** What can be searched ("Search names and notes"). */
  placeholder?: string
  /** The box's accessible name: "Search" unless set. */
  label?: string
  /**
   * A key pressed in the box: Enter opening the one match, or
   * "#12" going straight to record 12. Called before the box's own
   * handling; `event.preventDefault()` keeps the key from it. In a
   * DataTable's `toolbar`, the box's own handling of ↓ moves focus to the
   * rows, where the list's ↑ and ↓ take over.
   */
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void
  /**
   * The caret in the box when the list first shows (the page arrived at),
   * so it can be searched by typing straight away. Never on a touch screen,
   * where it would raise the keyboard over the list.
   */
  autoFocus?: boolean
}

export type FilterBarProps = {
  search?: FilterBarSearch
  /**
   * The filters shown in the toolbar (two, usually): FilterSelect,
   * FilterDate, FilterMultiChoice. Each reports its own chip.
   */
  primary?: ReactNode
  /**
   * The primary filters that are on, as chips: on the chip line under the
   * bar, before the secondary ones', and below 48rem with the rest under
   * the search. Leave it out: the filters report their own. Given (or
   * `active` given), the bar draws exactly the chips passed.
   */
  primaryActive?: readonly ActiveFilter[]
  /** The rest, behind the Filters button: SecondaryFilters' children. */
  secondary?: ReactNode
  /** The secondary filters that are on: SecondaryFilters' `active`. Leave it out, as `primaryActive`. */
  active?: readonly ActiveFilter[]
  /**
   * Takes every secondary filter off, in one update. Unless set, each
   * secondary filter's own clear, in one update.
   */
  onClear?: () => void
  /**
   * Takes every filter off, primary ones too, in one update: Clear All on
   * the chip line. Unless set, each filter's own clear, in one update; with
   * `primaryActive` or `active` given, `onClear` while no primary filter is
   * on.
   */
  onClearAll?: () => void
  /** The Filters button's text. */
  filtersLabel?: string
}

const SEARCH_CLASS = 'w-56 max-w-full'

export function FilterBar({
  search,
  primary,
  primaryActive,
  secondary,
  active,
  onClear,
  onClearAll,
  filtersLabel = 'Filters',
}: FilterBarProps) {
  const isMobile = useIsPhone()
  const reports = useFilterChipList()
  // The app's chips win when it passes any; otherwise the filters' own.
  const given = primaryActive !== undefined || active !== undefined
  const primaryChips = given ? (primaryActive ?? []) : reports.chipsOf('primary')
  const secondaryChips = given ? (active ?? []) : reports.chipsOf('secondary')
  const clearSecondary = onClear ?? (given ? undefined : reports.clearOf('secondary'))
  const clearEvery = onClearAll ?? (given ? undefined : reports.clearOf())
  const primaryFilters = primary ? reports.provide('primary', primary) : null
  const secondaryFilters = secondary ? reports.provide('secondary', secondary) : null
  const rows = useDataTableRows()
  const focusOnArrival = useFocusOnArrival<HTMLInputElement>()
  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    search?.onKeyDown?.(event)
    if (event.defaultPrevented || event.nativeEvent.isComposing) return
    // ↓ to the table's rows, when it has some to go to.
    if (event.key === 'ArrowDown' && !event.altKey && rows?.focusRows()) event.preventDefault()
  }
  const searchBox = search ? (
    <InputGroup className={isMobile ? 'min-w-0 flex-1 basis-40' : SEARCH_CLASS} data-slot="filter-bar-search">
      <InputGroupAddon>
        <SearchIcon aria-hidden="true" />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={search.value}
        onChange={(event) => search.onChange(event.target.value)}
        placeholder={search.placeholder}
        aria-label={search.label ?? 'Search'}
        onKeyDown={onSearchKeyDown}
        ref={search.autoFocus ? focusOnArrival : undefined}
      />
    </InputGroup>
  ) : null

  if (isMobile) {
    const hasSheet = Boolean(primary || secondary)
    return (
      <div data-slot="filter-bar" data-layout="phone" className="flex flex-wrap items-center gap-2">
        {searchBox}
        {hasSheet && (
          // `contents`, so the button sits beside the search and its chips
          // wrap onto the line under them. The filters stay mounted in the
          // closed sheet, so they can report their chips.
          <SecondaryFilters
            className="contents"
            label={filtersLabel}
            active={[...primaryChips, ...secondaryChips]}
            onClear={clearEvery ?? clearSecondary ?? (() => {})}
            keepMounted={!given}
          >
            {primaryFilters}
            {secondaryFilters}
          </SecondaryFilters>
        )}
      </div>
    )
  }

  const chips = [...primaryChips, ...secondaryChips]
  const clearAll = clearEvery ?? (primaryChips.length === 0 ? clearSecondary : undefined)
  return (
    <div data-slot="filter-bar" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {searchBox}
        {primaryFilters}
        {secondary && (
          <SecondaryFilters
            label={filtersLabel}
            active={secondaryChips}
            onClear={clearSecondary ?? (() => {})}
            chips={false}
            keepMounted={!given}
          >
            {secondaryFilters}
          </SecondaryFilters>
        )}
      </div>
      {chips.length > 0 && (
        <div data-slot="filter-bar-chips" className="flex flex-wrap items-center gap-2">
          {chips.map((filter) => (
            <FilterChip key={filter.id} filter={filter} />
          ))}
          {chips.length > 1 && clearAll && (
            <Button variant="ghost" size="sm" onClick={clearAll}>
              Clear All
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

export type FilterSelectOption = { value: string; label: string }

export type FilterSelectProps = {
  /** What it filters ("Status"): the prefix of the value it shows ("Status: Active"). */
  label: string
  options: readonly FilterSelectOption[]
  /** The picked option's value; '' is any. */
  value: string
  onValueChange: (value: string) => void
  /** What it says while off: "Any <label in lower case>" unless set ("Any status"). */
  anyLabel?: string
  className?: string
}

// Base UI's Select needs a value for "any" that isn't empty.
const ANY = '__any__'

/**
 * A single-choice filter that names itself: "Any status" while off,
 * "Status: Active" with a value, so the toolbar needs no captions.
 */
export function FilterSelect({ label, options, value, onValueChange, anyLabel, className }: FilterSelectProps) {
  const any = anyLabel ?? `Any ${label}`
  const picked = options.find((option) => option.value === value)
  const shown = picked ? `${label}: ${picked.label}` : any
  // Inside a FilterBar, its chip says what it shows.
  useFilterChip(picked ? shown : null, () => onValueChange(''))
  return (
    <Select
      value={picked ? picked.value : ANY}
      onValueChange={(next) => onValueChange(next === ANY || next === null ? '' : String(next))}
    >
      {/* A combobox takes its name from a label, not its text: its label
          first, then the words shown unless they say it (filter-name.ts). */}
      <SelectTrigger aria-label={filterName(label, shown)} data-slot="filter-select" data-active={picked ? true : undefined} className={className}>
        <SelectValue>{() => shown}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{any}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export type FilterMultiChoiceProps<T extends string> = {
  /** What it filters ("Rooms"): the prefix of what it shows ("Rooms: Hall +1") and its name. */
  label: string
  /** Every allowed option, in order: bare values or `{ value, label, kind?, icon? }`, as MultiChoice's. */
  options: readonly T[] | readonly MultiChoiceOption<T>[]
  /** The picked values; [] is any. */
  value: T[]
  onValueChange: (value: T[]) => void
  /** The words for a value, as MultiChoice's `getLabel`. */
  getLabel?: (value: T) => string
  /** What it says while off: "Any <label>" unless set ("Any Rooms"). */
  anyLabel?: string
  className?: string
}

/**
 * A multi-choice filter that names itself, FilterSelect's sibling:
 * "Any Rooms" while off, "Rooms: Hall +1" with picks, named by its label.
 * Inside a FilterBar its chip lists every pick ("Rooms: Hall, Office").
 */
export function FilterMultiChoice<T extends string>({
  label,
  options,
  value,
  onValueChange,
  getLabel,
  anyLabel,
  className,
}: FilterMultiChoiceProps<T>) {
  return (
    <MultiChoice
      label={label}
      options={options}
      value={value}
      onValueChange={onValueChange}
      getLabel={getLabel}
      placeholder={anyLabel ?? `Any ${label}`}
      aria-label={label}
      className={cn('w-56', className)}
    />
  )
}
