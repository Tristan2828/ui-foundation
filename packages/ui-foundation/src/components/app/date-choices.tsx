// A few choices, then the month calendar, opened from any trigger: a
// "move to" picker in DateField's look. The app gives its rows (a label,
// its value muted on the right, disabled or not) and the day the thing
// sits on; a row runs its own `onSelect` and a day picked in the calendar
// runs `onPick`, and either closes the popup.
//
// It is a dialog, never a menu: a calendar's grid can't sit inside a
// `role="menu"`, whose children are menu items. So the rows are buttons
// in a named group and the keyboard is DateField's: Tab goes through the
// rows, then the calendar (its month buttons, then its day, where the
// arrows move), Escape closes and focus goes back to the trigger. It
// opens on the first row that can be pressed, or on the calendar's day
// when there is none.
//
// DateField's own popup is built from the same parts: its quick picks are
// `DateChoiceRows`, and its calendar is `DateChoiceCalendar`.
//
// Several kinds of choice can sit in one popup: `groups` of them, each a
// line apiece or one row of icon-only buttons (`look: 'icons'`); the month
// shown, folded behind a button at the end of the first icons group, or
// left out; and `actions`, commands that aren't a place to move to (Skip),
// as lines at the popup's foot.
import { Fragment, useId, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { CalendarIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { IconComponent } from '@/components/app/icon-component'
import type { CategorySlot } from '@/components/app/module-card'
import { localToPlainDate, plainDateToLocal, type PlainDate } from '@/lib/plain-date'
import type { WeekdayCode } from '@/lib/recurrence'

export type DateChoice = {
  /** Its words, on the left: "Morning", "Tomorrow". Title Case. */
  label: string
  /** What it means, muted on the right: a start time, a day ("Thu, Nov 26"). */
  value?: string
  /** Shown, greyed and not pressable: a block that has ended. */
  disabled?: boolean
  /** Pressed: the popup closes, then this runs. */
  onSelect: () => void
  /** Its icon: before its words in a line, the whole button in an icons group. */
  icon?: IconComponent
  /**
   * A category slot, 1 to 12, tinting its icon (`text-category-N`), so an
   * app keeps to the twelve the design language checks in both themes.
   * None: the line's or button's own tone. Never drawn on a disabled choice.
   */
  tint?: CategorySlot
}

// Written out whole, so Tailwind finds every class.
const TINT: Record<CategorySlot, string> = {
  1: 'text-category-1',
  2: 'text-category-2',
  3: 'text-category-3',
  4: 'text-category-4',
  5: 'text-category-5',
  6: 'text-category-6',
  7: 'text-category-7',
  8: 'text-category-8',
  9: 'text-category-9',
  10: 'text-category-10',
  11: 'text-category-11',
  12: 'text-category-12',
}

/** A choice's icon, tinted by its slot unless it's disabled. */
function ChoiceIcon({ choice, className }: { choice: DateChoice; className?: string }) {
  const Icon = choice.icon
  if (!Icon) return null
  return <Icon aria-hidden="true" className={cn(className, choice.tint && !choice.disabled && TINT[choice.tint])} />
}

/** A choice's name, for a screen reader and its tooltip's words: "Tomorrow, Sun, Dec 13". */
function choiceName(choice: DateChoice): string {
  return choice.value ? `${choice.label}, ${choice.value}` : choice.label
}

/** A heading over some of a popup's choices, naming their group. */
export type DateChoiceGroup = {
  /** The heading over it, which names its group: "Day", "Block". */
  label: string
  /** `'rows'` (the default): a line each. `'icons'`: one row of icon-only buttons; every choice then needs an `icon`. */
  look?: 'rows' | 'icons'
  choices: readonly DateChoice[]
}

export type DateChoicesProps = {
  /**
   * The button that opens it, as a Base UI `render` element (`<Button
   * size="icon-sm" variant="ghost" aria-label="Move Water the plants" />`),
   * with `children` inside it.
   */
  trigger: ReactElement
  children?: ReactNode
  /** The popup's name, read when it opens: "Move Water the plants". */
  label: string
  /** The rows' heading, shown over them and naming their group: "Move to". */
  choicesLabel?: string
  choices?: readonly DateChoice[]
  /** The day it's on now, `'YYYY-MM-DD'`: marked in the calendar, whose month opens on it. */
  value?: PlainDate
  /**
   * Today as the app counts it (a day that rolls over at 4 AM, say), ringed
   * in the calendar. Defaults to the browser's today.
   */
  today?: PlainDate
  /**
   * More choices, after `choices`, each group under its own heading: a line
   * apiece, or one row of icon-only buttons (`look: 'icons'`). An app uses
   * `choices` or `groups`.
   */
  groups?: readonly DateChoiceGroup[]
  /**
   * The month: under the choices (`'shown'`, the default); folded behind a
   * calendar button at the end of the first icons group, opening under that
   * group (`'folded'`; with no icons group the button is a line under the
   * groups); or left out (`'none'`).
   */
  calendar?: 'shown' | 'folded' | 'none'
  /** The folded calendar's button. Defaults to "Pick a Day". */
  calendarLabel?: string
  /**
   * Commands that aren't a place to move to (Skip), as lines at the
   * popup's foot under a rule, each its icon, label and value.
   */
  actions?: readonly DateChoice[]
  /** A day picked in the calendar, `'YYYY-MM-DD'`. The popup closes first. Unused with `calendar: 'none'`. */
  onPick?: (day: PlainDate) => void
  /** The day the calendar's weeks start on (`'MO'` to `'SU'`; Monday when left out). */
  weekStart?: WeekdayCode
  /** Where it lines up with the trigger. Defaults to `'end'`, as a row's ⋯ menu does. */
  align?: 'start' | 'center' | 'end'
  open?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
}

export function DateChoices({
  trigger,
  children,
  label,
  choicesLabel,
  choices = [],
  groups = [],
  calendar = 'shown',
  calendarLabel = 'Pick a Day',
  actions = [],
  value,
  today,
  onPick,
  weekStart,
  align = 'end',
  open: givenOpen,
  onOpenChange,
  className,
}: DateChoicesProps) {
  const [ownOpen, setOwnOpen] = useState(false)
  const [monthOpen, setMonthOpen] = useState(false)
  const open = givenOpen ?? ownOpen
  const popup = useRef<HTMLDivElement>(null)
  const changeOpen = (next: boolean) => {
    setOwnOpen(next)
    // A folded month starts folded again each time it opens.
    if (!next) setMonthOpen(false)
    onOpenChange?.(next)
  }
  // Closed first, then the app's own work: a row that moves the thing away
  // (and unmounts the trigger) leaves nothing open behind it.
  const close = (then: () => void) => {
    changeOpen(false)
    then()
  }
  const closing = (choice: DateChoice): DateChoice => ({ ...choice, onSelect: () => close(choice.onSelect) })
  const month = (rule: boolean) => {
    const drawn = (
      <DateChoiceCalendar value={value} today={today} weekStart={weekStart} onPick={(day) => close(() => onPick?.(day))} />
    )
    // A rule under it only when something follows it; centred under
    // groups, whose rows may be wider than the month. Alone under
    // `choices`, it is drawn as it always was.
    return rule || groups.length > 0 ? (
      <div data-slot="date-choices-month" className={cn('flex justify-center', rule && 'border-b border-border')}>
        {drawn}
      </div>
    ) : (
      drawn
    )
  }
  const folded = calendar === 'folded'
  const firstIcons = groups.findIndex((group) => group.look === 'icons' && group.choices.length > 0)
  const toggle = {
    label: calendarLabel,
    expanded: monthOpen,
    onToggle: () => setMonthOpen((was) => !was),
  }
  // The popup's parts in order, each with a rule under it but the last:
  // the choices, each group (the folded month opening under the first
  // icons group), the month, then the actions.
  // Drawn by calling, never as components made here, so a part keeps its
  // focus (the month's button) when the popup draws again.
  type Section = { key: string; draw: (rule: boolean) => ReactNode }
  const sections: Section[] = []
  if (choices.length > 0) {
    sections.push({
      key: 'choices',
      draw: (rule) => <DateChoiceRows label={choicesLabel} choices={choices.map(closing)} rule={rule} />,
    })
  }
  groups.forEach((group, index) => {
    if (group.choices.length === 0) return
    const withToggle = folded && index === firstIcons
    sections.push({
      key: `group-${index}`,
      draw: (rule) =>
        group.look === 'icons' ? (
          <DateChoiceIcons label={group.label} choices={group.choices.map(closing)} toggle={withToggle ? toggle : undefined} rule={rule} />
        ) : (
          <DateChoiceRows label={group.label} choices={group.choices.map(closing)} rule={rule} />
        ),
    })
    if (withToggle && monthOpen) sections.push({ key: 'month', draw: month })
  })
  if (folded && firstIcons === -1) {
    sections.push({
      key: 'calendar-toggle',
      draw: (rule) => (
        <div data-slot="date-choices-calendar-toggle" className={cn('flex flex-col p-2', rule && 'border-b border-border')}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={monthOpen}
            className="w-full justify-start gap-2 font-normal"
            onClick={toggle.onToggle}
          >
            <CalendarIcon aria-hidden="true" />
            {calendarLabel}
          </Button>
        </div>
      ),
    })
    if (monthOpen) sections.push({ key: 'month', draw: month })
  }
  if (calendar === 'shown') sections.push({ key: 'month', draw: month })
  if (actions.length > 0) {
    sections.push({
      key: 'actions',
      draw: (rule) => (
        <DateChoiceRows label="Actions" showLabel={false} choices={actions.map(closing)} slot="date-choices-actions" itemSlot="date-choice-action" rule={rule} />
      ),
    })
  }
  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger render={trigger}>{children}</PopoverTrigger>
      <PopoverContent
        ref={popup}
        align={align}
        className={cn('w-auto p-0', className)}
        data-slot="date-choices"
        aria-label={label}
        initialFocus={() =>
          popup.current?.querySelector<HTMLElement>('[data-slot="date-choice"]:not(:disabled)') ??
          popup.current?.querySelector<HTMLElement>('button[data-day][tabindex="0"]') ??
          true
        }
      >
        {sections.map((section, index) => (
          <Fragment key={section.key}>{section.draw(index < sections.length - 1)}</Fragment>
        ))}
      </PopoverContent>
    </Popover>
  )
}

/**
 * The rows over a date popup's calendar, DateField's quick picks among
 * them: ghost buttons in a named group, each its label on the left and its
 * value muted on the right, named for both ("Tomorrow, Thu, Nov 26").
 */
export function DateChoiceRows({
  label,
  showLabel = true,
  choices,
  slot = 'date-choices-rows',
  itemSlot = 'date-choice',
  rule = true,
}: {
  label?: string
  /** The heading over the rows; `false` names the group without showing it (Quick Picks). */
  showLabel?: boolean
  choices: readonly DateChoice[]
  slot?: string
  /** Each row's `data-slot`. */
  itemSlot?: string
  /** A rule under the rows, over what follows them. */
  rule?: boolean
}) {
  const headingId = useId()
  if (choices.length === 0) return null
  const shown = label && showLabel
  return (
    <div
      role="group"
      aria-label={shown ? undefined : label}
      aria-labelledby={shown ? headingId : undefined}
      data-slot={slot}
      className={cn('flex flex-col gap-0.5 p-2', rule && 'border-b border-border')}
    >
      {shown && (
        <div id={headingId} className="px-3 py-1 text-xs font-medium text-muted-foreground">
          {label}
        </div>
      )}
      {choices.map((choice) => (
        <Button
          key={choice.label}
          type="button"
          variant="ghost"
          size="sm"
          data-slot={itemSlot}
          disabled={choice.disabled}
          className="w-full justify-between gap-4 font-normal"
          // Its words first, so speech input finds it by what it shows.
          aria-label={choiceName(choice)}
          onClick={choice.onSelect}
        >
          {choice.icon ? (
            <span className="flex items-center gap-2">
              <ChoiceIcon choice={choice} />
              <span>{choice.label}</span>
            </span>
          ) : (
            <span>{choice.label}</span>
          )}
          {/* A space between the two in its text (a flex row lays it out as
              nothing), so axe finds the words shown in its name. */}
          {choice.value && ' '}
          {choice.value && <span className="text-muted-foreground tabular-nums">{choice.value}</span>}
        </Button>
      ))}
    </div>
  )
}

/**
 * A group of choices as one row of icon-only buttons under its heading:
 * each named for its label and value ("Tomorrow, Sun, Dec 13") and showing
 * "Tomorrow · Sun, Dec 13" in its tooltip. A folded month's button, when
 * given, ends the row.
 */
function DateChoiceIcons({
  label,
  choices,
  toggle,
  rule,
}: {
  label: string
  choices: readonly DateChoice[]
  toggle?: { label: string; expanded: boolean; onToggle: () => void }
  rule: boolean
}) {
  const headingId = useId()
  return (
    <div
      role="group"
      aria-labelledby={headingId}
      data-slot="date-choices-icons"
      className={cn('flex flex-col gap-0.5 p-2', rule && 'border-b border-border')}
    >
      <div id={headingId} className="px-3 py-1 text-xs font-medium text-muted-foreground">
        {label}
      </div>
      <div className="flex flex-wrap gap-1 px-1">
        {choices.map((choice) => (
          <Tooltip key={choice.label}>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  data-slot="date-choice"
                  disabled={choice.disabled}
                  aria-label={choiceName(choice)}
                  onClick={choice.onSelect}
                />
              }
            >
              <ChoiceIcon choice={choice} className="size-5" />
            </TooltipTrigger>
            <TooltipContent>{choice.value ? `${choice.label} · ${choice.value}` : choice.label}</TooltipContent>
          </Tooltip>
        ))}
        {toggle && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  data-slot="date-choices-calendar-toggle"
                  aria-label={toggle.label}
                  aria-expanded={toggle.expanded}
                  onClick={toggle.onToggle}
                />
              }
            >
              <CalendarIcon aria-hidden="true" className="size-5" />
            </TooltipTrigger>
            <TooltipContent>{toggle.label}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  )
}

// Calendar's `weekStartsOn` by code. Left out, it's Calendar's own default (Monday).
const WEEK_STARTS_ON = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 } as const satisfies Record<WeekdayCode, number>

/** A date popup's month: the day it's on marked, today ringed, a pick given as `'YYYY-MM-DD'`. */
export function DateChoiceCalendar({
  value,
  today,
  weekStart,
  onPick,
}: {
  value?: PlainDate
  today?: PlainDate
  weekStart?: WeekdayCode
  onPick: (day: PlainDate) => void
}) {
  const selected = value ? plainDateToLocal(value) : undefined
  return (
    <Calendar
      mode="single"
      // Picking the chosen day again keeps it (and closes), never unsets it: Clear does that.
      required
      selected={selected}
      defaultMonth={selected}
      today={today ? plainDateToLocal(today) : undefined}
      weekStartsOn={weekStart && WEEK_STARTS_ON[weekStart]}
      onSelect={(date: Date) => onPick(localToPlainDate(date))}
    />
  )
}
