// A guide page: one page, in reading order, where an app says what it is
// for, how to start and what each screen does (design-language.md "A
// guide page"). The app owns the words, the pictures and the route; this
// owns the look:
//
// - the title (the page's h1) and one short intro;
// - `start`, a few numbered steps, each a link to the screen it names;
// - `groups` of sections, each an h2 with its address (`id`), the screen's
//   nav icon, a picture that opens full screen, the app's own words and a
//   link to the real screen. A group's label is a small label over its
//   sections, not a heading, so the outline is h1 then h2 with no level
//   skipped;
// - On This Page: the sections as a contents list in its own named
//   landmark, beside the text from 48rem of the page's own width (sticky,
//   the section in view marked) and folded above it below that.
//
// An address with a section's id (`/guide#spin-the-wheel`) lands on it
// once the page has drawn, and a contents link moves the address (a new
// history entry, so Back goes to where you were). Pictures keep their
// space while they load (their `width` and `height`), load lazily, and
// show the phone's picture below 48rem of the window when there is one.
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRightIcon, ChevronDownIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { cn } from 'cn'
import { buttonVariants } from '@/components/ui/button'
import { guideSeenKey } from '@/hooks/use-guide-first-visit'
import { useIsPhone } from '@/hooks/use-is-phone'
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion'
import { useRememberedFlag } from '@/hooks/use-remembered-flag'
import type { IconComponent } from './icon-component'
import { ImageViewer } from './image-viewer'
import { PROSE } from './prose-look'

/** One opening step: what to do, one line about it, and the screen it opens. */
export type GuideStep = {
  title: string
  text: ReactNode
  /** The screen the step names, in the app ('/lists/new'). */
  to: string
}

/** A section's picture: a screenshot of the screen it explains. */
export type GuidePicture = {
  src: string
  /** What it shows, for a screen reader and the full-screen viewer. */
  alt: string
  /** The picture's own size, in pixels: the space it keeps while it loads. */
  width: number
  height: number
  /** The phone's picture, shown below 48rem of the window. */
  phoneSrc?: string
  /** The phone picture's own size, when it has another shape than `src`'s. */
  phoneWidth?: number
  phoneHeight?: number
}

/** One screen, or one thing to know: a section of the guide. */
export type GuideSection = {
  /** The section's address: `/guide#<id>` lands on it. Unique on the page. */
  id: string
  /** Its h2, and its entry in On This Page. */
  title: string
  /** The screen's own nav icon, before the title. */
  icon?: IconComponent
  picture?: GuidePicture
  /** The way to the real screen, after the words ("Open Spin the Wheel"). */
  to?: { href: string; label: string }
  /** The app's words: plain `<p>`, `<ul>`, `<ol>`, `<table>`, `<strong>` and links, or a `<Markdown appLinks>`. */
  children: ReactNode
}

/** Sections under one small label ("Your Lists", "Settings"). */
export type GuideGroup = {
  label: string
  sections: readonly GuideSection[]
}

export type GuidePageProps = {
  /** The page's h1 ("How Picker Works"). */
  title: string
  /** One short paragraph: what the app is for. */
  intro: ReactNode
  /** The opening steps, three to five; none draws no block. */
  start?: readonly GuideStep[]
  /** The steps' heading. Defaults to "Start Here". */
  startTitle?: string
  /** The steps' address. Defaults to `start-here`. */
  startId?: string
  groups: readonly GuideGroup[]
  /** The contents list's name and heading. Defaults to "On This Page". */
  contentsTitle?: string
  /**
   * The viewer's name, over a picture opened full screen. Defaults to
   * "Pictures", after the page's title.
   */
  picturesTitle?: string
  /**
   * The app's key (`useGuideFirstVisit`'s): opening the page marks the
   * guide seen on this device, so `GuidePointer` stops showing.
   */
  seenKey?: string
  className?: string
}

// The top of a section, once landed on: clear of the page's top edge.
const LANDING = 'scroll-mt-4'
// A section whose top has passed this line (from the viewport's top) is
// the one you're reading.
const READING_LINE_PX = 96
// The phone's width, as the window's (useIsPhone): the phone's picture below it.
const PHONE_MEDIA = '(max-width: 767px)'

// The guide's own words: the app writes plain elements and they read as
// the package's text. Only direct children and unstyled descendants, so a
// <Markdown> passed in keeps its own look.
const GUIDE_TEXT = cn(
  'flex flex-col gap-3 type-body text-foreground',
  '[&>ul]:list-disc [&>ul]:pl-5 [&>ol]:list-decimal [&>ol]:pl-5 [&>ul>li+li]:mt-1 [&>ol>li+li]:mt-1',
  '[&_strong]:font-semibold',
  '[&_a:not([class])]:text-link [&_a:not([class])]:underline [&_a:not([class])]:decoration-link/40 [&_a:not([class])]:underline-offset-4 [&_a:not([class]):hover]:decoration-link',
  '[&>table]:w-full [&>table]:border-collapse',
  '[&>table_th]:border-b [&>table_th]:border-border [&>table_th]:py-1.5 [&>table_th]:pr-4 [&>table_th]:text-left [&>table_th]:align-bottom [&>table_th]:type-label',
  '[&>table_td]:border-b [&>table_td]:border-border [&>table_td]:py-1.5 [&>table_td]:pr-4 [&>table_td]:align-top',
)

const ENTRY = cn(
  'flex rounded-md px-2.5 py-1 type-body text-foreground outline-none',
  'focus-visible:ring-3 focus-visible:ring-ring/50',
  '@max-[48rem]/guide:min-h-10 @max-[48rem]/guide:items-center',
)
const CURRENT_ENTRY = 'bg-primary/15 shadow-[inset_3px_0_0_0_var(--primary)]'

type Entry = { id: string; title: string }

// The section an address's hash names; nothing for one that isn't
// decodable (a stray percent sign).
function sectionName(hash: string): string {
  try {
    return decodeURIComponent(hash.replace(/^#/, ''))
  } catch {
    return ''
  }
}

/**
 * The guide page, inside a router: `title` and `intro`, the `start` steps,
 * then each group's sections, with On This Page beside them (or folded
 * above them, in a box under 48rem).
 */
export function GuidePage({
  title,
  intro,
  start,
  startTitle = 'Start Here',
  startId = 'start-here',
  groups,
  contentsTitle = 'On This Page',
  picturesTitle = 'Pictures',
  seenKey,
  className,
}: GuidePageProps) {
  const id = useId()
  const location = useLocation()
  const reducedMotion = usePrefersReducedMotion()
  const isPhone = useIsPhone()
  const hasStart = !!start?.length
  const sections = groups.flatMap((group) => group.sections)
  const entries: Entry[] = [...(hasStart ? [{ id: startId, title: startTitle }] : []), ...sections]
  const ids = entries.map((entry) => entry.id).join('\n')

  const [current, setCurrent] = useState<string | undefined>(entries[0]?.id)
  const [contentsOpen, setContentsOpen] = useState(false)
  const [shown, setShown] = useState<number | null>(null)
  // The section an address named last: marked while the page can't scroll
  // it up to the reading line (a short one at the page's end).
  const target = useRef<string | undefined>(undefined)
  const firstJump = useRef(true)

  const [, setSeen] = useRememberedFlag(seenKey === undefined ? undefined : guideSeenKey(seenKey))
  useEffect(() => {
    if (seenKey !== undefined) setSeen(true)
  }, [seenKey, setSeen])

  // Land on the section the address names: on the first load once the
  // page has drawn, and after each move of the address (a contents link,
  // Back). Smooth after the first, unless motion is reduced.
  useEffect(() => {
    const name = sectionName(location.hash)
    const instant = firstJump.current || reducedMotion
    firstJump.current = false
    if (!name || !ids.split('\n').includes(name)) return
    const frame = requestAnimationFrame(() => {
      const section = document.getElementById(name)
      if (!section) return
      target.current = name
      setCurrent(name)
      section.scrollIntoView({ block: 'start', behavior: instant ? 'instant' : 'smooth' })
      // Focus follows, as an in-page link's does, without a second scroll.
      section.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [location.hash, location.key, ids, reducedMotion])

  // The section in view: the last whose top has passed the reading line;
  // at the page's foot, where the last ones can't reach it, the one the
  // address named (if it's on screen) or the last.
  useEffect(() => {
    const list = ids.split('\n').filter(Boolean)
    if (!list.length) return
    let frame = 0
    const measure = () => {
      frame = 0
      const tops = list.map((name) => document.getElementById(name)?.getBoundingClientRect().top ?? Infinity)
      const scroller = document.scrollingElement ?? document.documentElement
      const atFoot = window.innerHeight + window.scrollY >= scroller.scrollHeight - 2 && window.scrollY > 0
      let next = list[0]
      tops.forEach((top, index) => {
        if (top <= READING_LINE_PX) next = list[index]
      })
      if (atFoot) {
        const at = target.current ? list.indexOf(target.current) : -1
        next = at !== -1 && tops[at] < window.innerHeight ? list[at] : list[list.length - 1]
      }
      setCurrent(next)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    // A wheel or a key takes over from the address's section.
    const onUser = () => {
      target.current = undefined
    }
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    window.addEventListener('resize', onScroll, { passive: true })
    window.addEventListener('wheel', onUser, { passive: true })
    window.addEventListener('touchmove', onUser, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true })
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('wheel', onUser)
      window.removeEventListener('touchmove', onUser)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [ids])

  const pictured = sections.filter((section) => section.picture)
  const images = pictured.map((section) => ({
    src: isPhone && section.picture!.phoneSrc ? section.picture!.phoneSrc : section.picture!.src,
    alt: section.picture!.alt,
    caption: <span className="font-semibold">{section.title}</span>,
  }))

  const contentsId = `${id}-contents`
  const contentsListId = `${id}-contents-list`
  const contentsLink = (entry: Entry) => (
    <li key={entry.id}>
      <Link
        to={`#${entry.id}`}
        preventScrollReset
        data-slot="guide-contents-entry"
        aria-current={entry.id === current ? 'location' : undefined}
        onClick={() => setContentsOpen(false)}
        className={cn(ENTRY, entry.id === current ? CURRENT_ENTRY : 'hover:bg-muted')}
      >
        {entry.title}
      </Link>
    </li>
  )

  return (
    <div data-slot="guide-page" className={cn('@container/guide w-full min-w-0', className)}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 @min-[48rem]/guide:grid-cols-[minmax(0,42rem)_--spacing(56)] @min-[48rem]/guide:gap-10">
        <header className="flex flex-col gap-2 @min-[48rem]/guide:col-start-1">
          <h1 className="type-page-title text-foreground">{title}</h1>
          <p className="type-body text-muted-foreground">{intro}</p>
        </header>

        <nav
          data-slot="guide-contents"
          aria-labelledby={contentsId}
          className={cn(
            'rounded-lg border border-border p-2',
            '@min-[48rem]/guide:sticky @min-[48rem]/guide:top-4 @min-[48rem]/guide:col-start-2 @min-[48rem]/guide:row-span-2 @min-[48rem]/guide:row-start-1',
            '@min-[48rem]/guide:max-h-[calc(100svh-2rem)] @min-[48rem]/guide:self-start @min-[48rem]/guide:overflow-y-auto',
            '@min-[48rem]/guide:border-0 @min-[48rem]/guide:p-0',
          )}
        >
          {/* Below 48rem a button folds the list; from it the heading shows
              and the list always does. */}
          <button
            type="button"
            aria-expanded={contentsOpen}
            aria-controls={contentsListId}
            onClick={() => setContentsOpen((open) => !open)}
            className="flex min-h-10 w-full items-center justify-between gap-2 rounded-md px-2.5 type-label text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 @min-[48rem]/guide:hidden"
          >
            <span id={contentsId}>{contentsTitle}</span>
            <ChevronDownIcon aria-hidden="true" className={cn('size-4 transition-transform', contentsOpen && 'rotate-180')} />
          </button>
          <p aria-hidden="true" className="mb-2 hidden px-2.5 type-label text-muted-foreground @min-[48rem]/guide:block">
            {contentsTitle}
          </p>
          <div id={contentsListId} className={cn(contentsOpen ? 'mt-1 block' : 'hidden', '@min-[48rem]/guide:block')}>
            {hasStart && <ul className="flex flex-col gap-0.5">{contentsLink(entries[0])}</ul>}
            {groups.map((group, index) => (
              <div key={group.label} className={cn('flex flex-col gap-0.5', (hasStart || index > 0) && 'mt-3')}>
                <p id={`${id}-contents-group-${index}`} className="px-2.5 type-caption font-medium text-muted-foreground">
                  {group.label}
                </p>
                <ul aria-labelledby={`${id}-contents-group-${index}`} className="flex flex-col gap-0.5">
                  {group.sections.map(contentsLink)}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <div data-slot="guide-body" className="flex min-w-0 flex-col gap-10 @min-[48rem]/guide:col-start-1">
          {hasStart && (
            <section id={startId} data-slot="guide-start" aria-labelledby={`${id}-start`} className={LANDING}>
              <h2 id={`${id}-start`} tabIndex={-1} className="mb-3 type-section-title text-foreground outline-none">
                {startTitle}
              </h2>
              <ol className="flex flex-col gap-3">
                {start!.map((step, index) => (
                  <li key={step.to + step.title} className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary type-label text-primary-foreground tabular-nums"
                    >
                      {index + 1}
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.5 pt-0.5">
                      <Link to={step.to} className={cn('type-body font-semibold', PROSE.link)}>
                        {step.title}
                      </Link>
                      <p className="type-body text-muted-foreground">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {groups.map((group, groupIndex) => (
            <div
              key={group.label}
              role="group"
              aria-labelledby={`${id}-group-${groupIndex}`}
              data-slot="guide-group"
              className="flex flex-col gap-10 border-t border-border pt-6"
            >
              <p id={`${id}-group-${groupIndex}`} className="-mb-6 type-label text-muted-foreground">
                {group.label}
              </p>
              {group.sections.map((section) => (
                <GuideSectionBlock
                  key={section.id}
                  section={section}
                  headingId={`${id}-section-${section.id}`}
                  onOpenPicture={() => setShown(pictured.indexOf(section))}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      {images.length > 0 && (
        <ImageViewer
          title={`${title}: ${picturesTitle}`}
          images={images}
          index={shown}
          onIndexChange={setShown}
        />
      )}
    </div>
  )
}

function GuideSectionBlock({
  section,
  headingId,
  onOpenPicture,
}: {
  section: GuideSection
  headingId: string
  onOpenPicture: () => void
}) {
  const { id, title, icon: Icon, picture, to, children } = section
  return (
    <section id={id} data-slot="guide-section" aria-labelledby={headingId} className={cn('flex flex-col gap-3', LANDING)}>
      <h2 id={headingId} tabIndex={-1} className="flex items-center gap-2 type-section-title text-foreground outline-none">
        {Icon && <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />}
        {title}
      </h2>
      {picture && (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`Open Picture: ${title}`}
          onClick={onOpenPicture}
          data-slot="guide-picture"
          // The width of the text, the picture centred in it: a phone's
          // tall picture stops at 70% of the window's height.
          className="block w-full cursor-zoom-in rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <picture className="flex w-full justify-center">
            {picture.phoneSrc && (
              <source
                media={PHONE_MEDIA}
                srcSet={picture.phoneSrc}
                width={picture.phoneWidth ?? picture.width}
                height={picture.phoneHeight ?? picture.height}
              />
            )}
            <img
              src={picture.src}
              alt={picture.alt}
              width={picture.width}
              height={picture.height}
              loading="lazy"
              decoding="async"
              // A definite width and the picture's own shape (the phone's
              // below 48rem), so its space is kept before it loads: the
              // text's width, or narrower where 70% of the window's height
              // is the limit.
              style={
                {
                  '--guide-ratio': `${picture.width} / ${picture.height}`,
                  '--guide-phone-ratio': `${picture.phoneWidth ?? picture.width} / ${picture.phoneHeight ?? picture.height}`,
                } as CSSProperties
              }
              className={cn(
                'block h-auto rounded-lg border border-border bg-muted',
                'aspect-(--guide-ratio) w-[min(100%,calc(70svh*(var(--guide-ratio))))]',
                picture.phoneSrc &&
                  'max-md:aspect-(--guide-phone-ratio) max-md:w-[min(100%,calc(70svh*(var(--guide-phone-ratio))))]',
              )}
            />
          </picture>
        </button>
      )}
      <div data-slot="guide-text" className={GUIDE_TEXT}>
        {children}
      </div>
      {to && (
        <div>
          {/* A link that looks like a button: it goes to another page. */}
          <Link to={to.href} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            {to.label}
            <ArrowRightIcon aria-hidden="true" />
          </Link>
        </div>
      )}
    </section>
  )
}
