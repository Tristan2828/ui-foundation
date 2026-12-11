// A module's overview page: what sums a module up
// rather than lists it. The title (the page's h1), an optional strip of
// key numbers (`stats`, a KeyStats), NeedsYou from `needs` (nothing when
// it's empty), then the module's parts:
//
// - from 48rem up, a grid of tiles, each at least 170px, as many as fit.
//   A tile is a button: the part's icon and title, its `value` in the
//   numeric type (a step smaller when it wouldn't fit the tile), and its
//   `freshness`. A `value` that is a short form ("$1.24M") with its
//   `fullValue` beside it makes the tile the trigger of a tooltip saying
//   the full one, which is also what a screen reader reads for the value.
//   A part with no `value` shows its `line` in the value's place, muted,
//   on up to two lines. A click opens the part's detail
//   below the grid, one at a time (`aria-expanded`, `aria-controls` the
//   detail); a second click, or Escape inside the detail, closes it.
//   The detail is the part's WidgetCard: the title as a link to `to`
//   with a chevron, `value` (in full when there's a `fullValue`), `line`,
//   the app's own `detail`, `freshness`.
// - under 48rem, the same WidgetCards as an accordion (WidgetCardGroup):
//   each folded to one line with its value (the short form when there's a
//   `fullValue`), opening one folds the others.
//
// A part owns its states as a WidgetCard does (from its `query`, or the
// flags): `isLoading` (a skeleton in
// the tile and the card), `error` (a dash in the tile, ErrorState with
// `onRetry` in the card), and `empty` (a part with nothing yet: "Nothing
// yet" in the tile, PartEmpty with its one way to start in the card).
//
// `links` are a short list of pages outside the app (the
// module's account page, a supplier's site): one section after the parts,
// titled `linksTitle` ("Links"), each link its label with its icon if it
// has one and the external-link mark, opening in a new tab. In a row of
// as many as fit from 48rem, one per line under it. None draws nothing.
//
// The breakpoint is read with matchMedia; on the server, or where it's
// missing (a test's DOM), the page is drawn wide.
import { ExternalLinkIcon } from 'lucide-react'
import { useId, useState, useSyncExternalStore, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react'
import type { To } from 'react-router'
import { cn } from 'cn'
import type { AppError } from '@/api/contracts'
import type { RetryHandler } from '@/components/app/error-kinds'
import { Freshness, type FreshnessProps } from '@/components/app/freshness'
import type { IconComponent } from '@/components/app/icon-component'
import { NeedsYou, type NeedsYouItem } from '@/components/app/needs-you'
import type { PartEmptyState } from '@/components/app/part-empty'
import { queryFlags, type QueryState } from '@/components/app/query-state'
import { WidgetCard, WidgetCardGroup } from '@/components/app/widget-card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useFitText } from '@/hooks/use-fit-text'
import { EmptyText } from './empty-value'

export type OverviewPart = {
  /** Unique on the page: the tile's and the card's id. */
  id: string
  title: string
  /** Decorative: the title names the part. */
  icon?: IconComponent
  /** Where the part's full list or page is: its detail's title links there. */
  to: To
  /** The headline: a number or a word or two ("$412,300", "3 of 7"). */
  value?: ReactNode
  /**
   * The headline in full when `value` is a short form: "$1,240,330.12"
   * beside "$1.24M" (`compactMoney` gives both). The tile's tooltip and
   * what a screen reader reads; the detail shows it.
   */
  fullValue?: string
  /** One muted line under the value, in the detail: what it means. In the tile, in the value's place when there's no `value`. */
  line?: ReactNode
  /** How old the value is, in the tile and the detail. */
  freshness?: FreshnessProps
  /** What the detail shows under the value: a few rows (WidgetList), a small chart. */
  detail?: ReactNode
  /** A part with nothing yet: given, the part is empty, and its detail offers this one way to start. */
  empty?: PartEmptyState
  /**
   * The query the part shows (a TanStack Query result passes straight
   * in): loading, the error and Try Again come from it. A flag given
   * beside it wins.
   */
  query?: QueryState
  isLoading?: boolean
  error?: AppError | null
  /** Try Again. A promise (a query's `refetch()`) shows it busy until it settles. */
  onRetry?: RetryHandler
}

/** A page outside the app, in the overview's Links section. */
export type OverviewLink = {
  label: string
  /** The page's address: opened in a new tab. */
  href: string
  /** Decorative: the label names the page. */
  icon?: IconComponent
}

export type OverviewPageProps = {
  /** The page's h1: the module's name. */
  title: string
  parts: readonly OverviewPart[]
  /** What waits on the user, collected from the parts: NeedsYou under the title. */
  needs?: readonly NeedsYouItem[]
  /** A strip of key numbers under the title (a KeyStats), before Needs you. */
  stats?: ReactNode
  /** Controls at the title's end. */
  actions?: ReactNode
  /** Pages outside the app: one section after the parts, each opening in a new tab. */
  links?: readonly OverviewLink[]
  /** The links section's heading. Defaults to "Links". */
  linksTitle?: string
  /** The part open at first; none when left out. */
  defaultOpen?: string | null
  className?: string
}

const WIDE_QUERY = '(min-width: 48rem)'
const canMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
function subscribeWide(listener: () => void) {
  if (!canMatchMedia()) return () => {}
  const query = window.matchMedia(WIDE_QUERY)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
const useIsWide = () =>
  useSyncExternalStore(
    subscribeWide,
    () => !canMatchMedia() || window.matchMedia(WIDE_QUERY).matches,
    () => true,
  )

export function OverviewPage({
  title,
  parts: givenParts,
  needs = [],
  stats,
  actions,
  links = [],
  linksTitle = 'Links',
  defaultOpen = null,
  className,
}: OverviewPageProps) {
  const linksId = useId()
  const wide = useIsWide()
  const detailId = useId()
  const [openId, setOpenId] = useState<string | null>(defaultOpen)
  // Each part's states from its query, a flag given beside it winning.
  const parts = givenParts.map((part) => ({ ...part, ...queryFlags(part.query, part) }))
  const open = parts.find((part) => part.id === openId)
  const tileId = (id: string) => `${detailId}-tile-${id}`
  // Escape in the detail closes it and puts focus back on its tile.
  const onDetailKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || openId === null) return
    const tile = document.getElementById(tileId(openId))
    setOpenId(null)
    tile?.focus()
  }

  return (
    <div data-slot="overview-page" className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="type-page-title text-foreground">{title}</h1>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {stats}
      <NeedsYou items={needs} />
      {wide ? (
        <>
          <ul data-slot="overview-tiles" className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">
            {parts.map((part) => (
              <li key={part.id} className="flex min-w-0">
                <OverviewTile
                  id={tileId(part.id)}
                  part={part}
                  open={part.id === openId}
                  controls={detailId}
                  onToggle={() => setOpenId(part.id === openId ? null : part.id)}
                />
              </li>
            ))}
          </ul>
          <div id={detailId} data-slot="overview-detail" onKeyDown={onDetailKeyDown}>
            {open && <PartCard part={open} />}
          </div>
        </>
      ) : (
        <WidgetCardGroup accordion defaultOpen={openId} className="flex flex-col gap-2.5">
          {parts.map((part) => (
            <PartCard key={part.id} part={part} />
          ))}
        </WidgetCardGroup>
      )}
      {links.length > 0 && (
        <section data-slot="overview-links" aria-labelledby={linksId} className="flex flex-col gap-2">
          <h2 id={linksId} className="type-section-title text-foreground">
            {linksTitle}
          </h2>
          <ul className="flex flex-col md:flex-row md:flex-wrap md:gap-x-6 md:gap-y-1">
            {links.map((link) => (
              <li key={`${link.label}:${link.href}`} className="min-w-0">
                <OverviewLinkItem link={link} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function OverviewLinkItem({ link }: { link: OverviewLink }) {
  const { icon: Icon } = link
  return (
    <a
      href={link.href}
      target="_blank"
      rel="noreferrer"
      data-slot="overview-link"
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-sm py-1 type-body font-medium text-link underline-offset-4 outline-none',
        'underline decoration-link/40 hover:decoration-link focus-visible:ring-3 focus-visible:ring-ring/50 max-md:min-h-11',
      )}
    >
      {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}
      <span className="min-w-0 truncate">{link.label}</span>
      <ExternalLinkIcon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}

function PartCard({ part }: { part: OverviewPart }) {
  return (
    <WidgetCard
      id={part.id}
      title={part.title}
      icon={part.icon}
      to={part.to}
      value={part.fullValue ?? part.value}
      summary={part.fullValue === undefined ? undefined : <ShortValue value={part.value} fullValue={part.fullValue} />}
      line={part.line}
      freshness={part.freshness}
      isLoading={part.isLoading ?? false}
      error={part.error}
      onRetry={part.onRetry}
      isEmpty={part.empty !== undefined}
      emptyMessage={part.empty?.text ?? 'Nothing here yet'}
      empty={part.empty}
      emptySummary="Nothing yet"
      className="w-full"
    >
      {part.detail}
    </WidgetCard>
  )
}

// A short form for the eye, the full one for a screen reader.
function ShortValue({ value, fullValue }: { value: ReactNode; fullValue: string }) {
  return (
    <>
      <span aria-hidden="true">{value}</span>
      <span className="sr-only">{fullValue}</span>
    </>
  )
}

// The tile's headline: the numeric type, stepped down to fit a narrow
// tile ("3 of 6 collected" at 170px) rather than cut; cut only past 70%.
function TileValue({ value, fullValue }: { value: ReactNode; fullValue?: string }) {
  const ref = useFitText<HTMLSpanElement>(value)
  return (
    <span ref={ref} data-slot="overview-tile-value" className="w-full truncate type-numeric text-foreground">
      {fullValue === undefined ? value : <ShortValue value={value} fullValue={fullValue} />}
    </span>
  )
}

function OverviewTile({
  id,
  part,
  open,
  controls,
  onToggle,
}: {
  id: string
  part: OverviewPart
  open: boolean
  controls: string
  onToggle: () => void
}) {
  const { icon: Icon } = part
  const state = part.error ? 'error' : part.isLoading ? 'loading' : part.empty ? 'empty' : 'success'
  const tooltip = state === 'success' && part.value !== undefined && part.fullValue !== undefined
  // The tooltip's trigger props (its hover and focus handlers, its ref)
  // go onto the tile's own button.
  const tile = (trigger: ComponentProps<'button'> = {}) => (
    <button
      {...trigger}
      type="button"
      id={id}
      data-slot="overview-tile"
      data-state={state}
      aria-expanded={open}
      aria-controls={controls}
      onClick={(event) => {
        trigger.onClick?.(event)
        onToggle()
      }}
      className={cn(
        'glow-edge flex w-full min-w-0 flex-col items-start gap-0.5 rounded-lg bg-card px-3 py-2.5 text-left text-card-foreground',
        'shadow-(--card-shadow) ring-1 ring-border outline-none hover:bg-muted',
        'focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:ring-2 aria-expanded:ring-primary',
      )}
    >
      <span className="flex min-w-0 max-w-full items-center gap-1.5 type-label text-muted-foreground">
        {Icon && <Icon aria-hidden="true" className="size-4 shrink-0 text-link" />}
        <span className="truncate">{part.title}</span>
      </span>
      {state === 'loading' ? (
        <>
          <Skeleton data-state="loading" className="my-1 h-6 w-16" />
          <span className="sr-only">Loading</span>
        </>
      ) : state === 'error' ? (
        <EmptyText data-state="error" label="Couldn't load" className="type-numeric text-muted-foreground" />
      ) : state === 'empty' ? (
        <span data-state="empty" className="py-0.5 type-body text-muted-foreground">
          Nothing yet
        </span>
      ) : part.value !== undefined ? (
        <TileValue value={part.value} fullValue={part.fullValue} />
      ) : (
        part.line !== undefined && (
          <span data-slot="overview-tile-line" className="line-clamp-2 w-full type-body text-muted-foreground">
            {part.line}
          </span>
        )
      )}
      {state === 'success' && part.freshness && <Freshness {...part.freshness} />}
    </button>
  )
  if (!tooltip) return tile()
  return (
    <Tooltip>
      <TooltipTrigger render={(props) => tile(props)} />
      <TooltipContent className="tabular-nums">{part.fullValue}</TooltipContent>
    </Tooltip>
  )
}
