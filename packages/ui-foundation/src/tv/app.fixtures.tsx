import type { Meta, StoryObj } from '@/fixtures/types'
import { use, useEffect, useEffectEvent, useLayoutEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { createHashRouter, Outlet, RouterProvider, useNavigate, useOutletContext, useParams } from 'react-router'
import type { Control } from '@/hooks/use-controls'
import {
  ActionMenu,
  CardGrid,
  chapterStep,
  currentChapter,
  FocusGroup,
  MediaCard,
  MediaRow,
  OnScreenKeyboard,
  PillTabs,
  PLAYER_CONTROLS,
  PlayerChrome,
  SEEK_LONG_SECONDS,
  SEEK_SECONDS,
  Shelf,
  TvButton,
  TvDialog,
  TvList,
  TvLoading,
  tvNotify,
  TvPage,
  TvRow,
  TvShell,
  TvTextField,
  TvToaster,
  useFocusRestore,
  useIdleChrome,
  type MenuItem,
  type PlayerAction,
  type TvSection,
} from '.'

// Evening: a whole couch app from the kit's exports alone, with made-up
// titles and drawn covers, walked in e2e/tv-app.spec.ts and driven on a real
// TV (docs/foundation/tv.md "Trying it on a TV"). On the hash router, since
// the shell's back is the browser's own.

type Action = PlayerAction | 'queue' | 'dismiss' | 'undo' | 'space' | 'submit'

// One button can be several actions: X is the queue on a card and the
// chapters in the player, Start a card's menu and the keyboard's Search.
// Only what is on screen takes one. The two for typing have no keys, which
// would be letters.
const CONTROLS: readonly Control<Action>[] = [
  { action: 'queue', keys: ['x'], buttons: ['west'] },
  { action: 'dismiss', keys: ['n'], buttons: ['north'] },
  { action: 'space', buttons: ['north'] },
  { action: 'submit', buttons: ['start'] },
  ...PLAYER_CONTROLS,
  { action: 'undo', keys: ['u'], buttons: ['select'] },
]

// What there is to watch ------------------------------------------------------

type Video = { id: string; title: string; source: string; seconds: number; fill: number }

const minutes = (m: number, s: number) => m * 60 + s
const VIDEOS: readonly Video[] = [
  { id: 'bread', title: 'A Year of Bread, Month by Month', source: 'Slow Kitchen', seconds: minutes(24, 10), fill: 0 },
  { id: 'maps', title: 'Maps That Lied on Purpose', source: 'Paper Trails', seconds: minutes(18, 42), fill: 1 },
  { id: 'piano', title: 'Restoring a Flooded Piano', source: 'Bench Notes', seconds: minutes(41, 5), fill: 2 },
  { id: 'quiet', title: 'The Quietest Room on Earth', source: 'Field Guide', seconds: minutes(12, 30), fill: 3 },
  { id: 'subtitles', title: 'How Subtitles Get Timed', source: 'Frame by Frame', seconds: minutes(9, 58), fill: 4 },
  { id: 'engines', title: 'Tiny Engines, Big Torque', source: 'Shop Class', seconds: minutes(27, 16), fill: 5 },
  { id: 'trains', title: 'Night Trains of the North', source: 'Paper Trails', seconds: minutes(33, 48), fill: 6 },
  { id: 'sharpening', title: 'Sharpening, Start to Finish', source: 'Shop Class', seconds: minutes(15, 21), fill: 7 },
  { id: 'hum', title: 'Why Bridges Hum', source: 'Field Guide', seconds: minutes(14, 2), fill: 1 },
  { id: 'synth', title: 'Rebuilding a 1970s Synth', source: 'Bench Notes', seconds: minutes(31, 40), fill: 2 },
  { id: 'town', title: 'The Bridge That Built a Town', source: 'Paper Trails', seconds: minutes(22, 51), fill: 0 },
  { id: 'guitar', title: 'Bridging a Guitar Neck Crack', source: 'Bench Notes', seconds: minutes(31, 10), fill: 3 },
]
const videoAt = (id: string | undefined) => VIDEOS.find((video) => video.id === id) ?? VIDEOS[0]

const SHOWS = ['Harbor Lights', 'Low Tide', 'Paper Cities', 'The Salt Works', 'North Road', 'Glass Hour', 'Quiet Engines', 'Night Ferry', 'Bridgewater Lane'].map(
  (title, i) => ({ id: `show-${i + 1}`, title, seasons: 1 + (i % 4), fill: (i + 2) % 8 }),
)

const clockOf = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
const ALL = VIDEOS.map(({ id }) => id)

type ListName = 'continue' | 'scheduled' | 'inbox' | 'queue' | 'history'
type Lists = Record<ListName, readonly string[]>
const LISTS: Lists = {
  continue: ['synth', 'hum', 'quiet', 'trains'],
  scheduled: ['engines', 'maps'],
  inbox: ALL,
  queue: ['bread', 'maps', 'piano', 'quiet', 'subtitles', 'engines', 'sharpening', 'town'],
  history: ['guitar', 'town', 'sharpening'],
}
const DONE_PART: Record<string, number> = { synth: 0.62, hum: 0.8, quiet: 0.44, trains: 0.3 }

const FILLS = ['bg-category-1', 'bg-category-2', 'bg-category-3', 'bg-category-4', 'bg-category-5', 'bg-category-6', 'bg-category-7', 'bg-category-8']
const Art = ({ fill }: { fill: number }) => (
  <span className={`absolute inset-0 block ${FILLS[fill]}`}>
    <span className="absolute inset-0 block bg-background/40" />
    <span className="absolute -right-6 -bottom-10 block size-40 rounded-full bg-background/20" />
  </span>
)

// The app ---------------------------------------------------------------------

type OnCard = { list: ListName; video: Video }
type Evening = {
  lists: Lists
  watched: readonly string[]
  clearHistory: () => void
  queue: (video: Video) => void
  dismiss: (card: OnCard) => void
  openMenu: (card: OnCard) => void
  /** Search's text, kept here so Back finds the results again: not in the URL, where each letter would be a new history entry. */
  search: string
  setSearch: (text: string) => void
}
const useEvening = () => useOutletContext<Evening>()

const FOOTER: readonly TvSection[] = [{ key: 'settings', label: 'Settings', to: '/settings' }]

// What a couch app's index.html sets.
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

// On a TV with only its own remote (`remote`): holding OK is a card's menu, and
// Back on Home's rail entry leaves, elsewhere it goes Home.
function App({ remote = false }: { remote?: boolean }) {
  useCouchDensity()
  const navigate = useNavigate()
  const [lists, setLists] = useState(LISTS)
  const [watched, setWatched] = useState<readonly string[]>([])
  const [menu, setMenu] = useState<OnCard | null>(null)
  const [search, setSearch] = useState('')

  const change = (list: ListName, to: (ids: readonly string[]) => readonly string[]) => setLists((now) => ({ ...now, [list]: to(now[list]) }))
  const drop = (list: ListName, id: string) => change(list, (ids) => ids.filter((other) => other !== id))

  const addTo = (list: ListName, video: Video, said: string) => {
    if (lists[list].includes(video.id)) return tvNotify(`Already in ${list === 'queue' ? 'Queue' : 'Scheduled'}`)
    change(list, (ids) => [...ids, video.id])
    tvNotify(said, { undo: () => drop(list, video.id) })
  }
  const queue = (video: Video) => addTo('queue', video, 'Added to Queue')
  const dismiss = ({ list, video }: OnCard) => {
    const at = lists[list].indexOf(video.id)
    drop(list, video.id)
    tvNotify(list === 'inbox' ? 'Not interested' : `Removed ${video.title}`, {
      undo: () => change(list, (ids) => [...ids.slice(0, at), video.id, ...ids.slice(at)]),
    })
  }

  const items = ({ list, video }: OnCard): MenuItem[] => [
    { key: 'play', label: 'Play', onSelect: () => navigate(`/play/${video.id}`) },
    { key: 'queue', label: 'Add to Queue', onSelect: () => queue(video) },
    {
      key: 'schedule',
      label: 'Schedule',
      value: 'Tonight',
      items: ['Tonight', 'Tomorrow', 'This Weekend'].map((day) => ({
        key: day,
        label: day,
        checked: day === 'Tonight',
        onSelect: () => addTo('scheduled', video, `Scheduled: ${day}`),
      })),
    },
    {
      key: 'watched',
      label: watched.includes(video.id) ? 'Mark Unwatched' : 'Mark Watched',
      onSelect: () => setWatched((ids) => (ids.includes(video.id) ? ids.filter((id) => id !== video.id) : [...ids, video.id])),
    },
    { key: 'remove', label: list === 'inbox' ? 'Not Interested' : 'Remove', tone: 'danger', onSelect: () => dismiss({ list, video }) },
  ]

  const evening: Evening = {
    lists,
    watched,
    clearHistory: () => setLists((now) => ({ ...now, history: [] })),
    queue,
    dismiss,
    openMenu: setMenu,
    search,
    setSearch,
  }
  const sections: readonly TvSection[] = [
    { key: 'home', label: 'Home', to: '/' },
    { key: 'videos', label: 'Videos', to: '/videos', count: lists.inbox.length },
    { key: 'shows', label: 'Shows', to: '/shows' },
    { key: 'search', label: 'Search', to: '/search' },
  ]
  const onRemote = {
    remote: true,
    holdSelect: 'menu' as const,
    onBackAtRail: (section: TvSection) => (section.key === 'home' ? tvNotify('Evening would close here') : void navigate('/')),
  }
  return (
    <TvShell brand={<span className="text-link">evening</span>} sections={sections} footer={FOOTER} controls={CONTROLS} {...(remote && onRemote)}>
      <Outlet context={evening} />
      <ActionMenu
        open={menu !== null}
        onClose={() => setMenu(null)}
        title={menu?.video.title ?? ''}
        meta={menu ? `${menu.video.source} · ${clockOf(menu.video.seconds)}` : undefined}
        items={menu ? items(menu) : []}
      />
      <TvToaster />
    </TvShell>
  )
}

function VideoCard({ list, video }: OnCard) {
  const navigate = useNavigate()
  const { watched, queue, dismiss, openMenu } = useEvening()
  const part = list === 'continue' ? DONE_PART[video.id] : undefined
  const seen = watched.includes(video.id)
  return (
    <MediaCard
      id={`${list}-${video.id}`}
      shape="landscape"
      art={<Art fill={video.fill} />}
      title={video.title}
      meta={part === undefined ? video.source : `${video.source} · ${Math.ceil((video.seconds * (1 - part)) / 60)} min left`}
      topLeft={seen ? 'Watched' : undefined}
      bottomRight={part === undefined ? clockOf(video.seconds) : undefined}
      progress={part}
      dimmed={seen}
      does="Play"
      onSelect={() => navigate(`/play/${video.id}`)}
      actions={{
        ...(list !== 'queue' && { queue: { does: 'Add to Queue', run: () => queue(video) } }),
        dismiss: { does: list === 'inbox' ? 'Not Interested' : 'Remove', run: () => dismiss({ list, video }) },
        menu: { does: 'More', run: () => openMenu({ list, video }) },
      }}
    />
  )
}

const cardsOf = (lists: Lists, list: ListName) => lists[list].map((id) => <VideoCard key={id} list={list} video={videoAt(id)} />)

function ShowCard({ show, from }: { show: (typeof SHOWS)[number]; from: string }) {
  return (
    <MediaCard
      id={`${from}-${show.id}`}
      shape="portrait"
      art={<Art fill={show.fill} />}
      title={show.title}
      meta={show.seasons === 1 ? '1 season' : `${show.seasons} seasons`}
      does="Open"
      onSelect={() => tvNotify(`${show.title} would open here`)}
    />
  )
}

// The pages ---------------------------------------------------------------------

function Home() {
  const navigate = useNavigate()
  const { lists } = useEvening()
  useFocusRestore({ ready: true, fallback: ['resume'] })
  return (
    <div className="flex flex-col gap-7">
      <section className="relative overflow-hidden rounded-xl bg-sidebar-accent px-14 py-11 text-sidebar-accent-foreground">
        <span aria-hidden className="absolute top-1/2 right-10 block size-96 -translate-y-1/2 rounded-full bg-primary/10" />
        <div className="relative">
          <p className="text-sm font-semibold tracking-widest text-link uppercase">Pick up where you left off</p>
          <h1 className="text-(length:--tv-page-title) leading-tight font-bold tracking-tight">Harbor Lights</h1>
          <p className="text-lg">Season 2 · Episode 4 · 31 minutes left</p>
          <FocusGroup name="resume-buttons" className="mt-5 flex flex-wrap gap-4">
            <TvButton id="resume" variant="primary" does="Resume" onSelect={() => navigate('/play/trains')}>
              Resume
            </TvButton>
            <TvButton id="start-over" variant="secondary" does="Start Over" onSelect={() => navigate('/play/trains')}>
              Start Over
            </TvButton>
          </FocusGroup>
        </div>
      </section>
      <Shelf name="continue" title="Continue" empty="Nothing half watched.">
        {cardsOf(lists, 'continue')}
      </Shelf>
      <Shelf name="scheduled" title="Scheduled" note="Tonight" empty="Nothing scheduled for tonight.">
        {cardsOf(lists, 'scheduled')}
      </Shelf>
      <Shelf name="queue" title="Queue" note="Videos" total={lists.queue.length} empty="The queue is empty.">
        {cardsOf(lists, 'queue')}
      </Shelf>
      <Shelf name="shows" title="Shows">
        {SHOWS.map((show) => (
          <ShowCard key={show.id} show={show} from="home" />
        ))}
      </Shelf>
    </div>
  )
}

type VideoTab = 'inbox' | 'queue' | 'history'

function Videos() {
  const { lists } = useEvening()
  const [tab, setTab] = useState<VideoTab>('inbox')
  const tabs = [
    { key: 'inbox', label: 'Inbox', count: lists.inbox.length },
    { key: 'queue', label: 'Queue', count: lists.queue.length },
    { key: 'history', label: 'History' },
  ]
  useFocusRestore({ ready: true, fallback: [`inbox-${lists.inbox[0]}`] })
  const cards = cardsOf(lists, tab)
  return (
    <TvPage title="Videos" tabs={<PillTabs name="video-tabs" tabs={tabs} value={tab} onChange={(key) => setTab(key as VideoTab)} />}>
      {tab === 'inbox' ? (
        <>
          <CardGrid name="today" title="Today" note={`${cards.slice(0, 8).length} new`} empty="Nothing new today.">
            {cards.slice(0, 8)}
          </CardGrid>
          <CardGrid name="earlier" title="Earlier">
            {cards.slice(8)}
          </CardGrid>
        </>
      ) : (
        <CardGrid name={tab} title={tab === 'queue' ? 'Up Next' : 'Watched'} empty="Nothing here now.">
          {cards}
        </CardGrid>
      )}
    </TvPage>
  )
}

function Shows() {
  useFocusRestore({ ready: true })
  return (
    <TvPage title="Shows">
      <CardGrid name="library" title="Library" minCard="12rem" total={SHOWS.length}>
        {SHOWS.map((show) => (
          <ShowCard key={show.id} show={show} from="library" />
        ))}
      </CardGrid>
    </TvPage>
  )
}

const KEYBOARD_START = 'search-keys:0:0'

function Results({ name, title, children }: { name: string; title: string; children: ReactNode[] }) {
  if (children.length === 0) return null
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-sm font-semibold tracking-widest text-link uppercase">{title}</h2>
      <TvList name={name}>{children}</TvList>
    </section>
  )
}

function Search() {
  const navigate = useNavigate()
  const { search: query, setSearch: setQuery } = useEvening()
  const asked = query.trim().toLowerCase()
  const has = ({ title }: { title: string }) => asked !== '' && title.toLowerCase().includes(asked)
  const videos = VIDEOS.filter(has)
  const shows = SHOWS.filter(has)
  const found = videos.length + shows.length
  const submit = () => tvNotify(found === 0 ? 'Nothing found' : `${found} found`)
  useFocusRestore({ ready: true, fallback: [KEYBOARD_START] })
  return (
    <TvPage title="Search">
      <div className="flex items-start gap-16">
        <div className="flex shrink-0 flex-col gap-6">
          <TvTextField id="query" label="Search" placeholder="Search titles" value={query} onChange={setQuery} onSubmit={submit} />
          <OnScreenKeyboard
            name="search-keys"
            layout="search"
            submitLabel="Search"
            spaceAction="space"
            submitAction="submit"
            value={query}
            onChange={setQuery}
            onSubmit={submit}
          />
        </div>
        <div className="flex min-w-0 grow flex-col gap-6">
          <Results name="video-results" title="Videos">
            {videos.map((video) => (
              <MediaRow
                key={video.id}
                id={`found-${video.id}`}
                shape="landscape"
                art={<Art fill={video.fill} />}
                title={video.title}
                meta={`${video.source} · ${clockOf(video.seconds)}`}
                does="Play"
                onSelect={() => navigate(`/play/${video.id}`)}
              />
            ))}
          </Results>
          <Results name="show-results" title="Shows">
            {shows.map((show) => (
              <MediaRow
                key={show.id}
                id={`found-${show.id}`}
                shape="portrait"
                art={<Art fill={show.fill} />}
                title={show.title}
                meta="In your library"
                does="Open"
                onSelect={() => tvNotify(`${show.title} would open here`)}
              />
            ))}
          </Results>
          {asked !== '' && found === 0 && <p className="text-muted-foreground">Nothing called that.</p>}
        </div>
      </div>
    </TvPage>
  )
}

const PARTS = ['Playback', 'Captions', 'About'] as const

function Settings() {
  const { lists, clearHistory } = useEvening()
  const [part, setPart] = useState<(typeof PARTS)[number]>('Playback')
  const [on, setOn] = useState<Record<string, boolean>>({ sharpen: true, skip: true, captions: false })
  const [asking, setAsking] = useState(false)
  useFocusRestore({ ready: true })
  const toggle = (id: string, title: string, description: string) => (
    <TvRow id={id} title={title} description={description} checked={on[id]} does="Change" onSelect={() => setOn((now) => ({ ...now, [id]: !now[id] }))} />
  )
  return (
    <TvPage title="Settings">
      <div className="grid grid-cols-[22rem_1fr] items-start gap-10">
        <TvList name="settings-parts" enter="current">
          {PARTS.map((title) => (
            <TvRow key={title} id={`part-${title}`} title={title} current={title === part} does="Open" onSelect={() => setPart(title)} />
          ))}
        </TvList>
        <FocusGroup name="settings-panel" backTo="settings-parts" className="flex flex-col gap-3">
          {part === 'Playback' && (
            <>
              <TvRow id="quality" title="Best Quality" description="The highest the TV can show" value="2160p" />
              {toggle('sharpen', 'Start Fast, Then Sharpen', 'Begins at 1080p for a quicker start')}
              {toggle('skip', 'Skip Sponsors', 'Shown in gray on the bar')}
              <TvRow
                id="clear"
                title="Clear Watch History"
                description={lists.history.length === 0 ? 'Nothing in it' : `${lists.history.length} videos`}
                tone="danger"
                does="Clear"
                onSelect={() => setAsking(true)}
              />
            </>
          )}
          {part === 'Captions' && toggle('captions', 'Captions', 'Shown whenever there are any')}
          {part === 'About' && <TvRow id="version" title="Evening" description="A couch app that plays nothing" value="1.0" />}
        </FocusGroup>
      </div>
      <TvDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Clear watch history?"
        actions={[
          {
            key: 'clear',
            label: 'Clear History',
            tone: 'danger',
            onSelect: () => {
              clearHistory()
              tvNotify('History cleared')
            },
          },
        ]}
      >
        Every video goes back to unwatched. This can’t be undone.
      </TvDialog>
    </TvPage>
  )
}

// Between two pages ---------------------------------------------------------------

// A page that isn't drawn until the spec says so (`page-ready` on the
// window): the address has changed by then, and the page left stays drawn.
// SlowApp makes the wait, so it hears a word sent before the page is asked for.
const untilReady = () => new Promise<void>((resolve) => window.addEventListener('page-ready', () => resolve(), { once: true }))

const SLOW_SHOWS = [
  { to: 'held', title: 'Held Back', meta: 'Its page is drawn late', fill: 2 },
  { to: 'loading', title: 'Still Loading', meta: 'Its page never loads', fill: 5 },
]

function SlowShows() {
  const navigate = useNavigate()
  useFocusRestore({ ready: true })
  return (
    <TvPage title="Shows">
      <CardGrid name="slow" title="Slow to Open" minCard="12rem">
        {[SHOWS[0], ...SLOW_SHOWS].map((show, i) => (
          <MediaCard
            key={show.title}
            id={`slow-${i}`}
            shape="portrait"
            art={<Art fill={show.fill} />}
            title={show.title}
            meta={'meta' in show ? show.meta : 'Its page opens at once'}
            does="Open"
            onSelect={() => navigate('to' in show ? `/shows/${show.to}` : '/shows/ready')}
          />
        ))}
      </CardGrid>
    </TvPage>
  )
}

function SlowShow({ ready = true }: { ready?: boolean }) {
  useFocusRestore({ ready, fallback: ['show-play'] })
  return (
    <TvPage title="One Show">
      {ready ? (
        <TvButton id="show-play" variant="primary" does="Play" onSelect={() => tvNotify('It would play here')}>
          Play
        </TvButton>
      ) : (
        <TvLoading shape="portrait" />
      )}
    </TvPage>
  )
}

function HeldShow({ ready }: { ready: Promise<void> }) {
  use(ready)
  return <SlowShow />
}

const SLOW_SECTIONS: readonly TvSection[] = [
  { key: 'home', label: 'Home', to: '/' },
  { key: 'shows', label: 'Shows', to: '/shows' },
]

function SlowHome() {
  useFocusRestore({ ready: true })
  return (
    <TvPage title="Home">
      <TvButton id="welcome" variant="primary" does="Press" onSelect={() => tvNotify('Pressed')}>
        Welcome
      </TvButton>
    </TvPage>
  )
}

const LATE: TvSection = { key: 'late', label: 'Late', to: '/late' }

function LatePage({ ready }: { ready: Promise<void> }) {
  use(ready)
  return (
    <TvPage title="Late">
      <TvLoading shape="portrait" />
    </TvPage>
  )
}

function SlowShell({ lateSection }: { lateSection: boolean }) {
  const [left, setLeft] = useState('evening')
  return (
    <TvShell
      brand={<span className="text-link">{left}</span>}
      sections={lateSection ? [...SLOW_SECTIONS, LATE] : SLOW_SECTIONS}
      onBackAtRail={lateSection ? ({ label }) => setLeft(`left ${label}`) : undefined}
    >
      <Outlet />
    </TvShell>
  )
}

function SlowApp({ lateSection = false }: { lateSection?: boolean }) {
  useCouchDensity()
  const [ready] = useState(untilReady)
  const [router] = useState(() =>
    createHashRouter([
      {
        element: <SlowShell lateSection={lateSection} />,
        children: [
          { path: '/', element: <SlowHome /> },
          { path: '/shows', element: <SlowShows /> },
          { path: '/shows/ready', element: <SlowShow /> },
          { path: '/late', element: <LatePage ready={ready} /> },
          { path: '/shows/held', element: <HeldShow ready={ready} /> },
          { path: '/shows/loading', element: <SlowShow ready={false} /> },
        ],
      },
    ]),
  )
  return <RouterProvider router={router} />
}

// The player ----------------------------------------------------------------------

const PARTS_OF_A_VIDEO = [
  { at: 0, title: 'Opening' },
  { at: 0.22, title: 'What Went Wrong' },
  { at: 0.47, title: 'The Long Middle' },
  { at: 0.81, title: 'Putting It Back' },
]
const SPEEDS = ['0.75×', '1×', '1.25×', '1.5×', '2×']
const QUALITIES = ['2160p', '1440p', '1080p']

function Player() {
  const navigate = useNavigate()
  const { lists } = useEvening()
  const video = videoAt(useParams().id)
  const duration = video.seconds
  const chapters = PARTS_OF_A_VIDEO.map(({ at, title }) => ({ start: Math.round(at * duration), title }))
  const [position, setPosition] = useState(Math.round(duration * 0.3))
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState('1×')
  const [quality, setQuality] = useState('2160p')
  const [captions, setCaptions] = useState(false)
  const [menu, setMenu] = useState<'chapters' | 'settings' | null>(null)
  const { visible } = useIdleChrome({ hold: paused || menu !== null })

  // Skipped by itself, until an Undo asks to see it.
  const [sponsorKept, setSponsorKept] = useState(false)
  const sponsor = { start: Math.round(duration * 0.72), end: Math.round(duration * 0.78) }
  const tick = useEffectEvent(() => {
    const next = Math.min(duration, position + 1)
    if (sponsorKept || next < sponsor.start || next >= sponsor.end) return setPosition(next)
    setPosition(sponsor.end)
    tvNotify('Skipped a sponsor', {
      undo: () => {
        setSponsorKept(true)
        setPosition(sponsor.start)
      },
    })
  })
  useEffect(() => {
    if (paused) return
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [paused])

  const seekBy = (seconds: number) => () => setPosition((now) => Math.min(duration, Math.max(0, now + seconds)))
  const chapter = (direction: 'previous' | 'next') => () => setPosition((now) => chapterStep(now, chapters, direction) ?? now)
  const actions: ComponentProps<typeof FocusGroup>['actions'] = {
    playPause: { does: paused ? 'Play' : 'Pause', run: () => setPaused((now) => !now) },
    seekBack: { does: '10 Seconds', run: seekBy(-SEEK_SECONDS) },
    seekForward: { does: '10 Seconds', run: seekBy(SEEK_SECONDS) },
    seekBackLong: { does: '1 Minute', run: seekBy(-SEEK_LONG_SECONDS) },
    seekForwardLong: { does: '1 Minute', run: seekBy(SEEK_LONG_SECONDS) },
    left: seekBy(-SEEK_SECONDS),
    right: seekBy(SEEK_SECONDS),
    up: chapter('next'),
    down: chapter('previous'),
    chapterPrev: chapter('previous'),
    chapterNext: chapter('next'),
    chapters: { does: 'Chapters', run: () => setMenu('chapters') },
    captions: {
      does: 'Captions',
      run: () => {
        setCaptions(!captions)
        tvNotify(captions ? 'Captions off' : 'Captions on')
      },
    },
    menu: { does: 'Speed and Quality', run: () => setMenu('settings') },
  }

  const now = currentChapter(position, chapters)
  const pick = (options: string[], chosen: string, set: (option: string) => void): MenuItem[] =>
    options.map((option) => ({ key: option, label: option, checked: option === chosen, onSelect: () => set(option) }))
  const next = videoAt(lists.queue.find((id) => id !== video.id))

  return (
    // Over the whole shell. Nothing in it takes focus: as a trap it hears every
    // action itself and keeps the rail behind it out of reach. The one thing it
    // lets in is a toast's Undo, for the sponsor it skipped.
    <FocusGroup name="player" trap toastUndo onClose={() => navigate(-1)} actions={actions} className="fixed inset-0">
      <PlayerChrome
        visible={visible}
        title={video.title}
        subtitle={now ? `${video.source} · ${now.title}` : video.source}
        back="Back"
        badge={<span className="rounded-md bg-card px-3 py-1 text-sm text-card-foreground">{`${quality} · ${speed}`}</span>}
        seek={{
          position,
          duration,
          buffered: Math.min(duration, position + 120),
          chapters,
          segments: [sponsor],
        }}
        note="Gray: a sponsor, skipped"
        upNext={
          <div className="ml-auto flex w-fit max-w-lg items-center gap-4 rounded-lg bg-card p-4 text-card-foreground">
            <span className="relative block aspect-video w-32 shrink-0 overflow-hidden rounded-md">
              <Art fill={next.fill} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-link">Up next in Queue</p>
              <p className="text-base font-medium">{next.title}</p>
            </div>
          </div>
        }
      >
        <span className="absolute inset-0 block bg-category-1">
          <span className="absolute inset-0 block bg-background/70" />
          <span className="absolute top-1/2 left-1/2 block size-[45rem] -translate-1/2 rounded-full bg-category-1/30" />
        </span>
      </PlayerChrome>
      <ActionMenu
        open={menu === 'chapters'}
        onClose={() => setMenu(null)}
        title="Chapters"
        items={chapters.map(({ start, title }) => ({
          key: String(start),
          label: title,
          value: clockOf(start),
          checked: start === now?.start,
          onSelect: () => setPosition(start),
        }))}
      />
      <ActionMenu
        open={menu === 'settings'}
        onClose={() => setMenu(null)}
        title="Playback"
        items={[
          { key: 'speed', label: 'Speed', value: speed, items: pick(SPEEDS, speed, setSpeed) },
          { key: 'quality', label: 'Quality', value: quality, items: pick(QUALITIES, quality, setQuality) },
        ]}
      />
    </FocusGroup>
  )
}

function EveningApp({ remote }: { remote?: boolean }) {
  const [router] = useState(() =>
    createHashRouter([
      {
        element: <App remote={remote} />,
        children: [
          { path: '/', element: <Home /> },
          { path: '/videos', element: <Videos /> },
          { path: '/shows', element: <Shows /> },
          { path: '/search', element: <Search /> },
          { path: '/settings', element: <Settings /> },
          { path: '/play/:id', element: <Player /> },
        ],
      },
    ]),
  )
  return <RouterProvider router={router} />
}

const meta: Meta = {
  title: 'TV/App',
  parameters: { layout: 'fullscreen' },
}

export default meta

export const Evening: StoryObj = { render: () => <EveningApp /> }

/** The same app on a TV with only its own remote. */
export const Remote: StoryObj = { render: () => <EveningApp remote /> }

/** Pages slow to open, for what Back does between two of them. */
export const SlowPages: StoryObj = { render: () => <SlowApp /> }

/** The same with a section slow to open, saying where Back was pressed in the rail. */
export const SlowSection: StoryObj = { render: () => <SlowApp lateSection /> }
