import type { Meta, StoryObj } from '@/fixtures/types'
import { ArrowRightIcon, ChevronRightIcon } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { ColourOptionFrame } from './colour-option-frame'

// Options page for #466: under Graphite and Silver the link colour is a
// near-white beside near-white text, so what's set apart by colour alone
// stops standing out. Each option draws the same money hub: its links
// (Button's and Badge's link variants, a fact's value, a table's "See
// all", an overview's "Open all"), MonthCalendar's day heading for today
// beside another day's, and a WidgetCard's title at rest and under the
// pointer (drawn in its hover look, since a picture can't hover). The
// spots copy each component's own classes, plus the option's. Option 1
// is what ships. Open with `&palette=graphite-silver`; `data-measure`
// marks what docs/options/466.md's contrast figures were read from.
const meta: Meta = {
  title: 'Options/466',
  parameters: { controls: { disable: true } },
}

export default meta

type Look = {
  /** Added to every link at rest (they all underline on hover already). */
  link: string
  /** Today's day heading. */
  today: string
  /** What today's heading says after the date. */
  todayWord: 'text' | 'pill'
  /** A widget title under the pointer. */
  titleHover: string
  /** Classes on the whole page (option 4's coloured link under Silver). */
  page?: string
}

const LOOKS: Record<1 | 2 | 3 | 4, Look> = {
  1: { link: '', today: 'text-link', todayWord: 'text', titleHover: 'text-link' },
  2: {
    link: 'underline decoration-link/40 hover:decoration-link',
    today: 'text-foreground',
    todayWord: 'pill',
    titleHover: 'text-link underline decoration-link/40',
  },
  3: {
    link: 'underline decoration-link',
    today: 'border-l-2 border-primary pl-2 text-link',
    todayWord: 'text',
    titleHover: 'text-link underline decoration-link',
  },
  4: {
    link: '',
    today: 'text-link',
    todayWord: 'text',
    titleHover: 'text-link',
    page: 'in-data-[palette=graphite-silver]:[--link:var(--info-text)] in-data-[palette=graphite-silver]:[--primary-text:var(--info-text)]',
  },
}

const FACT_LINK = 'rounded-sm font-medium text-link underline-offset-4 outline-none hover:underline'
const SEE_ALL = 'self-start rounded-sm type-body font-medium text-link underline-offset-4 outline-none hover:underline'
const OPEN_ALL = 'inline-flex max-w-full items-center gap-1.5 rounded-sm py-1 type-body font-medium text-link underline-offset-4 outline-none hover:underline'

function Hub({ look }: { look: Look }) {
  return (
    <div className={cn('flex flex-col gap-4', look.page)}>
      <Card>
        <CardHeader>
          <h2 className="type-section-title text-foreground">Links</h2>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="type-body text-foreground">
            Groceries came to $412 this month across 12 transactions, $38 under the budget.{' '}
            <Button variant="link" className={cn('h-auto p-0', look.link)} data-measure="Button link">
              See the budget
            </Button>
          </p>
          <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-1.5 type-body">
            <dt className="text-muted-foreground">Account</dt>
            <dd>
              <a href="#account" className={cn(FACT_LINK, look.link)} data-measure="Fact link">
                Everyday checking
              </a>
            </dd>
            <dt className="text-muted-foreground">Payee</dt>
            <dd>
              <a href="#payee" className={cn(FACT_LINK, look.link)}>
                Northside Grocers
              </a>
            </dd>
            <dt className="text-muted-foreground">Category</dt>
            <dd>
              <Badge variant="link" className={cn('px-0', look.link)} render={<a href="#category" />} data-measure="Badge link">
                Food and household
              </Badge>
            </dd>
            <dt className="text-muted-foreground">Paid on</dt>
            <dd className="text-foreground" data-measure="Body text">
              December 8, 2026
            </dd>
          </dl>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#transactions" className={cn(SEE_ALL, look.link)} data-measure="Table See all">
              See all 12
            </a>
            <a href="#spending" className={cn(OPEN_ALL, look.link)} data-measure="Overview Open all">
              Open spending
              <ArrowRightIcon aria-hidden="true" className="size-4" />
            </a>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="type-section-title text-foreground">Today in MonthCalendar</h2>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <DayHeading label="Thursday, December 10" today look={look} />
          <DayHeading label="Friday, December 11" look={look} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="type-section-title text-foreground">A widget's title</h2>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <WidgetTitle caption="At rest" className="" chevron="text-muted-foreground" />
          <WidgetTitle
            caption="Under the pointer"
            className={look.titleHover}
            chevron="text-link"
            measure="Widget title, hover"
          />
        </CardContent>
      </Card>
    </div>
  )
}

function DayHeading({ label, today, look }: { label: string; today?: boolean; look: Look }) {
  return (
    <div className="flex flex-col gap-1">
      <h3
        className={cn('text-sm font-semibold', today ? look.today : 'text-foreground')}
        data-measure={today ? 'Today heading' : 'Other day heading'}
      >
        {label}
        {today && look.todayWord === 'text' && ' · Today'}
        {today && look.todayWord === 'pill' && (
          <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground" data-measure="Today pill">
            Today
          </span>
        )}
      </h3>
      <ul className="flex flex-col">
        <li className="flex items-center gap-2 border-t border-border py-1.5 text-sm text-foreground">
          <span className="size-2 shrink-0 rounded-full bg-info" aria-hidden="true" />
          {today ? 'Rent' : 'Car insurance'}
          <span className="ml-auto text-muted-foreground">All day</span>
        </li>
      </ul>
    </div>
  )
}

function WidgetTitle({
  caption,
  className,
  chevron,
  measure,
}: {
  caption: string
  className: string
  chevron: string
  measure?: string
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="type-caption text-muted-foreground">{caption}</span>
      <div className="rounded-xl border border-border bg-card p-3">
        <h3 className="type-section-title text-foreground">
          <a
            href="#bills"
            className={cn('-mx-1 flex min-w-0 items-center gap-0.5 rounded-sm px-1 outline-none', className)}
            data-measure={measure}
          >
            Upcoming bills
            <ChevronRightIcon aria-hidden="true" className={cn('size-4 shrink-0', chevron)} />
          </a>
        </h3>
        <p className="type-caption text-muted-foreground">3 due this week, $1,240</p>
      </div>
    </div>
  )
}

export const Option1: StoryObj = {
  name: 'Option 1: as shipped',
  render: () => (
    <ColourOptionFrame
      number={1}
      name="As shipped"
      changes="Links underline on hover only; today's heading and a widget title's hover are the link colour alone."
    >
      <Hub look={LOOKS[1]} />
    </ColourOptionFrame>
  ),
}

export const Option2: StoryObj = {
  name: 'Option 2: faint underline, Today pill',
  render: () => (
    <ColourOptionFrame
      number={2}
      name="Faint underline, Today pill"
      changes="Every link underlined at rest at 40% of its colour, full on hover; today's heading carries a Today pill; a widget title underlines on hover."
    >
      <Hub look={LOOKS[2]} />
    </ColourOptionFrame>
  ),
}

export const Option3: StoryObj = {
  name: 'Option 3: full underline, Today bar',
  render: () => (
    <ColourOptionFrame
      number={3}
      name="Full underline, Today bar"
      changes="Every link underlined at rest in its full colour; today's heading has the primary bar at its start; a widget title underlines on hover."
    >
      <Hub look={LOOKS[3]} />
    </ColourOptionFrame>
  ),
}

export const Option4: StoryObj = {
  name: 'Option 4: a blue link under Silver',
  render: () => (
    <ColourOptionFrame
      number={4}
      name="A blue link under Silver"
      changes="No new cue: Silver's link and picked-word colour become the info blue (--info-text), so they differ from text by hue. Hover-only underlines stay."
    >
      <Hub look={LOOKS[4]} />
    </ColourOptionFrame>
  ),
}
