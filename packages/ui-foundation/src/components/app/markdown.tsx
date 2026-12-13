// Long text written as Markdown, rendered to read: headings, lists, links,
// tables (GitHub-flavoured), code and quotes, in the design language's
// type roles and tokens. A record's notes on its view (EntityView) are the
// first use.
//
// Safe by default, and kept that way on purpose:
// - Raw HTML is never rendered. react-markdown escapes it, so `<b>` in the
//   text shows as the characters `<b>`, never as markup, and nothing the
//   author typed silently disappears. Never add rehype-raw. The one thing
//   taken out is a table's widths comment, read as its column widths.
// - URLs go through react-markdown's default urlTransform, which drops
//   `javascript:` and other unsafe protocols. A link left with no URL
//   renders as its text.
// - Links open in a new tab, so following one never leaves the record;
//   with `appLinks`, one into the app itself (`/tasks/3`) opens in this
//   tab through the router (src/lib/app-link.ts).
//
// Headings start at <h3> by default: the page owns the <h1> (the
// record's title) and each section its <h2>, so a `# Heading` in the text
// sits under them instead of competing with the page's own outline. Text
// that sits elsewhere says so with `headingLevel`, the level the text's
// highest heading renders as (2 straight under the page's <h1>), each
// level below it one deeper, never past <h6>, so the page's outline never
// skips a level (axe's heading-order), even for notes that start at `##`.
// `headingFrom="hash"` pins `#` to `headingLevel` instead. They look like what they are in the text, wherever they
// sit: `#` and `##` on a tinted band, `###` a small uppercase label, and
// the text under them lined up with the words in the band (prose-look.ts).
//
// A table's columns fit their words (a cell wraps at 18rem; a right-aligned
// column never wraps), in one of two looks (`tableLook`, as on
// RichTextEditor: styles/index.css "Tables in written text"). A cell whose
// whole text is one highlight is painted in it, and a first column of bold
// cells is row headers (src/lib/markdown-table.ts). Column widths the
// rich-text editor set are read from the comment after the table
// (src/lib/markdown-table-widths.ts); a phone still fits columns to their
// words, and on paper the widths scale to the page. A table wider than the
// text scrolls sideways in a tab stop, named for its columns, that the
// arrow keys scroll (prose-table-scroll.ts).
//
// A fenced code block is coloured by its language (```python, ```ts),
// its language's name at its top right, as in the editor (code-block.tsx,
// src/lib/code-highlight.ts); with none, or one not in the list, it's
// plain. The grammars load the first time a block with a language shows.
//
// An image stays inside the text's width, loads as it nears the screen and
// keeps its alt text; with none (`![](url)`) it's decorative to a screen
// reader. Its address goes through the same urlTransform: a web address or
// a path on the site (`/api/files/7/content`), never `javascript:` or
// `data:`.
//
// A quote that starts `[!NOTE]` (GitHub's alert syntax) is a callout
// (src/lib/markdown-callout.ts); `==words==` is highlighted words, or
// `=={green}words==` (src/lib/markdown-highlight.ts).
//
// With `foldKey`, each toggle heading (`## Safety {toggle="true"}`,
// src/lib/markdown-toggle.ts) at the text's top level has a button before
// it that folds its section away (src/lib/markdown-fold.ts), remembered on
// this device under the key and shared with an editor or NotesOutline
// given the same one. A plain heading never folds. The text itself is
// never changed; a toggle heading's marker is never shown.
//
// Printed (EntityView's Print notes, PrintingContext), it's the whole
// text: nothing folded, no fold buttons, task boxes as glyphs.
//
// With `pageLink`, a link the app says is one of its pages (src/lib/page-link.ts)
// is a page link: the page icon and the page's title, opening the page in
// this tab, a row of its own when alone in a paragraph. A page the app
// reports removed shows "Page removed", with Restore when the app gives
// one. Every other link is untouched, and so is the text.
//
// With `inline`, it's a one-line value's Markdown (a table cell, a card's
// line): bold, italic, code and links on one run of words, in the font and
// colour of wherever it sits, with no block margins, so a row it's in
// keeps its height. Blocks written in it become their words, joined so
// they still read (src/lib/markdown-inline.ts). A link's click and Enter
// stay its own: they never reach a row or card it sits in.
//
// A range (`2–3×/day`, `10-12`) never wraps at its dash
// (src/lib/markdown-ranges.ts); the text is unchanged.
//
// A task item (`- [ ] to do`) shows its box as a glyph with its state in
// words: read-only text has nothing to tick. With `onTasksChange`, each box
// is a real checkbox, named for its item's words, that ticks or unticks the
// item and hands the whole new text over to save (src/lib/markdown-tasks.ts):
// only that item's `[ ]` or `[x]` changes. Inside a long-text value edited
// in place, the boxes tick without it, saving through the editor's own
// save (markdown-tasks-save.ts).
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import { Link, useInRouterContext } from 'react-router'
import type { PluggableList } from 'unified'
import { cn } from 'cn'
import { ChevronDownIcon, ExternalLinkIcon, SquareCheckIcon, SquareIcon } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { foldStore, useFolds } from '@/hooks/fold-store'
import { MarkdownTasksSaveContext } from './markdown-tasks-save'
import { CALLOUT_KINDS, remarkCallouts, type CalloutKind } from '@/lib/markdown-callout'
import { appAddress } from '@/lib/app-link'
import { rehypeFold, toggleFold } from '@/lib/markdown-fold'
import { remarkGfmPlugin } from '@/lib/markdown-gfm'
import { rehypeInline } from '@/lib/markdown-inline'
import { rehypeRanges } from '@/lib/markdown-ranges'
import { isHighlightColor, remarkHighlights } from '@/lib/markdown-highlight'
import { rehypeTables } from '@/lib/markdown-table'
import { remarkTableWidths } from '@/lib/markdown-table-widths'
import { remarkImageWidths } from '@/lib/markdown-image-widths'
import { remarkToggleHeadings } from '@/lib/markdown-toggle'
import { toggleTaskAt } from '@/lib/markdown-tasks'
import type { PageLinkResolver } from '@/lib/page-link'
import { textTopHeading } from '@/lib/markdown-top-heading'
import {
  CALLOUT_BOX,
  CALLOUT_LOOK,
  DEFAULT_HEADING_LEVEL,
  FOLD_BUTTON,
  FOLD_HEADING,
  headingBand,
  headingClass,
  headingTag,
  PROSE,
  PROSE_INSET,
  type HeadingFrom,
  type HeadingLevel,
  type TableLook,
} from './prose-look'
import { CodeBlock } from './code-block'
import { PageLinkView } from './page-link'
import { usePrinting } from './print-context'
import { headerTexts, TABLE_SCROLL_FOCUS, watchTableScroll } from './prose-table-scroll'

const REMARK_PLUGINS: PluggableList = [remarkGfmPlugin, remarkCallouts, remarkHighlights, remarkToggleHeadings, remarkTableWidths, remarkImageWidths]

const HIGHLIGHT_WASH = {
  amber: 'bg-highlight-amber',
  yellow: 'bg-highlight-yellow',
  green: 'bg-highlight-green',
  red: 'bg-highlight-red',
}

function isCalloutKind(value: unknown): value is CalloutKind {
  return CALLOUT_KINDS.includes(value as CalloutKind)
}

// Every element react-markdown hands over carries `node` (the syntax tree
// node). It isn't a DOM attribute, so it's dropped before spreading.
function omitNode<T extends { node?: unknown }>(props: T): Omit<T, 'node'> {
  const rest = { ...props }
  delete rest.node
  return rest
}

// A GFM table in its box that scrolls sideways: a tab stop and a named
// region only while the table overflows it. Watched again after each
// render, so a header row with new words renames it.
function NotesTable({ hidden, 'data-fold-in': foldIn, ...props }: ComponentProps<'table'> & { 'data-fold-in'?: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const table = box.querySelector('table')
    const region = watchTableScroll(box, table, headerTexts(table))
    return () => region.destroy()
  })
  return (
    // Folded away, the box goes with the table. Its look: styles/index.css.
    <div ref={boxRef} data-slot="table-container" hidden={hidden} data-fold-in={foldIn} className={cn('prose-table', TABLE_SCROLL_FOCUS)}>
      <table {...props} />
    </div>
  )
}

// Ticks a task item by where it starts in the text: given only with
// `onTasksChange`. Each task item hands its box its own start and words.
const TaskToggleContext = createContext<((offset: number) => void) | null>(null)
const TaskItemContext = createContext<{ offset: number; name: string } | null>(null)

// The little of the syntax tree read for a task item's box.
type HastNode = {
  type: string
  tagName?: string
  value?: string
  children?: HastNode[]
  position?: { start: { offset?: number } }
}

// An item's own words, for its checkbox's name: its nested lists left
// out, so a parent is named for itself and not its children too.
function itemText(node: HastNode | undefined): string {
  if (!node) return ''
  if (node.type === 'text') return node.value ?? ''
  if (node.tagName === 'ul' || node.tagName === 'ol') return ''
  return (node.children ?? []).map(itemText).join('')
}

// A task item's box: a real checkbox when ticking is on (named for its
// item, so a screen reader hears "Buy milk, checkbox, checked"), the
// glyph otherwise.
function TaskBox({ checked }: { checked: boolean }) {
  const toggle = useContext(TaskToggleContext)
  const item = useContext(TaskItemContext)
  if (toggle && item)
    return (
      <Checkbox
        checked={checked}
        onCheckedChange={() => toggle(item.offset)}
        // Ticking is all it does: a click never reaches whatever the text
        // sits in (a card that opens the record, a field that edits).
        onClick={(event) => event.stopPropagation()}
        aria-label={item.name || (checked ? 'Done' : 'Not done')}
        data-slot="task-box"
        className="mr-2 inline-flex align-[-0.1875rem]"
      />
    )
  return checked ? (
    <SquareCheckIcon role="img" aria-label="Done" className="mr-2 inline-block size-4 align-[-0.1875rem] text-foreground" />
  ) : (
    <SquareIcon role="img" aria-label="Not done" className="mr-2 inline-block size-4 align-[-0.1875rem] text-muted-foreground" />
  )
}

// Says which links are the app's pages: given only with `pageLink`.
const PageLinkContext = createContext<PageLinkResolver | null>(null)

type HastElement = HastNode & { properties?: { href?: unknown } }

// The address of the one link a paragraph holds and nothing else (spaces
// aside), or null: a page line, when the app says it's a page.
function soleLinkHref(node: HastElement | undefined): string | null {
  const children = (node?.children ?? []).filter((child) => !(child.type === 'text' && !(child.value ?? '').trim()))
  const only = children.length === 1 ? (children[0] as HastElement) : null
  const href = only?.tagName === 'a' ? only.properties?.href : undefined
  return typeof href === 'string' && href ? href : null
}

// A fenced block's language (its code element's `language-*` class, the
// fence's first word) and its code.
function fencedCode(pre: HastNode | undefined): { language: string | null; code: string } {
  const code = pre?.children?.find((child) => child.tagName === 'code') as (HastNode & { properties?: { className?: unknown } }) | undefined
  const classes = Array.isArray(code?.properties?.className) ? (code.properties.className as unknown[]) : []
  const language = classes.find((name): name is string => typeof name === 'string' && name.startsWith('language-'))
  const text = (node: HastNode | undefined): string => (node?.type === 'text' ? (node.value ?? '') : (node?.children ?? []).map(text).join(''))
  return { language: language ? language.slice('language-'.length) : null, code: text(code) }
}

// Says links into the app open in this tab: given only with `appLinks`.
const AppLinksContext = createContext(false)

// A link into the app (`appLinks` and an address on its own site): this
// tab, through the router when there is one, with no new-tab icon. Its
// click and Enter are stopped from reaching a row or card when `stop`.
function AppLink({ to, stop, children, ...rest }: Omit<ComponentProps<'a'>, 'href'> & { to: string; stop?: boolean }) {
  const inRouter = useInRouterContext()
  const keep = stop
    ? {
        onClick: (event: React.MouseEvent) => event.stopPropagation(),
        onKeyDown: (event: React.KeyboardEvent) => {
          if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
        },
      }
    : {}
  return inRouter ? (
    <Link {...rest} {...keep} to={to} data-app-link="" className={PROSE.link}>
      {children}
    </Link>
  ) : (
    <a {...rest} {...keep} href={to} data-app-link="" className={PROSE.link}>
      {children}
    </a>
  )
}

// A link: a page link when the app says its address is one of its pages,
// one into the app in this tab with `appLinks`, else an ordinary one,
// opening in a new tab.
function MarkdownLink(props: ComponentProps<'a'> & { node?: unknown }) {
  const resolve = useContext(PageLinkContext)
  const appLinks = useContext(AppLinksContext)
  const { href, children, ...rest } = omitNode(props)
  if (!href) return <span>{children}</span>
  const info = resolve?.(href)
  if (info) return <PageLinkView href={href} info={info} words={itemText(props.node as HastNode | undefined)}>{children}</PageLinkView>
  const inApp = appLinks ? appAddress(href) : null
  if (inApp !== null) return <AppLink {...rest} to={inApp}>{children}</AppLink>
  return (
    <a
      {...rest}
      href={href}
      target="_blank"
      rel="noreferrer"
      className={PROSE.link}
    >
      {children}
      <ExternalLinkIcon aria-hidden="true" className="ml-0.5 inline size-3 align-baseline" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

// A paragraph: a page line when all it holds is a page link.
function MarkdownParagraph(props: ComponentProps<'p'> & { node?: unknown }) {
  const resolve = useContext(PageLinkContext)
  const rest = omitNode(props)
  const href = resolve ? soleLinkHref(props.node as HastElement | undefined) : null
  if (href && resolve?.(href)) return <p {...rest} data-page-line="" className="page-line" />
  return <p {...rest} />
}

// A link in `inline` text: an ordinary link, opening in a new tab (one
// into the app in this tab, with `appLinks`), whose
// click and Enter never reach what the text sits in (a row that opens
// its record, a card), so following it doesn't also open the row.
function InlineLink(props: ComponentProps<'a'> & { node?: unknown }) {
  const appLinks = useContext(AppLinksContext)
  const { href, children, ...rest } = omitNode(props)
  if (!href) return <>{children}</>
  const inApp = appLinks ? appAddress(href) : null
  if (inApp !== null) return <AppLink {...rest} to={inApp} stop>{children}</AppLink>
  return (
    <a
      {...rest}
      href={href}
      target="_blank"
      rel="noreferrer"
      className={PROSE.link}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
      }}
    >
      {children}
      <ExternalLinkIcon aria-hidden="true" className="ml-0.5 inline size-3 align-baseline" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

// `inline`: only what `rehypeInline` keeps, in the text's own font and colour.
// Code is the mono face alone, no wash: in the cell's own colour a wash
// would fail contrast (muted text on --muted is 4.34:1), and a row's own
// fill (the stripe, a hover, a pick) is already behind it. The face has
// taller metrics than the text's, so it adds no height to the line
// (`leading-[0]`).
const INLINE_COMPONENTS: Components = {
  a: InlineLink,
  code: (props) => <code {...omitNode(props)} className="font-mono text-[0.9em] leading-[0]" />,
}
const INLINE_REHYPE: PluggableList = [rehypeInline, rehypeRanges]

// Folds a section by its heading's id: given only with `foldKey`.
const FoldContext = createContext<((id: string) => void) | null>(null)

type HeadingProps = ComponentProps<'h1'> & {
  'data-fold-id'?: string
  'data-foldable'?: string
  'data-folded'?: string
  'data-fold-label'?: string
  'data-fold-in'?: string
  'data-toggle'?: string
}

// A heading by its Markdown level: the element the page's outline gives
// it (headingTag), the look its level has. The text's colour first, so a
// level's own (`###`'s muted label) wins. With `foldKey`, a top-level
// toggle heading (marked by rehypeFold) sits beside its fold button, the
// look on the two together; one with nothing under it keeps the button's
// room, so its words line up with the others'. A plain heading is drawn
// plain, with no button and no room for one.
function heading(level: number, top: HeadingLevel, textTop: number): Components['h1'] {
  const Tag = headingTag(level, top, textTop)
  return function Heading(props) {
    const toggle = useContext(FoldContext)
    const {
      'data-fold-id': foldId,
      'data-foldable': foldable,
      'data-folded': folded,
      'data-fold-label': label,
      'data-toggle': isToggle,
      'data-fold-in': foldIn,
      hidden,
      ...rest
    } = omitNode(props) as HeadingProps
    const look = cn('text-foreground', headingClass(level))
    const band = headingBand(level) || undefined
    if (!toggle || foldId === undefined) return <Tag {...rest} hidden={hidden} data-fold-in={foldIn} data-band={band} className={look} />
    // Plain: still found by its fold id (NotesOutline's jump), never folded.
    if (isToggle !== 'true') return <Tag {...rest} data-fold-id={foldId} hidden={hidden} data-fold-in={foldIn} data-band={band} className={look} />
    const open = folded !== 'true'
    return (
      <div data-fold-id={foldId} hidden={hidden} data-fold-in={foldIn} data-band={band} className={cn(FOLD_HEADING, look)}>
        {foldable === 'true' ? (
          <button
            type="button"
            aria-expanded={open}
            aria-label={label || 'Section'}
            data-slot="fold-button"
            className={FOLD_BUTTON}
            onClick={() => toggle(foldId)}
          >
            <ChevronDownIcon aria-hidden="true" className={cn('size-4 transition-transform', !open && '-rotate-90')} />
          </button>
        ) : (
          <span aria-hidden="true" className="-ml-1 w-5 shrink-0" />
        )}
        <Tag {...rest} className="min-w-0 flex-1" />
      </div>
    )
  }
}

// Everything but the headings, which follow `headingLevel` (componentsFor).
const COMPONENTS: Components = {
  a: MarkdownLink,
  p: MarkdownParagraph,
  // A list can mix plain and task items (`- a` then `- [ ] b` is one
  // list): each task item drops its own bullet, the rest keep theirs. Its
  // box is inline, so a loose list's item (its text in a <p>) lays out
  // the same as a tight one's.
  ul: (props) => <ul {...omitNode(props)} className="flex list-disc flex-col gap-1 pl-6" />,
  ol: (props) => <ol {...omitNode(props)} className="flex list-decimal flex-col gap-1 pl-6" />,
  li: (props) => {
    const { className, ...rest } = omitNode(props)
    const task = className?.includes('task-list-item')
    // A task item's box hangs where a bullet would; a list under it starts
    // at its words, and so does a loose item's next paragraph.
    const item = (
      <li
        {...rest}
        className={cn(task && '-ml-6 list-none [&>ol]:pl-12 [&>p:not(:first-child)]:pl-6 [&>ul]:pl-12')}
      />
    )
    const node = props.node as HastNode | undefined
    const offset = node?.position?.start.offset
    if (!task || offset === undefined) return item
    // A loose item's words are its first paragraph; what's under it isn't its name.
    const first = node?.children?.find((child) => child.tagName === 'p')
    const name = itemText(first ?? node).replace(/\s+/g, ' ').trim()
    return <TaskItemContext.Provider value={{ offset, name }}>{item}</TaskItemContext.Provider>
  },
  // A GitHub task-list box (`- [x] done`): a glyph, or a checkbox with
  // `onTasksChange` (TaskBox).
  input: ({ checked }) => <TaskBox checked={Boolean(checked)} />,
  blockquote: (props) => (
    <blockquote {...omitNode(props)} className="flex flex-col gap-3 border-l-2 border-border pl-4 text-muted-foreground" />
  ),
  hr: ({ hidden }) => <hr hidden={hidden} className={PROSE.rule} />,
  // Highlighted words (remarkHighlights marks them): the colour's wash.
  mark: (props) => {
    const { children, ...rest } = omitNode(props)
    const color = (rest as Record<string, unknown>)['data-color']
    return (
      <mark {...rest} className={cn('rounded-sm text-foreground', isHighlightColor(color) ? HIGHLIGHT_WASH[color] : 'bg-highlight-amber')}>
        {children}
      </mark>
    )
  },
  // A callout (remarkCallouts marks it): its kind's wash and icon, named
  // for screen readers by the kind ("Note: …").
  div: (props) => {
    const { children, ...rest } = omitNode(props)
    const kind = (rest as Record<string, unknown>)['data-callout']
    if (!isCalloutKind(kind)) return <div {...rest}>{children}</div>
    const look = CALLOUT_LOOK[kind]
    const Icon = look.icon
    return (
      <div role="note" data-callout={kind} hidden={rest.hidden} data-fold-in={(rest as Record<string, unknown>)['data-fold-in'] as string | undefined} className={cn(CALLOUT_BOX, look.box)}>
        <Icon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', look.tint)} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="sr-only">{look.label}: </span>
          {children}
        </div>
      </div>
    )
  },
  // A fenced code block: coloured by its language, its name above it
  // (code-block.tsx), as the editor draws it.
  // Folded away (rehypeFold), the whole block goes.
  pre: (props) => {
    const { language, code } = fencedCode(props.node as HastNode | undefined)
    const foldIn = (props as Record<string, unknown>)['data-fold-in'] as string | undefined
    return <CodeBlock language={language} code={code} hidden={props.hidden} data-fold-in={foldIn} />
  },
  code: (props) => <code {...omitNode(props)} className="rounded bg-muted px-1 py-0.5 font-mono text-foreground" />,
  img: (props) => {
    const { alt, ...rest } = omitNode(props)
    return <img {...rest} alt={alt ?? ''} loading="lazy" className="h-auto max-w-full rounded-md" />
  },
  // GFM tables: drawn by styles/index.css "Tables in written text"
  // (rehypeTables marks coloured cells and row headers).
  table: (props) => <NotesTable {...omitNode(props)} />,
}

// The components for each `headingLevel` and level that takes it (`#`,
// or the text's highest with `headingFrom="text"`), made once each.
const BY_LEVEL = new Map<string, Components>()
function componentsFor(top: HeadingLevel, textTop: number): Components {
  const key = `${top}:${textTop}`
  let components = BY_LEVEL.get(key)
  if (!components) {
    components = { ...COMPONENTS }
    for (const level of [1, 2, 3, 4, 5, 6] as const) components[`h${level}`] = heading(level, top, textTop)
    BY_LEVEL.set(key, components)
  }
  return components
}

export type MarkdownProps = {
  /** The Markdown source. Raw HTML in it is shown as text, never rendered. */
  children: string
  /**
   * The HTML level the text's `#` renders as, where the text sits in the
   * page's outline: 2 straight under the page's <h1>, 3 (the default)
   * under a section's <h2>. `##` is one below it, `###` two below, never
   * past <h6>. Only the element changes: each level looks the same.
   */
  headingLevel?: HeadingLevel
  /**
   * Which heading takes `headingLevel`: `'text'` (the default), the
   * text's own highest, so notes that start at `##` (an import, a paste)
   * never skip a level; `'hash'`, always `#`, for text whose `#` has a
   * fixed place in an outline. The rest keep their distance from it. The
   * text itself is never rewritten.
   */
  headingFrom?: HeadingFrom
  /**
   * Folds the text by its toggle headings: each toggle heading
   * (`## Safety {toggle="true"}`) at its top level gets a button that
   * folds what's under it (to the next heading of its level or higher).
   * A plain heading never folds. What's folded is remembered on this device under this key
   * (name it for the app and the record with `foldKeyFor('my-app', 'task', 84, 'notes')`), and
   * shared with a RichTextEditor or NotesOutline given the same key.
   * Find in page reaching folded text opens its section (Chromium,
   * Firefox; Safari's find skips folded text). The text is never
   * changed.
   */
  foldKey?: string
  /**
   * Set `false` to keep headings plain, with no fold buttons, even when a
   * `foldKey` is given: a page-level switch (a print view, a short note)
   * that leaves the key in place. Nothing is folded while it's off, and
   * what was folded is remembered for when it's on again. Default `true`.
   */
  foldable?: boolean
  /**
   * Lets the text's task items be ticked where they're read: each
   * `- [ ]` and `- [x]` box becomes a checkbox, named for its item, and
   * ticking one calls this with the whole text, that item's box flipped
   * and nothing else changed, for the app to save. The tick shows at
   * once and a second one builds on it, until `children` changes (pass
   * the saved text back in). Return the save's promise: if it rejects,
   * the boxes go back to `children`. Without it, inside a long-text value
   * edited in place (EntityView's section with a long-text `edit`, an
   * EditableValue) the boxes tick and save through that editor's save;
   * anywhere else they are pictures and the text stays read-only.
   */
  onTasksChange?: (markdown: string) => void | Promise<unknown>
  /**
   * How tables look: `'compact'` (the default) or `'boxed'`, as on
   * RichTextEditor. Either way columns fit their words.
   */
  tableLook?: TableLook
  /**
   * Which links are the app's own pages (src/lib/page-link.ts): called
   * with each link's address, it returns what the app knows of that page
   * (its title, whether it's removed, how to restore it), or `null` for
   * an ordinary link. A page link shows the page icon and the page's
   * title and opens the page in this tab; alone in a paragraph it's a row
   * of its own. A removed page shows "Page removed" and, with
   * `onRestore`, a Restore button. The Markdown is never changed. Pages
   * may nest to any depth: the package never asks whose page it is.
   */
  pageLink?: PageLinkResolver
  /**
   * Opens a link into the app itself in this tab: an address on the
   * app's own site (a path such as `/tasks/3`, or the page's own origin)
   * goes through the router's `Link` (a plain link outside a router),
   * with no new-tab icon. A link out of the app still opens in a new tab;
   * a page link (`pageLink`) is unchanged. Block and `inline` alike.
   * Default `false`: every link that isn't a page link opens in a new tab.
   */
  appLinks?: boolean
  /**
   * For a one-line value (a table cell, a card's line, a summary): a
   * `<span>` of one run of words, in the font and colour of wherever it
   * sits, with no block margins, so a row it's in keeps its height. Bold,
   * italic, code and links keep their marks; every other mark is its
   * words. A list, table or other block written in it still reads: a
   * list's items joined with " · ", a table's rows as `Header: value`
   * pairs. A link's click and Enter never reach the row or card it sits
   * in. The headings, folding, tasks, table and page-link props don't
   * apply. Default `false`.
   */
  inline?: boolean
  className?: string
} & Omit<ComponentProps<'div'>, 'children'>

const BLOCK_ONLY = ['headingLevel', 'headingFrom', 'foldKey', 'foldable', 'onTasksChange', 'tableLook', 'pageLink'] as const

export function Markdown({ inline = false, appLinks = false, ...props }: MarkdownProps) {
  if (!inline)
    return (
      <AppLinksContext.Provider value={appLinks}>
        <BlockMarkdown {...props} />
      </AppLinksContext.Provider>
    )
  const { children, className, ...rest } = props
  // The block text's own props mean nothing on one line: none reach the span.
  for (const key of BLOCK_ONLY) delete (rest as Record<string, unknown>)[key]
  return (
    <span data-slot="markdown" data-inline="" {...(rest as ComponentProps<'span'>)} className={cn('min-w-0 break-words', className)}>
      <AppLinksContext.Provider value={appLinks}>
        <ReactMarkdown remarkPlugins={REMARK_PLUGINS} rehypePlugins={INLINE_REHYPE} components={INLINE_COMPONENTS}>
          {children}
        </ReactMarkdown>
      </AppLinksContext.Provider>
    </span>
  )
}

function BlockMarkdown({
  children,
  headingLevel = DEFAULT_HEADING_LEVEL,
  headingFrom = 'text',
  foldKey: foldKeyProp,
  foldable = true,
  onTasksChange: onTasksChangeProp,
  tableLook = 'compact',
  pageLink,
  className,
  ...rest
}: Omit<MarkdownProps, 'inline'>) {
  // On paper (EntityView's Print notes): every heading plain and open,
  // every task box a picture.
  const printing = usePrinting()
  // Inside a long-text value edited in place, its editor's save ticks the boxes.
  const editorSave = useContext(MarkdownTasksSaveContext)
  const onTasksChange = printing ? undefined : (onTasksChangeProp ?? editorSave ?? undefined)
  const foldKey = foldable && !printing ? foldKeyProp : undefined
  const textTop = useMemo(() => (headingFrom === 'text' ? textTopHeading(children) : 1), [headingFrom, children])
  const components = useMemo(() => componentsFor(headingLevel, textTop), [headingLevel, textTop])
  const [folded, setFolded] = useFolds(foldKey)
  const rehypePlugins = useMemo<PluggableList>(
    () => (foldKey === undefined ? [rehypeTables, rehypeRanges] : [rehypeTables, [rehypeFold, { folded }], rehypeRanges]),
    [foldKey, folded],
  )
  const toggle = useCallback((id: string) => setFolded(toggleFold(folded, id)), [folded, setFolded])
  // Find in page reaching folded text (`hidden="until-found"`, where the
  // browser has it): the browser shows the block, and the headings folding
  // it open, so what's folded stays what's shown.
  const rootRef = useRef<HTMLDivElement>(null)
  // React sets `hidden` as a boolean (`hidden=""`), so the folded blocks
  // get their value here, before they're painted; React leaves it until the
  // block opens (and drops the attribute).
  useLayoutEffect(() => {
    for (const block of rootRef.current?.querySelectorAll('[data-fold-in][hidden]') ?? []) block.setAttribute('hidden', 'until-found')
  })
  useEffect(() => {
    const root = rootRef.current
    if (!root || foldKey === undefined) return
    const onMatch = (event: Event) => {
      const block = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-fold-in]') : null
      if (!block?.dataset.foldIn) return
      const ids = JSON.parse(block.dataset.foldIn) as string[]
      const now = foldStore.get(foldKey)
      if (ids.some((id) => now.has(id))) foldStore.set(foldKey, new Set([...now].filter((id) => !ids.includes(id))))
    }
    root.addEventListener('beforematch', onMatch)
    return () => root.removeEventListener('beforematch', onMatch)
  }, [foldKey])
  // Ticks not yet back as `children`: shown, and built on by the next
  // tick, so two quick ticks on a slow save both land. Kept while
  // `children` is the text they started from or one of their own saves
  // coming back; dropped when it's anything else, or a save fails.
  const [pending, setPending] = useState<{ base: string; text: string; sent: string[] } | null>(null)
  const live = pending && (pending.base === children || pending.sent.includes(children)) ? pending : null
  const shown = live ? live.text : children
  const tickTask = useCallback(
    (offset: number) => {
      const next = toggleTaskAt(shown, offset)
      setPending({ base: live ? live.base : children, text: next, sent: [...(live ? live.sent : []), next] })
      const saving = onTasksChange?.(next)
      if (saving && typeof saving.then === 'function')
        saving.then(undefined, () => setPending((current) => (current?.sent.includes(next) ? null : current)))
    },
    [onTasksChange, children, shown, live],
  )
  return (
    <div
      ref={rootRef}
      data-slot="markdown"
      data-table-look={tableLook}
      data-fold-scope={foldKey}
      {...rest}
      className={cn('flex min-w-0 flex-col gap-3 type-body text-foreground break-words', PROSE_INSET, className)}
    >
      <PageLinkContext.Provider value={pageLink ?? null}>
      <FoldContext.Provider value={foldKey === undefined ? null : toggle}>
        <TaskToggleContext.Provider value={onTasksChange ? tickTask : null}>
          <ReactMarkdown remarkPlugins={REMARK_PLUGINS} rehypePlugins={rehypePlugins} components={components}>
            {onTasksChange ? shown : children}
          </ReactMarkdown>
        </TaskToggleContext.Provider>
      </FoldContext.Provider>
      </PageLinkContext.Provider>
    </div>
  )
}
