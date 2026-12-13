import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import {
  ArmchairIcon,
  ArrowRightIcon,
  CalendarCheckIcon,
  ChevronsRightIcon,
  MoonIcon,
  MoreHorizontalIcon,
  SkipForwardIcon,
  SunIcon,
  SunriseIcon,
  SunsetIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatPlainDate, type PlainDate } from '@/lib/plain-date'
import type { WeekdayCode } from '@/lib/recurrence'
import { DateChoices, type DateChoiceGroup, type DateChoicesProps } from './date-choices'

// A list row's ⋯ "move to" picker (e2e/date-choices.spec.ts): the parts of
// the day with their start times, the first one over, then Tomorrow with
// its day, then the month. Each choice and each day says what it did in
// the output below, and the day the row is on moves with a picked day.
function MoveRow({ weekStart, noChoices = false }: { weekStart?: WeekdayCode; noChoices?: boolean }) {
  const [day, setDay] = useState<PlainDate>('2026-11-25')
  const [did, setDid] = useState('nothing yet')
  const choices = noChoices
    ? []
    : [
        { label: 'Morning', value: '7:00 AM', disabled: true, onSelect: () => setDid('Morning') },
        { label: 'Work', value: '1:00 PM', onSelect: () => setDid('Work') },
        { label: 'Evening', value: '5:00 PM', onSelect: () => setDid('Evening') },
        { label: 'Night', value: '8:00 PM', onSelect: () => setDid('Night') },
        { label: 'Tomorrow', value: 'Thu, Nov 26', onSelect: () => (setDay('2026-11-26'), setDid('Tomorrow')) },
      ]
  return (
    <div className="flex max-w-md flex-col gap-4 p-6">
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2">
        <span className="font-medium text-card-foreground">Water the plants</span>
        <span className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground" data-testid="row-day">
            {formatPlainDate(day, { weekday: 'short', month: 'short', day: 'numeric' }, 'en-US')}
          </span>
          <DateChoices
            trigger={<Button size="icon-sm" variant="ghost" aria-label="Move Water the plants" />}
            label="Move Water the plants"
            choicesLabel="Move to"
            choices={choices}
            value={day}
            today="2026-11-25"
            weekStart={weekStart}
            onPick={(next) => (setDay(next), setDid(`picked ${next}`))}
          >
            <MoreHorizontalIcon />
          </DateChoices>
        </span>
      </div>
      <output data-testid="did">{did}</output>
    </div>
  )
}

// The same row's picker as icons (e2e/date-choices.spec.ts): a Day group
// (Today greyed, since the row is on it) and a Block group of icon-only
// buttons, each tinted by a category slot, the month folded behind a
// button at the end of the Day group, and Skip at the foot. With
// `calendar: 'none'` it is the Block group and Skip Today alone; with
// groups of lines, the folded month's button is a line under them.
function MoveRowIcons({ calendar, rows = false }: { calendar: NonNullable<DateChoicesProps['calendar']>; rows?: boolean }) {
  const [day, setDay] = useState<PlainDate>('2026-11-25')
  const [did, setDid] = useState('nothing yet')
  const move = (label: string, to?: PlainDate) => () => (to && setDay(to), setDid(label))
  const dayGroup: DateChoiceGroup = {
    label: 'Day',
    look: rows ? 'rows' : 'icons',
    choices: [
      { label: 'Today', value: 'Wed, Nov 25', icon: CalendarCheckIcon, tint: 3, disabled: day === '2026-11-25', onSelect: move('Today', '2026-11-25') },
      { label: 'Tomorrow', value: 'Thu, Nov 26', icon: ArrowRightIcon, tint: 2, onSelect: move('Tomorrow', '2026-11-26') },
      { label: 'This Weekend', value: 'Sat, Nov 28', icon: ArmchairIcon, tint: 1, onSelect: move('This Weekend', '2026-11-28') },
      { label: 'Next Week', value: 'Mon, Nov 30', icon: ChevronsRightIcon, tint: 4, onSelect: move('Next Week', '2026-11-30') },
    ],
  }
  const blockGroup: DateChoiceGroup = {
    label: 'Block',
    look: rows ? 'rows' : 'icons',
    choices: [
      { label: 'Morning', value: '7:00 AM', icon: SunriseIcon, tint: 7, disabled: true, onSelect: move('Morning') },
      { label: 'Work', value: '1:00 PM', icon: SunIcon, tint: 7, onSelect: move('Work') },
      { label: 'Evening', value: '5:00 PM', icon: SunsetIcon, tint: 7, onSelect: move('Evening') },
      { label: 'Night', value: '8:00 PM', icon: MoonIcon, tint: 7, onSelect: move('Night') },
    ],
  }
  return (
    <div className="flex max-w-md flex-col gap-4 p-6">
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2">
        <span className="font-medium text-card-foreground">Water the plants</span>
        <span className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground" data-testid="row-day">
            {formatPlainDate(day, { weekday: 'short', month: 'short', day: 'numeric' }, 'en-US')}
          </span>
          <DateChoices
            trigger={<Button size="icon-sm" variant="ghost" aria-label="Move Water the plants" />}
            label="Move Water the plants"
            groups={calendar === 'none' ? [blockGroup] : [dayGroup, blockGroup]}
            calendar={calendar}
            actions={[{ label: calendar === 'none' ? 'Skip Today' : 'Skip', icon: SkipForwardIcon, onSelect: move('Skip') }]}
            value={day}
            today="2026-11-25"
            onPick={(next) => (setDay(next), setDid(`picked ${next}`))}
          >
            <MoreHorizontalIcon />
          </DateChoices>
        </span>
      </div>
      <output data-testid="did">{did}</output>
    </div>
  )
}

const meta: Meta = {
  title: 'app/DateChoices',
  parameters: { controls: { disable: true } },
}

export default meta

export const MoveTo: StoryObj = { render: () => <MoveRow /> }

export const WeeksFromSunday: StoryObj = { render: () => <MoveRow weekStart="SU" /> }

export const CalendarOnly: StoryObj = { render: () => <MoveRow noChoices /> }

export const IconGroups: StoryObj = { render: () => <MoveRowIcons calendar="folded" /> }

export const NoCalendar: StoryObj = { render: () => <MoveRowIcons calendar="none" /> }

export const FoldedUnderLines: StoryObj = { render: () => <MoveRowIcons calendar="folded" rows /> }
