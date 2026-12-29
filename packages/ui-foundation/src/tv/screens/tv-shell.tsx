import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { cn } from 'cn'
import type { Control } from '@/hooks/use-controls'
import { Focusable, FocusGroup, FocusProvider } from '../focus'
import { useFocusContext } from '../focus/focus-context'
import { HintBar } from './hint-bar'
import { isSectionPage, sectionAt, type TvSection } from './sections'

// A couch app's frame: the rail of sections, the page beside it and the hint
// bar under that. A on a section opens it and puts focus in its page. Back
// goes up a page, then from a section's own page to the rail, and there
// only tells the app (`onBackAtRail`). The content's sides are padded here, so a page needs no
// padding of its own and a Shelf can run through it.

const NO_SECTIONS: readonly TvSection[] = []
const CONTENT = 'content'
const railKey = (section: TvSection) => `rail:${section.key}`

type TvShellProps<A extends string> = {
  brand: ReactNode
  sections: readonly TvSection[]
  /** Sections at the rail's foot, such as Settings. */
  footer?: readonly TvSection[]
  /** The time, at the rail's foot. Default true. */
  clock?: boolean
  /** The app's own actions, after the directions, `select` and `back`. */
  controls?: readonly Control<A>[]
  /** The letters on every pad glyph. Default `xbox`. */
  letters?: 'xbox' | 'nintendo'
  /** The app is on a TV with its own remote, whose buttons come as keys: hints name them, and typing is on the on-screen keyboard. Default false. */
  remote?: boolean
  /** The app's action that holding Enter or the pad's bottom button for half a second runs (`menu`), wherever it is taken. There a short press acts on the release. */
  holdSelect?: NoInfer<A>
  /** Back was pressed in the rail, with nowhere left to go: the section the page is in. Default: nothing. */
  onBackAtRail?: (section: TvSection) => void
  children: ReactNode
}

/** The frame every screen of a couch app is in, and its FocusProvider. Inside the Router. */
export function TvShell<A extends string>({ controls, letters, remote, holdSelect, ...frame }: TvShellProps<A>) {
  // The frame is below the provider, whose focus its back needs.
  const back = useRef<() => void>(() => {})
  const onBack = useCallback(() => back.current(), [])
  return (
    <FocusProvider controls={controls} letters={letters} remote={remote} holdSelect={holdSelect} onBack={onBack}>
      <Frame {...frame} backRef={back} />
    </FocusProvider>
  )
}

type FrameProps = Omit<TvShellProps<string>, 'controls' | 'letters' | 'remote' | 'holdSelect'> & { backRef: RefObject<() => void> }

function Frame({ brand, sections, footer = NO_SECTIONS, clock = true, onBackAtRail, backRef, children }: FrameProps) {
  const { engine } = useFocusContext()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const rail = useRef<HTMLElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const opening = useRef<string | null>(null)
  const current = sectionAt([...sections, ...footer], pathname)

  const open = (section: TvSection) => {
    if (isSectionPage(section, pathname)) {
      engine.request([], { group: CONTENT })
      return
    }
    opening.current = section.key
    void navigate(section.to)
  }

  useLayoutEffect(() => {
    backRef.current = () => {
      if (rail.current?.contains(engine.focusedElement())) {
        // A back that waited for this page was pressed on the one before it.
        if (current && !engine.backWaited()) onBackAtRail?.(current)
        return
      }
      if (current && isSectionPage(current, pathname)) engine.focus(railKey(current))
      // React Router keeps each entry's place in `history.state`: 0 is where the app was opened.
      else if (((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0) void navigate(-1)
      else if (current) open(current)
    }
  })

  const railItem = (section: TvSection, className?: string) => (
    <RailItem key={section.key} section={section} current={section === current} onSelect={() => open(section)} className={className} />
  )

  return (
    <div className="fixed inset-0 flex bg-background text-foreground">
      <BeforePage contentRef={content} openingRef={opening} current={current?.key} />
      <nav ref={rail} aria-label="Sections" className="flex w-(--tv-rail-width) shrink-0 flex-col gap-6 bg-sidebar py-8 text-sidebar-foreground">
        <div className="shrink-0 px-10 text-4xl font-bold">{brand}</div>
        <FocusGroup name="rail" enter="current" className="flex min-h-0 grow flex-col gap-2 overflow-y-auto px-5 py-2 [scrollbar-width:none]">
          {sections.map((section) => railItem(section))}
          {footer.map((section, index) => railItem(section, index === 0 ? 'mt-auto' : undefined))}
        </FocusGroup>
        {clock && <Clock />}
      </nav>
      <div className="flex min-w-0 grow flex-col">
        <main className="flex min-h-0 grow">
          <FocusGroup
            ref={content}
            name={CONTENT}
            className="min-w-0 grow overflow-x-hidden overflow-y-auto px-(--tv-page-pad) pt-10 pb-24 [scrollbar-width:none]"
          >
            {children}
          </FocusGroup>
        </main>
        <footer className="flex h-(--tv-hint-height) shrink-0 items-center px-(--tv-page-pad)">
          <HintBar />
        </footer>
      </div>
      <AfterPage contentRef={content} openingRef={opening} current={current?.key} />
    </div>
  )
}

const hasItem = (content: HTMLElement | null) => content?.querySelector('[data-focus-item]') != null

type PageProps = {
  contentRef: RefObject<HTMLElement | null>
  /** The section A was pressed on, until its page is here. */
  openingRef: RefObject<string | null>
  /** The section the page is in. */
  current: string | undefined
}

// Drawn before the page, so its effects run before the page's own. An empty
// page is asked for its first item here: a page that restores its own focus
// (useFocusRestore) then replaces the request with its own.
function BeforePage({ contentRef, openingRef, current }: PageProps) {
  const { engine } = useFocusContext()
  const { key, pathname } = useLocation()
  useLayoutEffect(() => {
    document.documentElement.dataset.tv = ''
    return () => {
      delete document.documentElement.dataset.tv
    }
  }, [])
  useLayoutEffect(() => {
    contentRef.current?.scrollTo(0, 0)
  }, [contentRef, pathname])
  useLayoutEffect(() => {
    if (openingRef.current !== null && openingRef.current === current && !hasItem(contentRef.current)) engine.request([], { group: CONTENT })
  }, [engine, contentRef, openingRef, current, key])
  return null
}

// Drawn after the page: one that is already there and hasn't taken focus is
// entered here.
function AfterPage({ contentRef, openingRef, current }: PageProps) {
  const { engine } = useFocusContext()
  const { key } = useLocation()
  useLayoutEffect(() => {
    const arrived = openingRef.current !== null && openingRef.current === current
    openingRef.current = null
    if (arrived && hasItem(contentRef.current) && !contentRef.current?.contains(engine.focusedElement())) engine.request([], { group: CONTENT })
  }, [engine, contentRef, openingRef, current, key])
  return null
}

function RailItem({ section, current, onSelect, className }: { section: TvSection; current: boolean; onSelect: () => void; className?: string }) {
  return (
    <Focusable
      id={railKey(section)}
      does="Open"
      current={current}
      onSelect={onSelect}
      aria-current={current ? 'page' : undefined}
      className={cn(
        'flex shrink-0 items-center justify-between gap-3 rounded-lg border-l-[0.375rem] py-2.5 pr-3.5 pl-4 text-left text-xl',
        current ? 'border-primary bg-sidebar-accent font-semibold text-sidebar-accent-foreground' : 'border-transparent font-medium text-muted-foreground',
        'input-mouse:hover:bg-sidebar-accent input-mouse:hover:text-sidebar-accent-foreground',
        className,
      )}
    >
      <span className="truncate">{section.label}</span>
      {section.count !== undefined && <span className="text-base text-link tabular-nums">{section.count}</span>}
    </Focusable>
  )
}

const MINUTE = 60_000

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), MINUTE - (now.getTime() % MINUTE))
    return () => clearTimeout(timer)
  }, [now])
  return (
    <time className="shrink-0 px-10 text-base text-muted-foreground tabular-nums">
      {new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(now)}
    </time>
  )
}
