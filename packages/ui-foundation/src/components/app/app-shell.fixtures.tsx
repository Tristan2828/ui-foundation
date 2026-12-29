import type { Meta, StoryObj } from '@/fixtures/types'
import {
  BookOpenIcon,
  ChartPieIcon,
  ClipboardPenIcon,
  LandmarkIcon,
  MapIcon,
  NewspaperIcon,
  PiggyBankIcon,
  ReceiptIcon,
  SearchIcon,
  ShoppingCartIcon,
  SunIcon,
  TimerIcon,
  HouseIcon,
  HomeIcon,
  LibraryIcon,
  ListChecksIcon,
  ListIcon,
  ListVideoIcon,
  PlaySquareIcon,
  TagIcon,
  TvIcon,
  WalletIcon,
} from 'lucide-react'
import { useLayoutEffect, useState } from 'react'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { AuthContext, type AuthContextValue } from '@/auth/auth-context'
import { Button } from '@/components/ui/button'
import { PaletteProvider } from '@/components/app/palette-provider'
import { RowsProvider } from '@/components/app/rows-provider'
import { AppShell, type AppShellSearch, type AppShellVersion, type BottomBarItem, type SearchRecord } from './app-shell'
import { useLogOut } from './app-shell-log-out'
import type { NavCounts, NavEntry } from './app-shell-nav'
import { AppVersion } from './app-version'
import { BottomBarSetting } from './bottom-bar-setting'
import { SettingsCard } from './settings-page'
import { EntityView } from './entity-view'
import { usePageTrail } from './page-trail-context'
import { usePagePadding } from './page-padding-context'
import { clearRecentRecords, rememberRecentRecord } from '@/lib/search-palette'
import { cn } from '@/lib/utils'

// AppShell's sidebar, flat and with sections. Each story opens on a page
// below one of the entries, so only the most specific match is current:
// Categories, not Projects, on /projects/categories/2. Signed in through
// AuthContext directly, so nothing is fetched. Axe in both themes is
// e2e/fixtures-visual.spec.ts's COMPOSITE_STORIES; the behaviour is
// checked by e2e/app-shell*.spec.ts and e2e/palettes.spec.ts.

const SIGNED_IN: AuthContextValue = {
  user: { id: 1, name: 'Sam Example', email: 'sam@example.com' },
  status: 'authenticated',
  error: null,
  retry: () => {},
  login: async () => ({ status: 'signed-in' }),
  submitTotp: async () => ({ status: 'signed-in' }),
  logout: async () => {},
  register: async () => {},
}

const FLAT: NavEntry[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  { to: '/projects', label: 'Projects', icon: ListIcon },
  { to: '/reading', label: 'Reading', icon: BookOpenIcon },
]

const SECTIONS: NavEntry[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  {
    label: 'Projects',
    items: [
      { to: '/projects', label: 'Projects', icon: ListIcon },
      { to: '/projects/categories', label: 'Categories', icon: TagIcon },
      { to: '/projects/checklists', label: 'Checklists', icon: ListChecksIcon },
    ],
  },
  { label: 'Reading', items: [{ to: '/reading', label: 'Books', icon: BookOpenIcon }] },
]

// Every section folds: Projects (holding the current page) open, Media
// open by default, Reading folded by default.
const COLLAPSIBLE: NavEntry[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  {
    label: 'Projects',
    collapsible: true,
    items: [
      { to: '/projects', label: 'Projects', icon: ListIcon },
      { to: '/projects/categories', label: 'Categories', icon: TagIcon },
    ],
  },
  {
    label: 'Media',
    collapsible: true,
    items: [{ to: '/media', label: 'Channels', icon: ListChecksIcon }],
  },
  {
    label: 'Reading',
    collapsible: true,
    defaultOpen: false,
    items: [{ to: '/reading', label: 'Books', icon: BookOpenIcon }],
  },
]

// A sidebar entry that opens its list on a saved view, inside a
// section folded by default: arriving on the view marks it and opens it.
const SAVED_VIEW: NavEntry[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  { to: '/projects', label: 'Projects', icon: ListIcon },
  {
    label: 'Reading',
    collapsible: true,
    defaultOpen: false,
    items: [{ to: '/reading?status=unread&sort=title:asc', label: 'Unread books', icon: BookOpenIcon }],
  },
]

// A module's pages under its entry: YouTube's and Comics' show
// while you're in that module; Budget's always.
const NESTED: NavEntry[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  {
    label: 'Collections',
    items: [
      {
        to: '/media/videos',
        label: 'YouTube',
        icon: PlaySquareIcon,
        children: [
          { to: '/media/channels', label: 'Channels', icon: TvIcon },
          { to: '/media/playlists', label: 'Playlists', icon: ListVideoIcon },
        ],
      },
      {
        to: '/media/comics',
        label: 'Comics',
        icon: BookOpenIcon,
        children: [
          { to: '/media/series', label: 'Series', icon: LibraryIcon },
          { to: '/media/reading-lists', label: 'Reading lists', icon: ListIcon },
        ],
      },
    ],
  },
  {
    label: 'Home and money',
    items: [
      {
        to: '/budget',
        label: 'Budget',
        icon: WalletIcon,
        open: 'always',
        children: [{ to: '/budget/accounts', label: 'Accounts', icon: TagIcon }],
      },
    ],
  },
]

// The navigation standard: areas of modules, a long module's pages under
// headings, counts on the entries that ask you to act, and a Tools
// section at the sidebar's foot. Every name is made up.
const STANDARD: NavEntry[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  {
    label: 'Every day',
    items: [
      { to: '/tasks', label: 'Tasks', icon: ListChecksIcon },
      { to: '/news', label: 'News', icon: NewspaperIcon, count: 24, countLabel: 'unread' },
      { to: '/timers', label: 'Timers', icon: TimerIcon },
    ],
  },
  {
    label: 'Collections',
    items: [
      { to: '/videos', label: 'Videos', icon: PlaySquareIcon, count: 12, countLabel: 'new' },
      { to: '/books', label: 'Books', icon: BookOpenIcon },
    ],
  },
  {
    label: 'Home and money',
    items: [
      { to: '/house', label: 'House', icon: HouseIcon },
      {
        to: '/finance',
        label: 'Finance',
        icon: WalletIcon,
        children: [
          {
            label: 'Money',
            items: [
              { to: '/finance/accounts', label: 'Accounts', icon: LandmarkIcon },
              { to: '/finance/savings', label: 'Savings', icon: PiggyBankIcon },
            ],
          },
          {
            label: 'Spending',
            items: [
              { to: '/finance/budget', label: 'Budget', icon: ChartPieIcon },
              { to: '/finance/shopping', label: 'Shopping list', icon: ShoppingCartIcon },
            ],
          },
          { label: 'Taxes', items: [{ to: '/finance/taxes', label: 'Taxes', icon: ReceiptIcon }] },
        ],
      },
    ],
  },
  {
    label: 'Tools',
    placement: 'bottom',
    items: [
      { to: '/fill-in', label: 'Fill in', icon: ClipboardPenIcon, count: 5, countLabel: 'to fill in' },
      { to: '/roadmap', label: 'Roadmap', icon: MapIcon },
    ],
  },
]

// The navigation standard drawn as tiles (`navLook="tiles"`): the
// same nav, its Tools at the foot kept a list by its own `look`.
const STANDARD_TILES: NavEntry[] = STANDARD.map((entry) =>
  'items' in entry && entry.label === 'Tools' ? { ...entry, look: 'list' as const } : entry,
)

// Its phone bar: no `sheet`, so each area's sheet follows the look.
const STANDARD_TILES_BAR: BottomBarItem[] = [
  { to: '/', label: 'Home', icon: HouseIcon },
  { group: 'Every day', icon: SunIcon },
  { group: 'Collections', icon: LibraryIcon },
  { group: 'Home and money', label: 'Household', icon: WalletIcon },
]

// The tiles look with counts on a phone: News a page of its own
// on the bar with 7 new, Videos past 99, Timers at 0 (nothing drawn).
// Every day's badge is its entries' sum, Collections' reads "99+".
const STANDARD_TILES_COUNTS: NavEntry[] = STANDARD_TILES.map((entry) =>
  'items' in entry
    ? {
        ...entry,
        items: entry.items.map((item) =>
          item.to === '/news'
            ? { ...item, count: 7, countLabel: 'new' }
            : item.to === '/videos'
              ? { ...item, count: 120 }
              : item.to === '/timers'
                ? { ...item, count: 0, countLabel: 'new' }
                : item,
        ),
      }
    : entry,
)
const STANDARD_TILES_COUNTS_BAR: BottomBarItem[] = [
  { to: '/', label: 'Home', icon: HouseIcon },
  { to: '/news', label: 'News', icon: NewspaperIcon },
  { group: 'Every day', icon: SunIcon },
  { group: 'Collections', icon: LibraryIcon },
  { group: 'Home and money', label: 'Household', icon: WalletIcon },
]

// The phone's bar for it: Home and the three areas, each opening its
// sheet as tiles.
const STANDARD_BAR: BottomBarItem[] = [
  { to: '/', label: 'Home', icon: HouseIcon },
  { group: 'Every day', icon: SunIcon, sheet: 'tiles' },
  { group: 'Collections', icon: LibraryIcon, sheet: 'tiles' },
  { group: 'Home and money', label: 'Household', icon: WalletIcon, sheet: 'tiles' },
]

// One project's view, for the tab's title. `loaded` false holds it
// in its loading state until "Finish loading" is pressed, so the record's
// title arrives after the nav's; true has it from the first render, so
// the view's title is set before AppShell's (a child's effect runs first).
function ProjectView({ loaded: loadedAtFirst, documentTitle }: { loaded: boolean; documentTitle?: string | false }) {
  const [loaded, setLoaded] = useState(loadedAtFirst)
  return (
    <div className="flex flex-col gap-4">
      {!loaded && (
        <Button size="sm" variant="outline" className="w-fit" onClick={() => setLoaded(true)}>
          Finish Loading
        </Button>
      )}
      <EntityView
        title="Apollo"
        documentTitle={documentTitle}
        isLoading={!loaded}
        back={{ to: '/projects', label: 'Projects' }}
        sections={[{ title: 'Summary', fields: [{ label: 'Owner', value: 'Pat Owner' }] }]}
      />
    </div>
  )
}

type ShellView = { loaded: boolean; documentTitle?: string | false }

// An account's record, its trail above it: Finance, Accounts, then
// its own title, in the shell's bar.
function AccountView() {
  return (
    <EntityView
      title="Everyday checking"
      subtitle="Bills and the paycheck"
      isLoading={false}
      back={{
        to: '/finance/accounts',
        label: 'Accounts',
        trail: [
          { label: 'Finance', href: '/finance' },
          { label: 'Accounts', href: '/finance/accounts' },
        ],
      }}
      sections={[{ title: 'Account', fields: [{ label: 'Bank', value: 'Example Bank' }] }]}
    />
  )
}

// A page below a record, naming its own trail: on a phone its back
// arrow goes to the record, the trail's closest crumb above it.
// A bare shell's page (`frame="bare"`): its own Log Out (useLogOut) and
// version (AppVersion), and whether a trail it puts up has a bar to show
// it (none: usePageTrail says false).
function BarePage({ path, version, fill }: { path: string; version?: AppShellVersion; fill?: boolean }) {
  const logOut = useLogOut()
  const trailInBar = usePageTrail([{ label: 'Projects', href: '/projects' }, { label: 'Project 7' }])
  return (
    <div data-testid="bare-page" className={cn('flex flex-col gap-3', fill && 'flex-1')}>
      <h1 className="type-page-title text-foreground">Page at {path}</h1>
      <p className="text-sm text-muted-foreground">Trail in a bar: {trailInBar ? 'yes' : 'no'}</p>
      <div className="flex items-center gap-3">
        {version && <AppVersion version={version} />}
        <Button variant="outline" size="sm" onClick={logOut}>
          Log Out
        </Button>
      </div>
    </div>
  )
}

// /login in the bare stories: says whether it was sent a page to go back
// to, which a deliberate Log Out never sends.
function LoginPage() {
  const from = (useLocation().state as { from?: string } | null)?.from
  return <p>Login page, back to: {from ?? 'nowhere'}</p>
}

function StatementPage() {
  usePageTrail([
    { label: 'Finance', href: '/finance' },
    { label: 'Accounts', href: '/finance/accounts' },
    { label: 'Everyday checking', href: '/finance/accounts/3' },
    { label: 'March statement' },
  ])
  return <p>The March statement</p>
}

// Made-up records for the palette, by kind, the way an app's search
// endpoint returns them: the closest title first.
const RECORDS: SearchRecord[] = [
  { title: 'Everyday checking', to: '/finance/accounts/3', kind: 'Accounts', detail: 'Finance' },
  { title: 'Emergency savings', to: '/finance/accounts/4', kind: 'Accounts', detail: 'Finance' },
  { title: 'Desk lamp', to: '/finance/shopping/12', kind: 'Planned purchases', detail: 'Finance' },
  { title: 'Fix the gate latch', to: '/tasks/31', kind: 'Tasks' },
  { title: 'Plan the garden', to: '/tasks/32', kind: 'Tasks' },
  { title: 'The Long Walk', to: '/books/8', kind: 'Books' },
  { title: 'Paper Atlas', to: '/books/9', kind: 'Books' },
]

const findRecords: AppShellSearch['findRecords'] = (query) =>
  new Promise((resolve) => {
    const text = query.toLowerCase()
    setTimeout(() => resolve(RECORDS.filter((record) => record.title.toLowerCase().includes(text))), 120)
  })

const SEARCH: Record<'records' | 'pages' | 'failing', AppShellSearch> = {
  records: { placeholder: 'Search Example', findRecords },
  pages: { placeholder: 'Search Example' },
  failing: { placeholder: 'Search Example', findRecords: () => Promise.reject(new Error('Search is down')) },
}

// The records "opened lately" on this device, as useRecentRecord leaves them.
function seedRecent(seed: boolean) {
  clearRecentRecords()
  if (!seed) return
  for (const record of [...RECORDS.slice(0, 3)].reverse())
    rememberRecentRecord({ title: record.title, to: record.to, detail: record.kind })
}

// A made-up app mark, drawn the way an app's own is: an icon component
// that sizes by class, passes aria-hidden on and fills with currentColor.
function ExampleLogo({ className, ...rest }: { className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} data-testid="app-logo" {...rest}>
      <path fillRule="evenodd" d="M12 2 22 7.5v9L12 22 2 16.5v-9L12 2Zm0 5-5 2.75v4.5L12 17l5-2.75v-4.5L12 7Z" />
    </svg>
  )
}

// A day's list that wants the width on a phone: it asks the shell for
// 12px at the sides instead of 24px, rather than pulling itself out.
function CompactPage({ path }: { path: string }) {
  usePagePadding('compact')
  return (
    <div data-testid="compact-page" className="rounded-lg border border-border p-3">
      <p>Page at {path}, 12px from a phone's edges</p>
    </div>
  )
}

// The device's light or dark on <html>, as an app without a palette puts
// it there. An address that names a theme keeps the harness's.
function useDeviceTheme(on: boolean) {
  useLayoutEffect(() => {
    if (!on || new URLSearchParams(location.search).has('theme')) return
    document.documentElement.className = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }, [on])
}

function Shell({
  nav,
  navCounts,
  path,
  version,
  bottomBar,
  bottomBarPicker,
  sidebarOpen = true,
  view,
  logo,
  palette,
  rows = false,
  search,
  recent = false,
  trail = false,
  navLook,
  lookMenu,
  frame,
  fill,
  compact = false,
  deviceTheme = false,
}: {
  nav: NavEntry[]
  /** Live counts by address (AppShell's `navCounts`), beside a nav that doesn't change. */
  navCounts?: NavCounts
  path: string
  version?: AppShellVersion
  bottomBar?: BottomBarItem[]
  /** The person picks the bar (AppShell's `bottomBarPicker`); /settings holds BottomBarSetting. */
  bottomBarPicker?: boolean
  sidebarOpen?: boolean
  /** Shows ExampleLogo as the app's logo. */
  logo?: boolean
  /** /projects/:id is a project's EntityView. */
  view?: ShellView
  /** An app with a palette (Graphite and Silver): 'fixed', or 'picker' to offer all four; or 'palm-lcd', the light one, asking for the picker it never gets. */
  palette?: 'fixed' | 'picker' | 'palm-lcd'
  /** Offers the table rows in the look menu (RowsProvider's picker). */
  rows?: boolean
  /** Search in the bar: over made-up records, over the pages only, or a search that fails. */
  search?: 'records' | 'pages' | 'failing'
  /** Seeds three records as opened lately (and clears them without). */
  recent?: boolean
  /** /finance/accounts/:id is an account's EntityView with a trail, and its statements a page naming its own. */
  trail?: boolean
  /** The sidebar's look (AppShell's `navLook`). */
  navLook?: 'list' | 'tiles'
  /** The header's look menu (AppShell's `lookMenu`). */
  lookMenu?: boolean
  /** AppShell's `frame`: 'bare' draws no sidebar or header, and its page logs out itself. */
  frame?: 'full' | 'bare'
  /** AppShell's `fill`, with a page whose root says `flex-1`. */
  fill?: boolean
  /** The page asks for 12px at a phone's sides (usePagePadding('compact')). */
  compact?: boolean
  /** The page follows the device's light or dark (useDeviceTheme). */
  deviceTheme?: boolean
}) {
  useDeviceTheme(deviceTheme)
  // Once, before the palette can read them.
  useState(() => seedRecent(recent))
  // Signed in until Log Out, which signs out (the shell then leaves for /login).
  const [signedIn, setSignedIn] = useState(true)
  const auth: AuthContextValue = signedIn
    ? { ...SIGNED_IN, logout: async () => setSignedIn(false) }
    : { ...SIGNED_IN, user: null, status: 'unauthenticated' }
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <AppShell
            title="Example"
            logo={logo ? ExampleLogo : undefined}
            nav={nav}
            navCounts={navCounts}
            defaultSidebarOpen={sidebarOpen}
            version={version}
            bottomBar={bottomBar}
            bottomBarPicker={bottomBarPicker}
            navLook={navLook}
            lookMenu={lookMenu}
            search={search ? SEARCH[search] : undefined}
            frame={frame}
            fill={fill}
          />
        ),
        children: [
          ...(frame === 'bare' ? [{ path: '*', element: <BarePage path={path} version={version} fill={fill} /> }] : []),
          ...(view ? [{ path: 'projects/:id', element: <ProjectView {...view} /> }] : []),
          {
            path: 'settings',
            element: (
              <SettingsCard>
                <BottomBarSetting />
              </SettingsCard>
            ),
          },
          ...(trail
            ? [
                { path: 'finance/accounts/:id', element: <AccountView /> },
                { path: 'finance/accounts/:id/statements/:statement', element: <StatementPage /> },
              ]
            : []),
          ...(deviceTheme ? [{ path: 'story.html', element: <h1 className="type-page-title text-foreground">This Page</h1> }] : []),
          { path: '*', element: compact ? <CompactPage path={path} /> : <p>Page at {path}</p> },
        ],
      },
      { path: '/login', element: <LoginPage /> },
    ],
    { initialEntries: [path] },
  )
  const shell = (
    <RowsProvider picker={rows}>
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </RowsProvider>
  )
  return palette ? (
    <PaletteProvider palette={palette === 'palm-lcd' ? 'palm-lcd' : 'graphite-silver'} picker={palette !== 'fixed'}>
      {shell}
    </PaletteProvider>
  ) : (
    shell
  )
}

const meta: Meta<typeof Shell> = {
  title: 'app/AppShell',
  component: Shell,
  parameters: { layout: 'fullscreen' },
}
export default meta

type Story = StoryObj<typeof Shell>

export const Sections: Story = { args: { nav: SECTIONS, path: '/projects/categories/2' } }

export const Flat: Story = { args: { nav: FLAT, path: '/projects/7' } }

// Collapsible sections: open, folded, and the one holding the page.
export const Collapsible: Story = { args: { nav: COLLAPSIBLE, path: '/projects/categories/2' } }

// A page inside Media, for arriving in a section folded earlier.
export const CollapsibleInMedia: Story = { args: { nav: COLLAPSIBLE, path: '/media/4' } }

// The same nav on the icon rail: every section's items, folded or not.
export const CollapsibleRail: Story = {
  args: { nav: COLLAPSIBLE, path: '/projects/categories/2', sidebarOpen: false },
}

// A production build's footer: the short commit, linking to its PR
// (`@tristan2828/ui-foundation/vite` sets the values at build time).
export const Version: Story = {
  args: {
    nav: FLAT,
    path: '/projects/7',
    version: { commit: '3655449e1c2b7d0a9f8e6b5c4d3a2f1e0d9c8b7a', pr: 139, repoUrl: 'https://github.com/example/app' },
  },
}

// An entry whose `to` opens its list on a saved view.
export const SavedView: Story = { args: { nav: SAVED_VIEW, path: '/reading?status=unread&sort=title:asc' } }

// The home entry: the tab reads the app's title alone.
export const Home: Story = { args: { nav: FLAT, path: '/' } }

// A record's view inside the shell: its title from the first render…
export const WithView: Story = { args: { nav: SECTIONS, path: '/projects/7', view: { loaded: true } } }

// …after the nav's (still loading until "Finish loading")…
export const WithLoadingView: Story = { args: { nav: SECTIONS, path: '/projects/7', view: { loaded: false } } }

// …named otherwise, and leaving the tab to the nav.
export const WithViewDocumentTitle: Story = {
  args: { nav: SECTIONS, path: '/projects/7', view: { loaded: true, documentTitle: 'Project Apollo' } },
}
export const WithViewNoDocumentTitle: Story = {
  args: { nav: SECTIONS, path: '/projects/7', view: { loaded: true, documentTitle: false } },
}

// The app's logo: before the title, and alone at the top of the rail.
export const WithLogo: Story = { args: { nav: SECTIONS, path: '/projects/7', logo: true } }
export const WithLogoRail: Story = { args: { nav: SECTIONS, path: '/projects/7', logo: true, sidebarOpen: false } }

// A module's pages under its entry, on one of them, on the module's
// own entry, elsewhere, and on the icon rail.
export const Nested: Story = { args: { nav: NESTED, path: '/media/channels/3' } }
export const NestedOnParent: Story = { args: { nav: NESTED, path: '/media/videos' } }
export const NestedElsewhere: Story = { args: { nav: NESTED, path: '/' } }
export const NestedRail: Story = { args: { nav: NESTED, path: '/media/channels/3', sidebarOpen: false } }

// The phone's bottom bar: Home, two sections (one with a shorter
// label) and a page, on a page inside Collections. Below the md breakpoint
// only, so open it at a phone's width.
const BOTTOM_BAR: BottomBarItem[] = [
  { to: '/', label: 'Home', icon: HouseIcon },
  { group: 'Collections', icon: LibraryIcon },
  { group: 'Home and money', label: 'Household', icon: WalletIcon },
  { to: '/media/comics', label: 'Comics', icon: BookOpenIcon },
]

export const BottomBar: Story = { args: { nav: NESTED, path: '/media/channels/3', bottomBar: BOTTOM_BAR } }

// Search on the bar, opening the header's palette; without `search` it
// isn't drawn, and a bar of Search alone is no bar.
const SEARCH_BAR: BottomBarItem[] = [
  { to: '/', label: 'Home', icon: HouseIcon },
  { to: '/news', label: 'News', icon: NewspaperIcon },
  { search: true, icon: SearchIcon },
  { group: 'Collections', icon: LibraryIcon },
  { group: 'Home and money', label: 'Household', icon: WalletIcon },
]

// The bar picked on this device (`bottomBarPicker`): /settings holds
// BottomBarSetting, the bar starting as the app's Home, Collections and
// Search. Without the picker the setting draws nothing.
// e2e/app-shell-bottom-bar.spec.ts.
const PICKER_BAR: BottomBarItem[] = [
  { to: '/', label: 'Home', icon: HouseIcon },
  { group: 'Collections', icon: LibraryIcon },
  { search: true, icon: SearchIcon },
]
export const BottomBarPicker: Story = {
  args: { nav: STANDARD, path: '/settings', bottomBar: PICKER_BAR, bottomBarPicker: true, search: 'records' },
}
export const BottomBarPickerOff: Story = {
  args: { nav: STANDARD, path: '/settings', bottomBar: PICKER_BAR, search: 'records' },
}

export const BottomBarSearch: Story = {
  args: { nav: STANDARD_TILES_COUNTS, navLook: 'tiles', path: '/finance/budget', bottomBar: SEARCH_BAR, search: 'records' },
}
export const BottomBarSearchWithout: Story = {
  args: { nav: STANDARD_TILES_COUNTS, navLook: 'tiles', path: '/finance/budget', bottomBar: SEARCH_BAR },
}
// On a page below an entry, so the header has its back arrow.
export const BottomBarSearchBack: Story = {
  args: { nav: STANDARD_TILES_COUNTS, navLook: 'tiles', path: '/finance/accounts/3', bottomBar: SEARCH_BAR, search: 'records', trail: true },
}
// Search sixth, past the five drawn: the header keeps its button.
export const BottomBarSearchSixth: Story = {
  args: {
    nav: STANDARD_TILES_COUNTS,
    navLook: 'tiles',
    path: '/finance/budget',
    bottomBar: [...SEARCH_BAR.filter((item) => !('search' in item)), { to: '/tasks', label: 'Tasks', icon: ListChecksIcon }, { search: true, icon: SearchIcon }],
    search: 'records',
  },
}
export const BottomBarSearchOnlyWithout: Story = {
  args: { nav: STANDARD, path: '/finance/accounts/3', bottomBar: [{ search: true, icon: SearchIcon }] },
}

// An app with a palette (design-language.md "Palettes"): no light/dark
// toggle in the header; with the picker, the palette menu in its place.
// Open them with `palette=graphite-silver`, as FoundationProviders forces dark.
export const WithPalette: Story = { args: { nav: SECTIONS, path: '/projects/7', palette: 'fixed' } }
export const WithPalettePicker: Story = { args: { nav: SECTIONS, path: '/projects/7', palette: 'picker' } }
// Palm LCD, the light palette an app opts into: light, no toggle, and no
// picker even though it asks for one. Open it with `palette=palm-lcd`.
export const WithLightPalette: Story = { args: { nav: SECTIONS, path: '/projects/7', palette: 'palm-lcd' } }

// The rows picker (design-language.md "Density"): Rows on this device in
// the palette's menu, or, without a palette, a menu of its own beside the
// light/dark toggle. e2e/palettes.spec.ts.
export const WithPalettePickerAndRows: Story = {
  args: { nav: SECTIONS, path: '/projects/7', palette: 'picker', rows: true },
}
export const WithRowsPicker: Story = { args: { nav: SECTIONS, path: '/projects/7', rows: true } }

// Both pickers on and no look menu (`lookMenu={false}`): an app that offers
// them on a settings page, where a saved choice still applies; and the same
// without a palette, where the light/dark toggle stays.
export const WithoutLookMenu: Story = {
  args: { nav: SECTIONS, path: '/projects/7', palette: 'picker', rows: true, lookMenu: false },
}
export const WithoutLookMenuOrPalette: Story = {
  args: { nav: SECTIONS, path: '/projects/7', rows: true, lookMenu: false },
}

// The navigation standard: on a record below Accounts (Finance's pages
// under their headings, Accounts marked), on the icon rail, and on a
// phone, where the record gets a back arrow to Accounts, an entry's own
// page keeps the menu button, and the areas' sheets are tiles.
export const Standard: Story = { args: { nav: STANDARD, path: '/finance/accounts/3', bottomBar: STANDARD_BAR } }
// Live counts by address (`navCounts`) beside the constant nav: News's
// replaces its own 24 and keeps its "unread", Budget (a page under
// Finance's Spending heading) gets one by a `to` with a query, and the
// phone bar's Household sums it. e2e/app-shell-standard.spec.ts.
export const StandardNavCounts: Story = {
  args: {
    nav: STANDARD,
    navCounts: { '/news': { count: 3 }, '/finance/budget?view=month': { count: 4, countLabel: 'to review' } },
    path: '/finance/budget',
    bottomBar: STANDARD_BAR,
  },
}
export const StandardRail: Story = {
  args: { nav: STANDARD, path: '/finance/accounts/3', bottomBar: STANDARD_BAR, sidebarOpen: false },
}
export const StandardOnEntry: Story = { args: { nav: STANDARD, path: '/finance/accounts', bottomBar: STANDARD_BAR } }
export const StandardNoBar: Story = { args: { nav: STANDARD, path: '/finance/accounts/3' } }

// The trail in the bar and search. A record's trail from
// EntityView, a page's own (usePageTrail), and the nav entry's on a page
// that names none; the palette over the nav's pages and made-up records,
// with three opened lately, over the pages only, and with a search that
// fails.
export const StandardTrail: Story = {
  args: { nav: STANDARD, path: '/finance/accounts/3', bottomBar: STANDARD_BAR, search: 'records', trail: true },
}
export const StandardTrailPage: Story = {
  args: { nav: STANDARD, path: '/finance/accounts/3/statements/9', bottomBar: STANDARD_BAR, search: 'records', trail: true },
}
export const StandardTrailFromNav: Story = {
  args: { nav: STANDARD, path: '/finance/budget', bottomBar: STANDARD_BAR, search: 'records' },
}
export const StandardSearch: Story = {
  args: { nav: STANDARD, path: '/finance/budget', bottomBar: STANDARD_BAR, search: 'records', recent: true },
}
export const StandardSearchPages: Story = {
  args: { nav: STANDARD, path: '/finance/budget', bottomBar: STANDARD_BAR, search: 'pages' },
}
export const StandardSearchFailing: Story = {
  args: { nav: STANDARD, path: '/finance/budget', bottomBar: STANDARD_BAR, search: 'failing' },
}

// The sidebar as icon tiles (`navLook="tiles"`): each area a grid of
// tiles with no visible heading, Finance's pages listed under its area's
// grid with hairlines for their headings, Tools kept a list at the foot;
// on the icon rail, on a module's own page with no pages open, and on a
// phone, where each area's sheet is tiles with the current module's pages
// under them. e2e/app-shell-tiles.spec.ts.
export const StandardTiles: Story = {
  args: { nav: STANDARD_TILES, path: '/finance/accounts/3', bottomBar: STANDARD_TILES_BAR, navLook: 'tiles' },
}
export const StandardTilesRail: Story = {
  args: { nav: STANDARD_TILES, path: '/finance/accounts/3', bottomBar: STANDARD_TILES_BAR, navLook: 'tiles', sidebarOpen: false },
}
export const StandardTilesOnHome: Story = {
  args: { nav: STANDARD_TILES, path: '/', bottomBar: STANDARD_TILES_BAR, navLook: 'tiles' },
}

// Counts on a phone: a badge on a bar item's icon, a page's own
// or its area's sum, "99+" past 99, nothing at 0; in a sheet's tiles'
// corners. e2e/app-shell-phone-counts.spec.ts.
export const StandardTilesCounts: Story = {
  args: { nav: STANDARD_TILES_COUNTS, path: '/finance/accounts/3', bottomBar: STANDARD_TILES_COUNTS_BAR, navLook: 'tiles' },
}
// Spoken names (`spokenLabel`): a short bar label heard as the full name,
// a count still read after it ("News feed, 7 new"). e2e/app-shell-phone-counts.spec.ts.
export const BottomBarSpoken: Story = {
  args: {
    nav: STANDARD_TILES_COUNTS,
    path: '/finance/accounts/3',
    navLook: 'tiles',
    bottomBar: STANDARD_TILES_COUNTS_BAR.map((item) =>
      'to' in item && item.to === '/news'
        ? { ...item, spokenLabel: 'News feed' }
        : 'group' in item && item.group === 'Home and money'
          ? { ...item, spokenLabel: 'Home and money' }
          : item,
    ),
  },
}
// A bar area's count from one entry (`countFrom`): Every day shows Tasks'
// 3 alone, not the sum with News' 7; Collections, counting from Books,
// which has none, shows nothing beside Videos' 120.
// e2e/app-shell-phone-counts.spec.ts.
export const BottomBarCountFrom: Story = {
  args: {
    nav: STANDARD_TILES_COUNTS.map((entry) =>
      'items' in entry
        ? { ...entry, items: entry.items.map((item) => (item.to === '/tasks' ? { ...item, count: 3, countLabel: 'to do' } : item)) }
        : entry,
    ),
    path: '/finance/accounts/3',
    navLook: 'tiles',
    bottomBar: [
      { to: '/', label: 'Home', icon: HouseIcon },
      { group: 'Every day', icon: SunIcon, countFrom: '/tasks' },
      { group: 'Collections', icon: LibraryIcon, countFrom: '/books' },
      { group: 'Home and money', label: 'Household', icon: WalletIcon },
    ],
  },
}
export const StandardCountsList: Story = {
  args: {
    nav: STANDARD_TILES_COUNTS,
    path: '/finance/accounts/3',
    bottomBar: STANDARD_TILES_COUNTS_BAR.map((item) => ('group' in item ? { ...item, sheet: 'list' as const } : item)),
  },
}

// A bare shell (`frame="bare"`): no sidebar, no header, the page filling
// the window in <main>, with its own Log Out and version; on a phone too.
// e2e/app-shell-bare.spec.ts.
export const Bare: Story = {
  args: {
    nav: SECTIONS,
    path: '/projects/7',
    frame: 'bare',
    version: { commit: '3655449abc', pr: 139, repoUrl: 'https://github.com/example/app' },
  },
}

// The same with `fill`: the page's root says `flex-1` and reaches the
// window's bottom.
export const BareFill: Story = { args: { ...Bare.args, fill: true } }

// A page that asks for 12px at a phone's sides (usePagePadding), with the
// bottom bar's room below it unchanged.
export const CompactPadding: Story = { args: { nav: FLAT, path: '/projects/7', compact: true, bottomBar: BOTTOM_BAR } }

// Its only entry is this page's own address, so a suite can open what the
// sidebar links. e2e/a11y-suite.spec.ts.
export const OwnAddress: Story = {
  args: {
    nav: [{ to: '/story.html?id=app-appshell--own-address', label: 'This Page', icon: HomeIcon }],
    path: '/story.html?id=app-appshell--own-address',
    deviceTheme: true,
  },
}
