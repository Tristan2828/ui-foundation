import type { Meta, StoryObj } from '@/fixtures/types'
import { useEffect, useLayoutEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { createHashRouter, createMemoryRouter, Outlet, RouterProvider, useNavigate, useParams } from 'react-router'
import { Badge } from '@/components/ui/badge'
import type { Control } from '@/hooks/use-controls'
import type { AppError } from '@/api/contracts'
import { FocusGroup, FocusProvider, useFocusActions, useFocusRestore, useFocusWithin } from '../focus'
import {
  CardGrid,
  HintBar,
  MediaBadge,
  MediaCard,
  MediaRow,
  PillTabs,
  Shelf,
  TvButton,
  TvErrorState,
  TvList,
  TvLoading,
  TvPage,
  TvRow,
  TvShell,
  useShownCount,
  type TvSection,
} from '.'

// The screens' parts (docs/plans/tv-kit.md "The Parts"), driven in
// e2e/tv-screens.spec.ts. Shell is a small couch app on the hash router, so
// back and a reload are the browser's own: Home (a way to resume and
// shelves), Videos (tabs over a grid, a page under it), Shows (a page that
// restores nothing), Reading (one that draws nothing until its answer is in,
// `fixture:ready` on window), Settings, Fits (a page that fits the screen, its
// button at the foot) and Season (a list entered at its current row). States is another, for pages that
// load, fail and have two levels (e2e/tv-additions.spec.ts), and Small Cards
// one whose cards wear the words' and badges' custom properties
// (e2e/tv-card-sizes.spec.ts). The rest are one part each, with no frame
// around them.

type Action = 'menu' | 'queue'
const CONTROLS: readonly Control<Action>[] = [
  { action: 'queue', keys: ['x'], buttons: ['west'] },
  { action: 'menu', keys: ['m'], buttons: ['start'] },
]

const TITLES = [
  'A Year of Sourdough, Week by Week',
  'The Lighthouse Nobody Built',
  'Mending a Cracked Cello',
  'How Rivers Change Their Minds',
  'Small Boats, Long Winters',
  'The Last Hand-Drawn Map',
  'Clocks That Run on Air',
  'A Field Guide to Fog',
]
const SOURCES = ['Slow Workshop', 'Far Corners', 'Bench and Bow', 'Quiet Science']
const titleOf = (n: number) => TITLES[n % TITLES.length]
const sourceOf = (n: number) => SOURCES[n % SOURCES.length]
const lengthOf = (n: number) => `${8 + ((n * 7) % 40)}:${String((n * 13) % 60).padStart(2, '0')}`

// The density a couch app sets in its index.html.
function useCouchDensity() {
  useLayoutEffect(() => {
    const root = document.documentElement
    const before = root.dataset.density
    root.dataset.density = 'extra-large'
    return () => {
      if (before === undefined) delete root.dataset.density
      else root.dataset.density = before
    }
  }, [])
}

const FILLS = ['bg-category-1', 'bg-category-2', 'bg-category-3', 'bg-category-4', 'bg-category-5', 'bg-category-6', 'bg-category-7', 'bg-category-8']
const Art = ({ n }: { n: number }) => (
  <span className={`absolute inset-0 block ${FILLS[n % FILLS.length]}`}>
    <span className="absolute -right-6 -bottom-10 block size-40 rounded-full bg-background/20" />
    <span className="absolute top-6 left-10 block size-16 rounded-full bg-background/15" />
  </span>
)

function Video({ id, n, onSelect, onQueue, onMenu }: { id: string; n: number; onSelect?: () => void; onQueue?: () => void; onMenu?: () => void }) {
  return (
    <MediaCard
      id={id}
      shape="landscape"
      art={<Art n={n} />}
      title={titleOf(n)}
      meta={sourceOf(n)}
      bottomRight={lengthOf(n)}
      does="Play"
      onSelect={onSelect}
      actions={{ queue: { does: 'Add to Queue', run: () => onQueue?.() }, menu: { does: 'More', run: () => onMenu?.() } }}
    />
  )
}

const videos = (prefix: string, count: number, from = 0) =>
  Array.from({ length: count }, (_, i) => <Video key={i} id={`${prefix}-${i + 1}`} n={from + i} />)

const posters = (prefix: string, count: number, from = 0) =>
  Array.from({ length: count }, (_, i) => (
    <MediaCard key={i} id={`${prefix}-${i + 1}`} shape="portrait" art={<Art n={from + i} />} title={titleOf(from + i)} meta={`${2 + (i % 4)} seasons`} does="Open" />
  ))

// The shell -----------------------------------------------------------------

const SECTIONS: readonly TvSection[] = [
  { key: 'home', label: 'Home', to: '/' },
  { key: 'videos', label: 'Videos', to: '/videos', count: 23 },
  { key: 'shows', label: 'Shows', to: '/shows' },
  { key: 'reading', label: 'Reading', to: '/reading', count: 5 },
]
const FOOTER: readonly TvSection[] = [{ key: 'settings', label: 'Settings', to: '/settings' }]

function Home() {
  useFocusRestore({ ready: true, fallback: ['resume'] })
  return (
    <div className="flex flex-col gap-7">
      <section className="rounded-xl bg-card px-9 py-8 text-card-foreground">
        <p className="text-sm text-muted-foreground">Pick up where you left off</p>
        <h1 className="text-(length:--tv-page-title) leading-tight font-bold tracking-tight">Small Boats, Long Winters</h1>
        <p className="text-lg">Season 2 · Episode 4 · 31 minutes left</p>
        <FocusGroup name="resume-buttons" className="mt-5 flex gap-3">
          <TvButton id="resume" variant="primary" does="Resume">
            Resume
          </TvButton>
          <TvButton id="start-over" variant="secondary" does="Start Over">
            Start Over
          </TvButton>
        </FocusGroup>
      </section>
      <Shelf name="continue" title="Continue">
        {videos('continue', 4)}
      </Shelf>
      <Shelf name="tonight" title="Tonight" note="Scheduled" empty="Nothing scheduled for tonight." />
      <Shelf name="queue" title="Queue" note="Videos" total={14}>
        {videos('queue', 14, 2)}
      </Shelf>
      <Shelf name="shows" title="Shows">
        {posters('show', 9, 1)}
      </Shelf>
    </div>
  )
}

const TABS = [
  { key: 'new', label: 'New', count: 23 },
  { key: 'queue', label: 'Queue', count: 14 },
  { key: 'all', label: 'Everything' },
  { key: 'history', label: 'History' },
]

function Videos() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('new')
  useFocusRestore({ ready: true, fallback: ['new-1'] })
  return (
    <TvPage title="Videos" tabs={<PillTabs name="video-tabs" tabs={TABS} value={tab} onChange={setTab} />}>
      <CardGrid name={`grid-${tab}`} title={TABS.find(({ key }) => key === tab)?.label} note="12 videos">
        {Array.from({ length: 12 }, (_, i) => (
          <Video key={i} id={`${tab}-${i + 1}`} n={i + tab.length} onSelect={() => navigate(`/videos/${i + 1}`)} />
        ))}
      </CardGrid>
    </TvPage>
  )
}

function VideoPage() {
  const { id } = useParams()
  useFocusRestore({ ready: true })
  // Words for the hint bar; going back is the shell's.
  useFocusActions({ back: { does: 'Back', run: () => false } })
  return (
    <TvPage title={titleOf(Number(id))}>
      <FocusGroup name="video-buttons" className="flex gap-3">
        <TvButton id="play" variant="primary" does="Play">
          Play
        </TvButton>
      </FocusGroup>
    </TvPage>
  )
}

function Shows() {
  return (
    <TvPage title="Shows">
      <Shelf name="watching" title="Watching">
        {posters('watching', 5)}
      </Shelf>
      <CardGrid name="library" title="Library" minCard="12rem">
        {posters('library', 14, 3)}
      </CardGrid>
    </TvPage>
  )
}

function Reading() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const onReady = () => setReady(true)
    window.addEventListener('fixture:ready', onReady)
    return () => window.removeEventListener('fixture:ready', onReady)
  }, [])
  useFocusRestore({ ready, fallback: ['reading-2'] })
  return (
    <TvPage title="Reading">
      {ready ? (
        <Shelf name="reading" title="Next Up">
          {posters('reading', 5, 4)}
        </Shelf>
      ) : (
        <p className="text-muted-foreground">Loading</p>
      )}
    </TvPage>
  )
}

function SettingsRows() {
  const [captions, setCaptions] = useState(true)
  return (
    <TvList name="settings">
      <TvRow id="captions" title="Captions" description="Shown whenever there are any" checked={captions} does="Change" onSelect={() => setCaptions((on) => !on)} />
      <TvRow id="autoplay" title="Play the Next One" checked={false} does="Change" />
      <TvRow id="quality" title="Quality" description="What to ask for first" value="Best" does="Change" />
      <TvRow id="playback" title="Playback" current does="Open" />
      <TvRow id="clear" title="Clear History" tone="danger" does="Clear" />
    </TvList>
  )
}

function Settings() {
  useFocusRestore({ ready: true })
  return (
    <TvPage title="Settings">
      <SettingsRows />
    </TvPage>
  )
}

// Fits a 16:9 screen, but not with the shell's room at the foot as well.
function Fits() {
  useFocusRestore({ ready: true })
  return (
    <TvPage title="A Page That Fits">
      <div className="h-[45rem] rounded-xl bg-card" />
      <TvButton id="fits-end" variant="secondary" does="Choose">
        At the Foot
      </TvButton>
    </TvPage>
  )
}

const NEXT_EPISODE = 14

function Season() {
  const navigate = useNavigate()
  useFocusRestore({ ready: true, fallback: ['season-play'] })
  return (
    <TvPage title="Season 2">
      <div className="grid grid-cols-[20rem_1fr] items-start gap-10">
        <FocusGroup name="season-buttons" className="flex flex-col gap-3">
          <TvButton id="season-play" variant="primary" does="Play">
            Play
          </TvButton>
          <TvButton id="season-list" variant="secondary" does="Add">
            Add to List
          </TvButton>
        </FocusGroup>
        <TvList name="episodes" enter="current">
          {Array.from({ length: 24 }, (_, i) => (
            <MediaRow
              key={i}
              id={`episode-${i + 1}`}
              shape="landscape"
              art={<Art n={i} />}
              title={`${i + 1}. ${titleOf(i)}`}
              meta={lengthOf(i)}
              current={i + 1 === NEXT_EPISODE}
              does="Play"
              onSelect={() => navigate(`/videos/${i + 1}`)}
            />
          ))}
        </TvList>
      </div>
    </TvPage>
  )
}

function Screen() {
  useCouchDensity()
  return (
    <TvShell brand="couch" sections={SECTIONS} footer={FOOTER} controls={CONTROLS}>
      <Outlet />
    </TvShell>
  )
}

function ShellStory() {
  const [router] = useState(() =>
    createHashRouter([
      {
        element: <Screen />,
        children: [
          { path: '/', element: <Home /> },
          { path: '/videos', element: <Videos /> },
          { path: '/videos/:id', element: <VideoPage /> },
          { path: '/shows', element: <Shows /> },
          { path: '/reading', element: <Reading /> },
          { path: '/settings', element: <Settings /> },
          { path: '/fits', element: <Fits /> },
          { path: '/season', element: <Season /> },
        ],
      },
    ]),
  )
  return <RouterProvider router={router} />
}

// Pages that load, fail and have two levels ------------------------------------

const STATES: readonly TvSection[] = [
  { key: 'queue', label: 'Queue', to: '/' },
  { key: 'flaky', label: 'Flaky', to: '/flaky' },
  { key: 'missing', label: 'Missing', to: '/missing' },
  { key: 'options', label: 'Options', to: '/options' },
]
const LOAD_MS = 400
const wait = () => new Promise<void>((resolve) => setTimeout(resolve, LOAD_MS))
const QUEUE_LENGTH = 40

// Asks for as many as were shown, each time it opens.
function QueuePage() {
  const navigate = useNavigate()
  const [count, showMore] = useShownCount('queue', 12)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let here = true
    void wait().then(() => here && setReady(true))
    return () => {
      here = false
    }
  }, [])
  useFocusRestore({ ready })
  return (
    <TvPage title="Queue">
      {ready ? (
        <Shelf name="queue" title="Up Next" total={QUEUE_LENGTH} nearEnd={3} onNearEnd={() => count < QUEUE_LENGTH && showMore()}>
          {Array.from({ length: Math.min(QUEUE_LENGTH, count) }, (_, i) => (
            <Video key={i} id={`queue-${i + 1}`} n={i} onSelect={() => navigate(`/videos/${i + 1}`)} />
          ))}
        </Shelf>
      ) : (
        <TvLoading />
      )}
    </TvPage>
  )
}

const OFFLINE: AppError = { kind: 'network', message: 'Check your connection and try again.' }
const NOT_FOUND: AppError = { kind: 'notfound', message: 'This shelf is gone.' }

// Fails the first time it is asked.
function FlakyPage() {
  const [state, setState] = useState<'loading' | 'failed' | 'ready'>('loading')
  useEffect(() => {
    let here = true
    void wait().then(() => here && setState('failed'))
    return () => {
      here = false
    }
  }, [])
  useFocusRestore({ ready: state === 'ready', fallback: ['flaky-2'] })
  return (
    <TvPage title="Flaky">
      {state === 'loading' && <TvLoading shape="portrait" />}
      {state === 'failed' && <TvErrorState error={OFFLINE} onRetry={() => wait().then(() => setState('ready'))} />}
      {state === 'ready' && (
        <Shelf name="flaky" title="Here After All">
          {posters('flaky', 5)}
        </Shelf>
      )}
    </TvPage>
  )
}

function MissingPage() {
  useFocusRestore({ ready: true })
  return (
    <TvPage title="Missing">
      <TvErrorState error={NOT_FOUND} onRetry={() => {}} />
    </TvPage>
  )
}

const OPTIONS = ['Playback', 'Captions', 'Sound']

function OptionsPage() {
  const [open, setOpen] = useState(OPTIONS[0])
  const inPanel = useFocusWithin('panel')
  useFocusRestore({ ready: true })
  return (
    <TvPage title="Options">
      <div className="grid grid-cols-[20rem_1fr] gap-10">
        <TvList name="option-sections" enter="current">
          {OPTIONS.map((title) => (
            <TvRow key={title} id={title} title={title} current={title === open} does="Open" onSelect={() => setOpen(title)} />
          ))}
        </TvList>
        <FocusGroup name="panel" backTo="option-sections" className="flex flex-col gap-3">
          <p className="text-muted-foreground">{inPanel ? `In ${open}` : `Beside ${open}`}</p>
          <TvRow id="first-choice" title={`${open}: First Choice`} checked does="Change" />
          <TvRow id="second-choice" title={`${open}: Second Choice`} checked={false} does="Change" />
        </FocusGroup>
      </div>
    </TvPage>
  )
}

function StatesFrame() {
  useCouchDensity()
  return (
    <TvShell brand="couch" sections={STATES} controls={CONTROLS}>
      <Outlet />
    </TvShell>
  )
}

function StatesStory() {
  const [router] = useState(() =>
    createHashRouter([
      {
        element: <StatesFrame />,
        children: [
          { path: '/', element: <QueuePage /> },
          { path: '/videos/:id', element: <VideoPage /> },
          { path: '/flaky', element: <FlakyPage /> },
          { path: '/missing', element: <MissingPage /> },
          { path: '/options', element: <OptionsPage /> },
        ],
      },
    ]),
  )
  return <RouterProvider router={router} />
}

// Small cards --------------------------------------------------------------------

const SMALL_CARDS = {
  '--tv-landscape-width': '9.3125rem',
  '--tv-landscape-title-lines': '2',
  '--tv-landscape-title-size': '1.125rem',
  '--tv-landscape-title-leading': '1.35rem',
  '--tv-landscape-meta-size': '1.0625rem',
  '--tv-landscape-meta-leading': '1.4rem',
  '--tv-landscape-badge': 'small',
  '--tv-portrait-width': '7.5rem',
  '--tv-portrait-title-lines': '2',
  '--tv-portrait-title-size': '1.125rem',
  '--tv-portrait-title-leading': '1.35rem',
  '--tv-portrait-meta-size': '1.0625rem',
  '--tv-portrait-meta-leading': '1.4rem',
  '--tv-portrait-badge': 'small',
} as CSSProperties
// Back to the kit's own words, for part of a page.
const ONE_LINE = { '--tv-landscape-title-lines': '1', '--tv-landscape-badge': 'normal' } as CSSProperties
const LONG = 'The Long Way Round the Northern Lakes by Bicycle'
const LONGEST = `${LONG}, Ferry and Night Train, With Every Stop, Every Meal and Every Wrong Turn on the Way Back Home Again`
const SMALL_TITLES = [LONG, 'Small Boats', 'Counterrevolutionaries', LONGEST, 'A Field Guide to Fog']

const smallCards = (prefix: string, shape: 'landscape' | 'portrait', count = 10) =>
  Array.from({ length: count }, (_, i) => (
    <MediaCard
      key={i}
      id={`${prefix}-${i + 1}`}
      shape={shape}
      art={<Art n={i} />}
      title={SMALL_TITLES[i % SMALL_TITLES.length]}
      meta={i === 4 ? undefined : 'Far Corners · 3 days ago'}
      topLeft={i === 0 ? <MediaBadge tone="primary">Next Up</MediaBadge> : i === 1 ? 'New' : undefined}
      bottomRight={shape === 'landscape' ? lengthOf(i) : undefined}
      progress={i === 0 ? 0.4 : undefined}
      does="Play"
    />
  ))

function SmallShelves() {
  useFocusRestore({ ready: true, fallback: ['wide-1'] })
  return (
    <TvPage title="Small Cards">
      <Shelf name="wide" title="Landscape">
        {smallCards('wide', 'landscape')}
      </Shelf>
      <Shelf name="tall" title="Portrait">
        {smallCards('tall', 'portrait')}
      </Shelf>
      <div style={ONE_LINE}>
        <Shelf name="plain" title="As the Kit Has Them">
          {smallCards('plain', 'landscape')}
        </Shelf>
      </div>
      <Shelf name="last" title="The Last Row">
        {smallCards('last', 'landscape')}
      </Shelf>
    </TvPage>
  )
}

function SmallGrid({ shape = 'landscape' }: { shape?: 'landscape' | 'portrait' }) {
  useFocusRestore({ ready: true, fallback: ['small-1'] })
  return (
    <TvPage title="Small Grid">
      <CardGrid name="small" title="Library" minCard="9.3125rem">
        {smallCards('small', shape, 64)}
      </CardGrid>
    </TvPage>
  )
}

// A row whose words end just above the screen's foot, on a page that isn't scrolled for its cards.
function SmallFits() {
  useFocusRestore({ ready: true, fallback: ['foot-2'] })
  return (
    <TvPage title="A Page That Fits">
      <div className="h-[33rem] rounded-xl bg-card" />
      <Shelf name="foot" title="At the Foot">
        {smallCards('foot', 'landscape')}
      </Shelf>
    </TvPage>
  )
}

const SMALL: readonly TvSection[] = [
  { key: 'shelves', label: 'Shelves', to: '/' },
  { key: 'grid', label: 'Grid', to: '/grid' },
  { key: 'fits', label: 'Fits', to: '/fits' },
]

function SmallFrame() {
  useCouchDensity()
  return (
    <TvShell brand="couch" sections={SMALL} controls={CONTROLS}>
      <div style={SMALL_CARDS}>
        <Outlet />
      </div>
    </TvShell>
  )
}

function SmallStory() {
  const [router] = useState(() =>
    createHashRouter([
      {
        element: <SmallFrame />,
        children: [
          { path: '/', element: <SmallShelves /> },
          { path: '/grid', element: <SmallGrid /> },
          { path: '/posters', element: <SmallGrid shape="portrait" /> },
          { path: '/fits', element: <SmallFits /> },
        ],
      },
    ]),
  )
  return <RouterProvider router={router} />
}

// Held as it is, for a look at it.
function LoadingPart() {
  return (
    <>
      <div>
        <TvButton id="beside" variant="secondary">
          Already Here
        </TvButton>
      </div>
      <TvLoading />
      <TvLoading shape="portrait" />
    </>
  )
}

// One part at a time -----------------------------------------------------------

function Bare({ start, children }: { start: string; children: ReactNode }) {
  useCouchDensity()
  useLayoutEffect(() => {
    document.documentElement.dataset.tv = ''
    return () => {
      delete document.documentElement.dataset.tv
    }
  }, [])
  return (
    <FocusProvider controls={CONTROLS}>
      <main className="fixed inset-0 flex flex-col gap-8 overflow-x-hidden overflow-y-auto bg-background px-(--tv-page-pad) py-10 text-foreground">
        <Start at={start} />
        {children}
      </main>
    </FocusProvider>
  )
}

function Start({ at }: { at: string }) {
  useFocusRestore({ ready: true, fallback: [at] })
  return null
}

function bare(start: string, Part: () => ReactNode): StoryObj {
  function Story() {
    const [router] = useState(() =>
      createMemoryRouter([
        {
          path: '/',
          element: (
            <Bare start={start}>
              <Part />
            </Bare>
          ),
        },
      ]),
    )
    return <RouterProvider router={router} />
  }
  return { render: () => <Story /> }
}

const TOTAL = 40

function ShelvesPart() {
  const [count, setCount] = useState(14)
  const [asked, setAsked] = useState(0)
  return (
    <>
      <Shelf
        name="paged"
        title="Queue"
        note="Loads as you go"
        total={TOTAL}
        nearEnd={3}
        onNearEnd={() => {
          setAsked((now) => now + 1)
          setCount((now) => Math.min(TOTAL, now + 13))
        }}
      >
        {videos('paged', count)}
      </Shelf>
      <Shelf name="none" title="Tonight" empty="Nothing scheduled for tonight." />
      <Shelf name="absent" title="Not Drawn at All" />
      <Shelf name="posters" title="Shows" total={9}>
        {posters('poster', 9)}
      </Shelf>
      <p className="text-muted-foreground">
        Asked for more <span data-testid="asked">{asked}</span> times
      </p>
    </>
  )
}

function GridPart() {
  return (
    <>
      <CardGrid name="grid" title="Today" note="11 videos" total={11}>
        {videos('grid', 11)}
      </CardGrid>
      <CardGrid name="empty-grid" title="Yesterday" empty="Nothing here now." />
      <CardGrid name="posters" title="Library" minCard="12rem">
        {posters('poster', 9)}
      </CardGrid>
    </>
  )
}

// A drawn picture, so no story waits on the network.
const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="teal"/><circle cx="12" cy="3" r="1.5" fill="gold"/><path d="M0 9 5 4l3 3 2-2 6 4z" fill="darkslategray"/></svg>')}`

function CardsPart() {
  const [menuOn, setMenuOn] = useState('nothing')
  const menu = (title: string) => ({ menu: { does: 'More', run: () => setMenuOn(title) } })
  return (
    <>
      <Shelf name="landscape" title="Landscape">
        <MediaCard
          id="wide-full"
          shape="landscape"
          image={PICTURE}
          title="Every Slot Filled, and a Title Too Long for Its One Line"
          meta="Far Corners · 3 days ago · another part that is cut"
          topLeft={<Badge variant="solid">New</Badge>}
          bottomRight="24:10"
          progress={0.4}
          does="Play"
          actions={menu('Every Slot Filled')}
        />
        <MediaCard id="wide-text" shape="landscape" art={<Art n={2} />} title="Text Badges" meta="Bench and Bow" topLeft="HD" bottomRight="9:58" does="Play" />
        <MediaCard id="wide-dim" shape="landscape" art={<Art n={3} />} title="Dimmed" meta="Finished" topLeft="Seen" progress={1} dimmed does="Play" />
        <MediaCard id="wide-plain" shape="landscape" title="No Picture and No Meta" does="Play" />
      </Shelf>
      <Shelf name="portrait" title="Portrait">
        <MediaCard
          id="tall-full"
          shape="portrait"
          art={<Art n={4} />}
          title="Every Slot Filled Here Too"
          meta="Season 2 · Episode 4"
          topLeft={<Badge variant="solid">New</Badge>}
          bottomRight={3}
          progress={0.7}
          does="Open"
        />
        <MediaCard id="tall-dim" shape="portrait" art={<Art n={5} />} title="Dimmed" meta="Not out yet" dimmed does="Open" />
        <MediaCard id="tall-plain" shape="portrait" title="No Picture" meta="1 season" does="Open" />
      </Shelf>
      <p className="text-muted-foreground">
        Menu for <span data-testid="menu-on">{menuOn}</span>
      </p>
    </>
  )
}

function RowsPart() {
  return (
    <div className="grid grid-cols-2 gap-10">
      <SettingsRows />
      <TvList name="results">
        <MediaRow id="result-1" shape="landscape" art={<Art n={1} />} title="A Result With a Title Much Too Long for the One Line It Is Given, However Wide the Column" meta="Far Corners · 18:42" does="Play" />
        <MediaRow id="result-2" shape="landscape" image={PICTURE} title="How Rivers Change Their Minds" meta="Quiet Science · 12:30" does="Play" />
        <MediaRow id="result-3" shape="portrait" art={<Art n={5} />} title="Small Boats, Long Winters" meta="2 seasons" does="Open" />
        <MediaRow id="result-4" shape="portrait" title="No Picture" does="Open" />
      </TvList>
    </div>
  )
}

function ButtonsPart() {
  const [pressed, setPressed] = useState('nothing')
  return (
    <>
      <FocusGroup name="buttons" className="flex gap-4">
        {(['primary', 'secondary', 'danger'] as const).map((variant) => (
          <TvButton key={variant} id={variant} variant={variant} does="Press" onSelect={() => setPressed(variant)}>
            {variant === 'primary' ? 'Resume' : variant === 'secondary' ? 'Start Over' : 'Delete'}
          </TvButton>
        ))}
      </FocusGroup>
      <p className="text-muted-foreground">
        Pressed <span data-testid="pressed">{pressed}</span>
      </p>
    </>
  )
}

function HintsPart() {
  return (
    <>
      <FocusGroup name="hinted" actions={{ menu: { does: 'More', run: () => {} } }} className="flex gap-4">
        <TvButton id="play" variant="primary" does="Play" actions={{ queue: { does: 'Add to Queue', run: () => {} } }}>
          Play
        </TvButton>
        <TvButton id="plain" variant="secondary">
          No Words of Its Own
        </TvButton>
        <TvButton
          id="steps"
          variant="secondary"
          does="Choose"
          actions={{ up: { does: 'Louder or Quieter', run: () => {} }, down: { does: 'Louder or Quieter', run: () => {} } }}
        >
          Volume
        </TvButton>
      </FocusGroup>
      <HintBar extra={<span className="text-muted-foreground">3 of 12</span>} />
    </>
  )
}

const meta: Meta = {
  title: 'TV/Screens',
  parameters: { layout: 'fullscreen' },
}

export default meta

export const Shell: StoryObj = { render: () => <ShellStory /> }
export const States: StoryObj = { render: () => <StatesStory /> }
export const Loading: StoryObj = bare('beside', LoadingPart)
export const Shelves: StoryObj = bare('paged-1', ShelvesPart)
export const Grid: StoryObj = bare('grid-1', GridPart)
export const Cards: StoryObj = bare('wide-full', CardsPart)
export const SmallCards: StoryObj = { render: () => <SmallStory /> }
export const Rows: StoryObj = bare('captions', RowsPart)
export const Buttons: StoryObj = bare('primary', ButtonsPart)
export const HintBars: StoryObj = { name: 'Hint Bar', ...bare('play', HintsPart) }
