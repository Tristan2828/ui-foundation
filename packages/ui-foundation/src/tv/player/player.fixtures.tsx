import type { Meta, StoryObj } from '@/fixtures/types'
import { useEffect, useState, type ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { FocusProvider, useFocusActions } from '../focus'
import { tvNotify, TvToaster } from '../overlays'
import { chapterStep, currentChapter, PLAYER_CONTROLS, PlayerChrome, SEEK_LONG_SECONDS, SEEK_SECONDS, SeekBar, useIdleChrome } from '.'

// The player's chrome (docs/plans/tv-kit.md "The Parts"), driven in
// e2e/tv-player.spec.ts at the couch density. Chrome: over a drawn picture,
// where A (Enter) pauses, but only reveals the chrome when it was hidden, a
// pause holds it, and left and right seek. Controls: the kit's whole set of
// player keys and buttons, and a toast above the chrome (Captions says one;
// e2e/tv-additions.spec.ts). Seek Bars: every part, and the
// edges (nothing loaded, hours, the end).

const CHAPTERS = [{ start: 0 }, { start: 300 }, { start: 600 }, { start: 900 }]
const SKIPPED = [{ start: 750, end: 840 }]
const DURATION = 1200

// What TvShell sets for a whole app.
function Couch({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement
    root.dataset.tv = ''
    return () => {
      delete root.dataset.tv
    }
  }, [])
  return children
}

// A bright picture, the hardest kind to read a title over.
function Still() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full" role="img" aria-label="Hills at noon">
      <rect width="1600" height="900" className="fill-heat-1" />
      <circle cx="1180" cy="240" r="110" className="fill-heat-2" />
      <path d="M0 620 L420 330 L820 640 L1160 420 L1600 700 V900 H0 Z" className="fill-heat-3" />
      <path d="M0 760 L500 560 L980 780 L1600 610 V900 H0 Z" className="fill-heat-4" />
    </svg>
  )
}

function UpNext() {
  return (
    <div className="flex w-fit items-center gap-4 rounded-lg border border-border bg-card p-3 text-card-foreground">
      <div className="h-16 w-28 rounded-md bg-muted" />
      <div>
        <p className="type-caption text-muted-foreground">Up next</p>
        <p className="type-label">Mending a Dry Stone Wall</p>
      </div>
    </div>
  )
}

function Player() {
  const [paused, setPaused] = useState(false)
  const [position, setPosition] = useState(450)
  const { visible, bump } = useIdleChrome({ hold: paused })
  const seekBy = (seconds: number) => () => setPosition((now) => Math.min(DURATION, Math.max(0, now + seconds)))
  useFocusActions({
    select: {
      does: paused ? 'Play' : 'Pause',
      run: () => {
        if (bump()) setPaused((now) => !now)
      },
    },
    left: { does: 'Seek', run: seekBy(-10) },
    right: { does: 'Seek', run: seekBy(10) },
  })
  return (
    <main className="fixed inset-0">
      <PlayerChrome
        visible={visible}
        title="A Walk Along the Harbour Wall"
        subtitle="Coast Paths · 20 minutes"
        back="Home"
        badge={<Badge variant="secondary">1.5×</Badge>}
        seek={{ position, duration: DURATION, buffered: 700, chapters: CHAPTERS, segments: SKIPPED }}
        note={paused ? 'Paused' : 'Skips one part'}
        upNext={<UpNext />}
      >
        <Still />
      </PlayerChrome>
    </main>
  )
}

const TITLED = [
  { start: 0, title: 'The Gate' },
  { start: 300, title: 'Low Tide' },
  { start: 600, title: 'The Steps' },
  { start: 900, title: 'Lamps On' },
]

function ControlledPlayer() {
  const [paused, setPaused] = useState(false)
  const [captions, setCaptions] = useState(false)
  const [position, setPosition] = useState(450)
  const { visible } = useIdleChrome({ hold: paused })
  const to = (seconds: number) => setPosition(Math.min(DURATION, Math.max(0, seconds)))
  const chapter = (direction: 'previous' | 'next') => () => to(chapterStep(position, TITLED, direction) ?? position)
  useFocusActions({
    playPause: { does: paused ? 'Play' : 'Pause', run: () => setPaused((now) => !now) },
    seekBack: { does: 'Seek', run: () => to(position - SEEK_SECONDS) },
    seekForward: { does: 'Seek', run: () => to(position + SEEK_SECONDS) },
    seekBackLong: { does: 'A Minute', run: () => to(position - SEEK_LONG_SECONDS) },
    seekForwardLong: { does: 'A Minute', run: () => to(position + SEEK_LONG_SECONDS) },
    chapterPrev: { does: 'Chapter', run: chapter('previous') },
    chapterNext: { does: 'Chapter', run: chapter('next') },
    captions: {
      does: 'Captions',
      run: () => {
        setCaptions(!captions)
        tvNotify(captions ? 'Captions off' : 'Captions on')
      },
    },
  })
  return (
    <main className="fixed inset-0">
      <PlayerChrome
        visible={visible}
        title="A Walk Along the Harbour Wall"
        subtitle={currentChapter(position, TITLED)?.title}
        seek={{ position, duration: DURATION, chapters: TITLED }}
        note={paused ? 'Paused' : 'Playing'}
        upNext={<UpNext />}
      >
        <Still />
      </PlayerChrome>
    </main>
  )
}

function ControlledApp() {
  const [router] = useState(() =>
    createMemoryRouter([
      {
        path: '*',
        element: (
          <FocusProvider controls={PLAYER_CONTROLS}>
            <ControlledPlayer />
            <TvToaster />
          </FocusProvider>
        ),
      },
    ]),
  )
  return <RouterProvider router={router} />
}

function InApp() {
  const [router] = useState(() =>
    createMemoryRouter([
      {
        path: '*',
        element: (
          <FocusProvider>
            <Player />
          </FocusProvider>
        ),
      },
    ]),
  )
  return <RouterProvider router={router} />
}

const BARS = [
  { name: 'Chapters and a segment', seek: { position: 450, duration: DURATION, buffered: 700, chapters: CHAPTERS, segments: SKIPPED } },
  { name: 'Not loaded', seek: { position: 0, duration: NaN } },
  { name: 'Hours, near the start', seek: { position: 65, duration: 7384, buffered: 900 } },
  { name: 'The end, past its segment', seek: { position: DURATION, duration: DURATION, chapters: CHAPTERS, segments: SKIPPED } },
]

const meta: Meta = {
  title: 'TV/Player',
  parameters: { layout: 'fullscreen' },
}

export default meta

export const Chrome: StoryObj = {
  render: () => (
    <Couch>
      <InApp />
    </Couch>
  ),
}

export const Controls: StoryObj = {
  render: () => (
    <Couch>
      <ControlledApp />
    </Couch>
  ),
}

export const SeekBars: StoryObj = {
  render: () => (
    <Couch>
      <div className="flex flex-col gap-10 p-6">
        {BARS.map(({ name, seek }) => (
          <section key={name} aria-label={name} className="flex flex-col gap-3">
            <h2 className="type-label text-muted-foreground">{name}</h2>
            <SeekBar {...seek} />
          </section>
        ))}
      </div>
    </Couch>
  ),
}
