import type { Meta, StoryObj } from '@/fixtures/types'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { ChevronLeftIcon, ChevronRightIcon, FastForwardIcon, PauseIcon, PlayIcon, RotateCcwIcon, Volume2Icon, VolumeXIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { useMuted } from '@/hooks/use-muted'
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion'
import { useSessionClock, type SessionClock } from '@/hooks/use-session-clock'
import { cancelCues, chime, onCuesRecovered, say, sequence, unlockAudio } from '@/lib/audio-cues'
import { SessionStage, SessionStageTime, SessionView, sessionStageLit, sessionStageMain, sessionStageQuiet } from './session-view'

// A timed screen as an app builds one (docs/foundation/timed-screens.md):
// SessionView over the page, a one-minute useSessionClock, a chime on
// start and a closing pair and a spoken line on done, a remembered mute,
// and a breathing circle that becomes a still one under reduced motion.
// For a background tab: the closing pair is booked ahead on the
// audio clock when the run starts, resumes or skips, and taken back on
// pause or close; Skip seeks the clock; the tab's title counts down.
// Opened on load so axe sees it (e2e/fixtures-visual.spec.ts), and driven
// through its states in e2e/session-view.spec.ts. DarkStage is the same run
// on the dark stage: the view dark whatever the theme, a SessionStage
// glowing in the run's tone (success while it counts), the time lit in it,
// the controls quiet outlines. The wake lock follows the run
// (`keepAwake={running}`). The stage fits its height (`fit`): the circle and
// the gaps follow its shorter side (the circle no more than a share of its
// height), and the time gives way last. Reader is a reader on the dark
// stage, its header stepping aside (`chrome="auto"`).
const LENGTH = 60_000

function remaining(elapsed: number): string {
  const seconds = Math.ceil((LENGTH - elapsed) / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function TimerScreen({
  clock,
  muted,
  setMuted,
  primary,
  stage,
}: {
  clock: SessionClock
  muted: boolean
  setMuted: (muted: boolean) => void
  primary: RefObject<HTMLButtonElement | null>
  stage: boolean
}) {
  const reducedMotion = usePrefersReducedMotion()

  const start = () => {
    // From the click: browsers allow sound only after one.
    unlockAudio()
    clock.start()
    if (!muted) chime()
  }
  // Ten seconds on: the booked closing pair follows (TimerSession rebooks).
  const skip = () => clock.seek(clock.elapsed + 10_000)

  const breath = (Math.sin((clock.elapsed / 4000) * Math.PI * 2) + 1) / 2
  const counting = clock.status === 'running' && !clock.paused
  const status = clock.status === 'done' ? 'Done' : clock.status === 'idle' ? 'Ready' : clock.paused ? 'Paused' : 'Running'

  const quiet = stage ? sessionStageQuiet : undefined
  // On the stage the main control is an outline too, only brighter.
  const main = stage ? sessionStageMain : undefined

  // The gaps are the column's, not the stage's: the stage's units (`cqmin`)
  // are for what's inside it.
  return (
    <SessionStage tone={stage && counting ? 'success' : 'neutral'} glow={stage} align="center" fit>
      <div className="flex min-h-0 w-full flex-col items-center gap-[min(2rem,9cqmin)]">
        <div
          data-motion={reducedMotion ? 'reduced' : 'full'}
          aria-hidden
          className={cn(
            'size-[min(10rem,45cqmin,30cqb)] shrink-0 rounded-full bg-primary/15 ring-2 ring-primary',
            reducedMotion && 'transition-opacity duration-1000',
          )}
          style={reducedMotion ? { opacity: counting ? 1 : 0.5 } : { transform: `scale(${0.75 + breath * 0.25})` }}
        />
        <SessionStageTime
          size="max(3.75rem,16cqmin)"
          role="timer"
          aria-label="Time left"
          className={cn('font-semibold tabular-nums', stage && sessionStageLit)}
        >
          {remaining(clock.elapsed)}
        </SessionStageTime>
        <p role="status" className="shrink-0 type-label text-muted-foreground">
          {status}
        </p>
        <div className="flex shrink-0 gap-2">
          {clock.status === 'running' ? (
            <>
              <Button ref={primary} size="lg" variant={stage ? 'outline' : 'default'} className={main} onClick={clock.paused ? clock.resume : clock.pause}>
                {clock.paused ? <PlayIcon /> : <PauseIcon />}
                {clock.paused ? 'Resume' : 'Pause'}
              </Button>
              <Button size="lg" variant="outline" className={quiet} onClick={skip}>
                <FastForwardIcon />
                Skip 10 s
              </Button>
            </>
          ) : (
            <Button ref={primary} size="lg" variant={stage ? 'outline' : 'default'} className={main} onClick={start}>
              {clock.status === 'done' ? <RotateCcwIcon /> : <PlayIcon />}
              {clock.status === 'done' ? 'Start again' : 'Start'}
            </Button>
          )}
          <Button size="lg" variant="outline" className={quiet} aria-pressed={muted} onClick={() => setMuted(!muted)}>
            {muted ? <VolumeXIcon /> : <Volume2Icon />}
            Mute
          </Button>
        </div>
      </div>
    </SessionStage>
  )
}

// The clock lives above the view, so closing it holds the time
// (`running: open`) rather than losing it, and reopening carries on.
function TimerSession({ dark = false }: { dark?: boolean }) {
  const [open, setOpen] = useState(true)
  const clock = useSessionClock({ running: open, endsAt: LENGTH })
  const [muted, setMuted] = useMuted('ui-foundation:stories:session-muted')
  const primary = useRef<HTMLButtonElement>(null)

  // The closing pair, booked ahead on the audio clock while time counts,
  // so it strikes on time in a background tab: from the run's plan (the
  // end, LENGTH from the start) and the clock's position, whenever counting
  // starts or the run moves, and taken back whenever it stops. Done takes
  // nothing back: the pair is striking then.
  const book = (from: number) => {
    cancelCues()
    if (!muted) sequence([{ pitch: 660 }, { pitch: 880 }], { at: Date.now() + LENGTH - from })
  }
  const counting = clock.status === 'running' && !clock.paused
  const timed: SessionClock = {
    ...clock,
    start: () => {
      clock.start()
      book(0)
    },
    pause: () => {
      clock.pause()
      cancelCues()
    },
    resume: () => {
      clock.resume()
      book(clock.elapsed)
    },
    seek: (ms) => {
      clock.seek(ms)
      book(Math.min(ms, LENGTH))
    },
  }
  const changeOpen = (next: boolean) => {
    setOpen(next)
    if (!next) cancelCues()
    else if (counting) book(clock.elapsed)
  }
  const changeMuted = (next: boolean) => {
    setMuted(next)
    if (next) cancelCues()
    else if (counting && open) sequence([{ pitch: 660 }, { pitch: 880 }], { at: Date.now() + LENGTH - clock.elapsed })
  }

  // After an interruption (a call, the lock screen on iOS) the audio clock
  // stood still and the package has taken back every booking: book the pair
  // again from where the run is now. The callback reads the latest state
  // through a ref, so one subscription serves the whole mount.
  const rebook = useRef(() => {})
  useEffect(() => {
    rebook.current = () => {
      if (counting && open) book(clock.elapsed)
    }
  })
  useEffect(() => onCuesRecovered(() => rebook.current()), [])

  // Speech can't be booked: the spoken line comes when the clock (ticking
  // slowly in a background tab) reaches done.
  const previous = useRef(clock.status)
  useEffect(() => {
    if (previous.current !== 'done' && clock.status === 'done' && !muted) say('Done')
    previous.current = clock.status
  }, [clock.status, muted])

  // The tab's title counts down while the run is on, hidden tab included.
  const title = clock.status === 'running' ? `${remaining(clock.elapsed)} · Morning stretch` : 'Morning stretch'
  useEffect(() => {
    document.title = title
  }, [title])
  return (
    <div className="flex flex-col items-start gap-2">
      <p>{open ? 'Session open' : 'Session closed'}</p>
      <Button onClick={() => changeOpen(true)}>Open the Session</Button>
      <SessionView
        open={open}
        onOpenChange={changeOpen}
        title="Morning stretch"
        keepAwake={clock.status === 'running'}
        fullscreenControl
        initialFocus={primary}
        dark={dark}
      >
        <TimerScreen clock={timed} muted={muted} setMuted={changeMuted} primary={primary} stage={dark} />
      </SessionView>
    </div>
  )
}

// A reader: only the page shows until the pointer moves, the screen is
// tapped or a key is pressed, then the title and Close come back for a
// moment.
const PAGES = 24

function ReaderSession() {
  const [open, setOpen] = useState(true)
  const [page, setPage] = useState(1)
  const turn = (by: number) => setPage((current) => Math.min(Math.max(current + by, 1), PAGES))
  return (
    <div className="flex flex-col items-start gap-2">
      <Button onClick={() => setOpen(true)}>Open the Reader</Button>
      <SessionView
        open={open}
        onOpenChange={setOpen}
        title="The Lighthouse Keeper"
        chrome="auto"
        dark
        align="center"
        fullscreenControl
      >
        <div className="flex flex-col items-center gap-4">
          <figure className="flex aspect-[2/3] h-[70vh] max-w-full flex-col items-center justify-center gap-2 rounded-md border bg-card text-card-foreground">
            <span className="type-section-title">Page {page}</span>
            <figcaption className="text-muted-foreground">of {PAGES}</figcaption>
          </figure>
          <div className="flex gap-2">
            <Button variant="outline" className={sessionStageQuiet} onClick={() => turn(-1)} disabled={page === 1}>
              <ChevronLeftIcon />
              Previous Page
            </Button>
            <Button variant="outline" className={sessionStageQuiet} onClick={() => turn(1)} disabled={page === PAGES}>
              Next Page
              <ChevronRightIcon />
            </Button>
          </div>
        </div>
      </SessionView>
    </div>
  )
}

const meta: Meta = {
  title: 'app/SessionView',
  parameters: { controls: { disable: true } },
}

export default meta

export const Timer: StoryObj = {
  render: () => <TimerSession />,
}

export const DarkStage: StoryObj = {
  render: () => <TimerSession dark />,
}

export const Reader: StoryObj = {
  render: () => <ReaderSession />,
}
