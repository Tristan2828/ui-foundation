import { useId, useLayoutEffect, useRef, useState } from 'react'
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { cn } from 'cn'
import { DialogTitle } from '@/components/ui/dialog'
import { Focusable, FocusGroup } from '../focus'
import { useFocusContext } from '../focus/focus-context'
import { Overlay } from './overlay'

export type MenuItem = {
  /** Unique on its page. */
  key: string
  label: string
  /** Its value now, at the right. */
  value?: string
  /** One of a set, and whether it is the one picked: a check mark, and where the page opens. */
  checked?: boolean
  tone?: 'danger'
  onSelect?: () => void
  /** The menu stays open after `onSelect`. */
  keepOpen?: boolean
  /** A page of its own: selecting opens it in place of this one. */
  items?: MenuItem[]
}

export type ActionMenuProps = {
  open: boolean
  onClose: () => void
  title: string
  /** A line under the title. */
  meta?: string
  items: MenuItem[]
}

/**
 * What can be done with a card, or a player's settings: a list over the
 * screen. It opens on its checked item, else its first. Selecting runs
 * `onSelect`, then `onClose`. An item with `items` opens them as a page,
 * and back or left there returns to it.
 */
export function ActionMenu({ open, ...props }: ActionMenuProps) {
  return open ? <OpenMenu {...props} /> : null
}

type Page = { path: string[]; title: string; items: MenuItem[] }

// The page at `path`, or the deepest one still there: the items can change while the menu is open.
function pageAt(title: string, items: MenuItem[], path: readonly string[]): Page {
  const page: Page = { path: [], title, items }
  for (const key of path) {
    const parent = page.items.find((item) => item.key === key)
    if (!parent?.items) break
    page.path.push(key)
    page.title = parent.label
    page.items = parent.items
  }
  return page
}

function OpenMenu({ onClose, title, meta, items }: Omit<ActionMenuProps, 'open'>) {
  const name = useId()
  // `from`: the item whose page was just left, where its parent opens.
  const [at, setAt] = useState<{ path: string[]; from?: string }>({ path: [] })
  const page = pageAt(title, items, at.path)
  const sub = page.path.length > 0
  const pageName = [name, ...page.path].join('/')
  const start = page.items.find((item) => item.key === at.from) ?? page.items.find((item) => item.checked)
  const checks = page.items.some((item) => item.checked !== undefined)

  // The engine leaves a lost item's place empty while a request waits, and one
  // for the page behind waits until the menu closes: the new page is entered
  // here. As the menu opens, the engine enters it.
  const { engine } = useFocusContext()
  const entered = useRef(pageName)
  const first = start ?? page.items[0]
  const firstId = first && `${pageName}/${first.key}`
  useLayoutEffect(() => {
    if (entered.current === pageName) return
    entered.current = pageName
    if (firstId !== undefined) engine.offer(firstId)
  }, [engine, pageName, firstId])

  const goBack = () => setAt({ path: page.path.slice(0, -1), from: page.path.at(-1) })
  const select = (item: MenuItem) => {
    if (item.items) {
      setAt({ path: [...page.path, item.key] })
      return
    }
    item.onSelect?.()
    if (!item.keepOpen) onClose()
  }

  return (
    <Overlay name={name} onClose={onClose} backDoes="Close" className="p-3">
      <div className="flex flex-col gap-1 px-3 pt-3">
        <DialogTitle className="flex items-center gap-2 text-lg leading-snug font-semibold">
          {sub && <ChevronLeftIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />}
          <span className="line-clamp-2 min-w-0">{page.title}</span>
        </DialogTitle>
        {meta && !sub && <p className="truncate text-sm text-muted-foreground">{meta}</p>}
      </div>
      {/* A page is a group of its own: focus moves into the new one at its start, never to an item that happens to share a key. */}
      <FocusGroup
        key={pageName}
        name={pageName}
        enter="first"
        role="menu"
        aria-label={page.title}
        actions={sub ? { back: { does: 'Back', run: goBack }, left: goBack } : undefined}
        className="flex min-h-0 flex-col gap-1 overflow-y-auto"
      >
        {page.items.map((item) => (
          <Focusable
            key={item.key}
            id={`${pageName}/${item.key}`}
            does={item.items ? 'Open' : 'Select'}
            start={item === start}
            onSelect={() => select(item)}
            role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
            aria-checked={item.checked}
            aria-haspopup={item.items ? 'menu' : undefined}
            className={cn(
              'flex min-h-11 w-full shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium focused:bg-accent',
              item.tone === 'danger' ? 'text-destructive-text' : 'text-popover-foreground focused:text-accent-foreground',
            )}
          >
            {checks && <CheckIcon aria-hidden className={cn('size-5 shrink-0', !item.checked && 'invisible')} />}
            <span className="min-w-0 grow truncate">{item.label}</span>
            {item.value && <span className="max-w-1/2 shrink-0 truncate font-normal text-muted-foreground">{item.value}</span>}
            {item.items && <ChevronRightIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />}
          </Focusable>
        ))}
      </FocusGroup>
    </Overlay>
  )
}
