// Several items in one fact: a list of linked records, a few tasks,
// whatever a box lists, each item marked so where one ends and the next
// begins is plain even when a long title wraps. Each item leads with its
// kind's icon when the app gives one (the record standard's 4I), or a
// neutral bullet; a wrapped line lines up after the mark (a hanging
// indent), and the items have a little room between them.
//
//   <FactList aria-label="Related" emptyText="Nothing linked yet.">
//     <FactListItem icon={MessageSquareIcon} to="/discussions/3" meta="Opened May 2">Pick a paint</FactListItem>
//     <FactListItem href="https://example.com/manual">The manual</FactListItem>
//     <FactListItem removed>An old plan</FactListItem>
//     <FactListItem end={<UnlinkButton />}>A plain item</FactListItem>
//   </FactList>
//
// An item draws its own link: `to` a record in the app, `href` a page out
// of it (a new tab, the external-link mark, "(opens in a new tab)"), and
// `removed` a record that's gone, its name muted and struck through with
// "Removed" after it, not a link. `meta` is a muted line under the item's
// words; `end` sits at the item's end on its first line (a small button,
// a badge, a status). EntityView's `list` fact draws one from its items;
// an app's own box of several things (a record's links, its tasks) uses it
// directly.
import { Children, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ExternalLinkIcon } from 'lucide-react'
import { cn } from 'cn'
import { FACT_LINK_CLASS } from './fact-link-class'
import type { IconComponent } from './icon-component'

export type FactListProps = {
  /** FactListItems. */
  children: ReactNode
  /** The list's name, when nothing beside it (a fact's label) says what it lists. */
  'aria-label'?: string
  /** The muted line shown in place of the list when it has no items ("No guides yet."), never an empty list a screen reader announces. */
  emptyText?: ReactNode
  className?: string
}

/** A list of items, each marked by its icon or a bullet, wrapped lines indented after the mark. */
export function FactList({ children, className, emptyText, 'aria-label': ariaLabel }: FactListProps) {
  if (emptyText !== undefined && emptyText !== null && Children.toArray(children).length === 0) {
    return (
      <p data-slot="fact-list-empty" className="type-body text-muted-foreground">
        {emptyText}
      </p>
    )
  }
  return (
    <ul data-slot="fact-list" aria-label={ariaLabel} className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      {children}
    </ul>
  )
}

export type FactListItemProps = {
  /** What the item holds; with `to` or `href`, the link's words. */
  children: ReactNode
  /** The item's kind, drawn before it in the muted colour; a neutral bullet without one. */
  icon?: IconComponent
  /** A record in the app (`/discussions/3`): the words are a link to it. */
  to?: string
  /** A page out of the app: the words are a link opening in a new tab. */
  href?: string
  /** A record that's gone (deleted, in the bin) still named here: muted, struck through, "Removed" after it, not a link. */
  removed?: boolean
  /** A muted line under the item's words (a date, a note), wrapping under itself. */
  meta?: ReactNode
  /** At the item's end, on its first line: a small button, a badge, a status. */
  end?: ReactNode
  className?: string
}

function ItemWords({ children, to, href, removed }: Pick<FactListItemProps, 'children' | 'to' | 'href' | 'removed'>) {
  if (removed) {
    return (
      <span data-removed="" className="text-muted-foreground">
        <span className="line-through">{children}</span>
        <span className="ml-2 type-caption">Removed</span>
      </span>
    )
  }
  if (to) {
    return (
      <Link to={to} className={FACT_LINK_CLASS}>
        {children}
      </Link>
    )
  }
  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={FACT_LINK_CLASS}>
        {children}
        <ExternalLinkIcon aria-hidden="true" className="ml-1 inline size-3.5 align-[-0.125em]" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    )
  }
  return <>{children}</>
}

/** One item of a FactList: its mark, then what it holds, wrapping under itself. */
export function FactListItem({ children, icon: Icon, to, href, removed, meta, end, className }: FactListItemProps) {
  const words = (
    <ItemWords to={to} href={href} removed={removed}>
      {children}
    </ItemWords>
  )
  return (
    <li data-slot="fact-list-item" className={cn('flex min-w-0 items-start gap-2', className)}>
      {/* As tall as one line of the item's text, so the mark sits on the first line. */}
      <span data-slot="fact-list-mark" aria-hidden="true" className="flex h-[1lh] w-4 shrink-0 items-center justify-center text-muted-foreground">
        {Icon ? <Icon aria-hidden="true" className="size-3.5" /> : <span className="size-1.5 rounded-full bg-current" />}
      </span>
      <div className="min-w-0 flex-1 break-words">
        {meta === undefined || meta === null ? (
          words
        ) : (
          <>
            <div>{words}</div>
            <div data-slot="fact-list-meta" className="type-caption text-muted-foreground">
              {meta}
            </div>
          </>
        )}
      </div>
      {end !== undefined && end !== null && (
        <div data-slot="fact-list-end" className="flex h-[1lh] shrink-0 items-center">
          {end}
        </div>
      )}
    </li>
  )
}
