import type { Meta, StoryObj } from '@/fixtures/types'
import {
  BookOpenIcon,
  CalendarIcon,
  CameraIcon,
  FileTextIcon,
  FilmIcon,
  Gamepad2Icon,
  GlobeIcon,
  HeadphonesIcon,
  LandmarkIcon,
  PieChartIcon,
  TagIcon,
  TicketIcon,
  TrendingUpIcon,
  WalletIcon,
} from 'lucide-react'
import { MemoryRouter } from 'react-router'
import type { AppError } from '@/api/contracts'
import { compactMoney } from '@/lib/compact-money'
import { KeyStats } from './key-stats'
import { OverviewPage, type OverviewPart } from './overview-page'
import { WidgetCard, WidgetCardGroup, WidgetList, WidgetListItem } from './widget-card'

// A made-up household module's overview: a strip of
// key numbers, Needs you, then six parts as tiles (an accordion under
// 48rem), one of them stale and one with nothing yet. Default opens one
// part's detail below the grid; States is a part loading and one failing;
// Card anatomy is WidgetCard taking the same anatomy on a hub, a
// title linking with a chevron, a value, a line and freshness, folded on
// a phone to its value. Axe and the glyph check measure them in both
// themes (e2e/fixtures-visual.spec.ts); e2e/overview-page.spec.ts clicks
// the tiles and the accordion. Links: three pages outside the
// app after the parts (e2e/overview-links.spec.ts).
const meta: Meta = {
  title: 'app/OverviewPage',
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
}

export default meta

const NOW = new Date('2026-11-11T12:00:00')
const ERROR: AppError = { kind: 'network', message: "Couldn't reach the server." }

const PARTS: OverviewPart[] = [
  {
    id: 'savings',
    title: 'Savings',
    icon: LandmarkIcon,
    to: '/accounts',
    value: '$24,800',
    line: '+$1,120 since August',
    freshness: { label: 'Balances entered', at: '2026-08-02', staleAfter: '2026-11-01', now: NOW },
    detail: (
      <WidgetList>
        <WidgetListItem to="/accounts/1" note="$9,400">
          Everyday account
        </WidgetListItem>
        <WidgetListItem to="/accounts/2" note="$15,400">
          Rainy day fund
        </WidgetListItem>
      </WidgetList>
    ),
  },
  {
    id: 'deals',
    title: 'Deals',
    icon: TagIcon,
    to: '/purchases',
    value: '2 now',
    line: '9 planned, $1,240 in all',
    freshness: { label: 'Prices checked', at: '2026-11-11', now: NOW },
    detail: (
      <WidgetList>
        <WidgetListItem to="/purchases/1" note="$38 · target $40">
          Reading lamp
        </WidgetListItem>
        <WidgetListItem to="/purchases/2" note="$72 · target $75">
          Garden hose
        </WidgetListItem>
      </WidgetList>
    ),
  },
  {
    id: 'mix',
    title: 'Mix',
    icon: PieChartIcon,
    to: '/mix',
    value: '1 off',
    line: 'Cash is 5% over its target',
    freshness: { label: 'Prices from', at: '2026-11-09', now: NOW },
  },
  {
    id: 'papers',
    title: 'Papers 2026',
    icon: FileTextIcon,
    to: '/papers',
    value: '3 of 6',
    line: 'documents in hand',
    detail: (
      <WidgetList>
        <WidgetListItem note="In hand">Pay summary</WidgetListItem>
        <WidgetListItem note="Expected Feb 1">Interest statement</WidgetListItem>
      </WidgetList>
    ),
  },
  {
    id: 'goal',
    title: 'Long-term goal',
    icon: TrendingUpIcon,
    to: '/goal',
    value: 'On track',
    line: '$24,800 of $60,000',
    freshness: { label: 'Projection from', at: '2026-11-01', now: NOW },
  },
  {
    id: 'budget',
    title: 'Budget',
    icon: WalletIcon,
    to: '/budget',
    empty: { text: "Nothing here yet: the monthly plan isn't set up.", action: { label: 'Add the first line', to: '/budget/new' } },
  },
]

const NEEDS = [
  { text: 'Balances are three months old', to: '/accounts' },
  { text: '2 deals at their target', to: '/purchases?view=now' },
]

const STATS = (
  <KeyStats
    stats={[
      { label: 'Savings', value: '$24,800', icon: LandmarkIcon },
      { label: 'Deals now', value: '2', icon: TagIcon },
      { label: 'Off target', value: '1', icon: PieChartIcon },
      { label: 'Papers', value: '3 of 6', icon: FileTextIcon },
    ]}
  />
)

export const Default: StoryObj = {
  render: () => <OverviewPage title="Household" stats={STATS} needs={NEEDS} parts={PARTS} defaultOpen="savings" />,
}

const LINKS = [
  { label: 'Bank account', href: 'https://example.com/bank', icon: LandmarkIcon },
  { label: 'Supplier price list', href: 'https://example.org/prices', icon: GlobeIcon },
  { label: 'Budgeting guide', href: 'https://example.net/guide' },
]

export const Links: StoryObj = {
  render: () => <OverviewPage title="Household" stats={STATS} parts={PARTS.slice(0, 4)} links={LINKS} />,
}

export const States: StoryObj = {
  render: () => (
    <OverviewPage
      title="Household"
      parts={[
        { ...PARTS[0]!, isLoading: true },
        { ...PARTS[1]!, error: ERROR, onRetry: () => {} },
        PARTS[2]!,
        PARTS[5]!,
      ]}
      defaultOpen="deals"
    />
  ),
}

// The hub's widgets in the overview's card anatomy, so a hub and an
// overview read alike: one with rows, one a value alone, one with nothing
// yet. Folded to their values under the sidebar's breakpoint.
export const CardAnatomy: StoryObj = {
  render: () => (
    <WidgetCardGroup
      accordion="mobile"
      className="grid max-w-5xl gap-4 md:grid-cols-[repeat(auto-fill,minmax(260px,1fr))]"
    >
      <WidgetCard
        id="deals"
        title="Deals"
        icon={TagIcon}
        to="/purchases"
        value="2 now"
        line="at or under their target"
        freshness={{ label: 'Prices checked', at: '2026-11-11', now: NOW }}
        isLoading={false}
        isEmpty={false}
        emptyMessage="No deals"
      >
        <WidgetList>
          <WidgetListItem to="/purchases/1" note="$38">
            Reading lamp
          </WidgetListItem>
          <WidgetListItem to="/purchases/2" note="$72">
            Garden hose
          </WidgetListItem>
        </WidgetList>
      </WidgetCard>
      <WidgetCard
        id="savings"
        title="Savings"
        icon={LandmarkIcon}
        to="/accounts"
        value="$24,800"
        line="+$1,120 since August"
        freshness={{ label: 'Balances entered', at: '2026-08-02', staleAfter: '2026-11-01', now: NOW }}
        isLoading={false}
        isEmpty={false}
        emptyMessage="No accounts"
      />
      <WidgetCard
        id="plans"
        title="Plans"
        icon={CalendarIcon}
        to="/plans"
        isLoading={false}
        isEmpty
        emptyMessage="No plans"
        emptySummary="Nothing yet"
        empty={{ action: { label: 'Add a plan', to: '/plans/new' } }}
      />
    </WidgetCardGroup>
  ),
}

// Money with cents, as a finance overview shows it: six and seven figures
// in tiles beside the app shell's sidebar (16rem) and its page padding, as
// an app at a laptop's width draws them. $100,000 or more is compact
// (`compactMoney`: "$1.24M", the full figure in the tooltip and to a
// screen reader); a long value that isn't money steps down to fit. Every
// value must show whole (e2e/overview-page.spec.ts measures it at 1280,
// 1440 and 1456px).
const MONEY_PARTS: OverviewPart[] = [
  { id: 'net-worth', title: 'Net Worth', icon: LandmarkIcon, to: '/accounts', ...compactMoney(408512.37), line: 'Assets less what is owed' },
  { id: 'retirement', title: 'Retirement', icon: TrendingUpIcon, to: '/holdings', ...compactMoney(1240330.12), line: 'Invested of the target' },
  { id: 'deals', title: 'Deals', icon: TagIcon, to: '/purchases', value: 2, line: 'Two below target' },
  { id: 'allocation', title: 'Allocation', icon: PieChartIcon, to: '/allocation', value: 'On target', line: 'Within a point of each' },
  { id: 'budget', title: 'Budget', icon: WalletIcon, to: '/budget', ...compactMoney(2145.5), line: 'Left a month' },
  { id: 'taxes', title: 'Taxes', icon: FileTextIcon, to: '/taxes', value: '3 of 6 collected', line: 'Papers for 2026' },
]

export const MoneyValues: StoryObj = {
  render: () => (
    <div data-slot="shell-width" className="ml-64 p-6">
      <OverviewPage title="Finance" parts={MONEY_PARTS} />
    </div>
  ),
}

// A media overview, where one part of six has a headline: each part with
// no value shows its line in the value's place, muted, on up to two lines,
// and the tiles of a row keep one height.
const MEDIA_PARTS: OverviewPart[] = [
  { id: 'reading', title: 'Reading', icon: BookOpenIcon, to: '/reading', value: '3 books', line: 'Two started this month' },
  { id: 'watchlist', title: 'Watchlist', icon: FilmIcon, to: '/watchlist', line: '12 films and 4 series to start' },
  { id: 'listening', title: 'Listening', icon: HeadphonesIcon, to: '/listening', line: '5 new episodes across 3 podcasts' },
  { id: 'games', title: 'Games', icon: Gamepad2Icon, to: '/games', line: 'Playing Hollow Pines, 18 in the backlog' },
  { id: 'photos', title: 'Photos', icon: CameraIcon, to: '/photos', line: '214 new since the Nov 30 import' },
  { id: 'events', title: 'Events', icon: TicketIcon, to: '/events', line: 'Next: Harbour Lights, Feb 14' },
]

export const NoValues: StoryObj = {
  render: () => (
    <div data-slot="shell-width" className="ml-64 p-6">
      <OverviewPage title="Media" parts={MEDIA_PARTS} />
    </div>
  ),
}
