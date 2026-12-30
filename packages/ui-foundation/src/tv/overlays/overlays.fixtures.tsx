import type { Meta, StoryObj } from '@/fixtures/types'
import { useEffect, useLayoutEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { createMemoryRouter, RouterProvider, useNavigate } from 'react-router'
import { ActionMenu, TvDialog, tvNotify, TvToaster, useDiscardGuard, type MenuItem } from '.'
import { FocusGroup, FocusProvider, Focusable, useFocus, useFocusActions, useFocusRestore } from '../focus'
import type { Control } from '@/hooks/use-controls'

// The couch overlays (docs/plans/tv-kit.md "The Parts") over a row of plain
// boxes, driven in e2e/tv-overlays.spec.ts. Each story opens its overlay
// from any box. X is the app's undo action.

const CONTROLS: readonly Control[] = [{ action: 'undo', keys: ['x'], buttons: ['west'] }]
const CARDS = ['Harbor Light', 'The Long Walk', 'Paper Boats', 'North Ridge']

function Box({ className = '', ...props }: ComponentProps<typeof Focusable>) {
  return <Focusable {...props} className={`rounded-lg border border-border bg-card p-6 text-left text-sm text-card-foreground ${className}`} />
}

// As a couch app is: the largest density, sized by the screen.
function Couch({ onBack, children }: { onBack?: () => void; children: ReactNode }) {
  useLayoutEffect(() => {
    const root = document.documentElement
    const density = root.dataset.density
    root.dataset.density = 'extra-large'
    root.dataset.tv = ''
    return () => {
      delete root.dataset.tv
      if (density === undefined) delete root.dataset.density
      else root.dataset.density = density
    }
  }, [])
  return (
    <FocusProvider controls={CONTROLS} onBack={onBack}>
      <div className="fixed inset-0 bg-background text-foreground">{children}</div>
      <TvToaster />
    </FocusProvider>
  )
}

type Screen = { card: string | null; close: () => void; remove: (card: string) => void; say: (what: string) => void }

function Cards({ onCard, children }: { onCard?: (card: string) => void; children?: (screen: Screen) => ReactNode }) {
  const [cards, setCards] = useState(CARDS)
  const [card, setCard] = useState<string | null>(null)
  const [did, setDid] = useState('nothing')
  useFocusRestore({ ready: true, fallback: [CARDS[0]] })
  return (
    <FocusGroup name="content" role="main" className="flex h-full flex-col gap-6 p-12">
      <h1 className="type-page-title">Evening</h1>
      <p className="text-sm text-muted-foreground">
        Did <span data-testid="did">{did}</span>
      </p>
      <FocusGroup name="cards" className="grid grid-cols-4 gap-6">
        {cards.map((title) => (
          <Box key={title} id={title} className="h-48" onSelect={() => (onCard ? onCard(title) : setCard(title))}>
            {title}
          </Box>
        ))}
      </FocusGroup>
      {children?.({
        card,
        close: () => setCard(null),
        remove: (gone) => setCards((now) => now.filter((title) => title !== gone)),
        say: setDid,
      })}
    </FocusGroup>
  )
}

function Routed({ children }: { children: ReactNode }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <Couch>{children}</Couch> }]))
  return <RouterProvider router={router} />
}

function CardMenu({ card, close, remove, say }: Screen) {
  const items: MenuItem[] = [
    { key: 'play', label: 'Play', onSelect: () => say('Play') },
    { key: 'queue', label: 'Add to Queue', keepOpen: true, onSelect: () => say('Queue') },
    { key: 'watched', label: 'Mark as Watched', onSelect: () => say('Watched') },
    { key: 'remove', label: 'Remove', tone: 'danger', onSelect: () => card && remove(card) },
  ]
  return <ActionMenu open={card !== null} onClose={close} title={card ?? ''} meta="42 min · Added Tuesday" items={items} />
}

const SPEEDS = ['0.75×', '1×', '1.25×', '1.5×', '2×']

function PlayerMenu({ card, close, say }: Screen) {
  const [speed, setSpeed] = useState('1.25×')
  const [captions, setCaptions] = useState('Off')
  const pick = (options: string[], now: string, set: (option: string) => void, keepOpen = false): MenuItem[] =>
    options.map((option) => ({ key: option, label: option, checked: option === now, keepOpen, onSelect: () => set(option) }))
  const items: MenuItem[] = [
    { key: 'chapters', label: 'Chapters', items: Array.from({ length: 24 }, (_, i) => ({ key: `${i + 1}`, label: `Chapter ${i + 1}`, onSelect: () => say(`Chapter ${i + 1}`) })) },
    { key: 'speed', label: 'Speed', value: speed, items: pick(SPEEDS, speed, setSpeed) },
    {
      key: 'captions',
      label: 'Captions',
      value: captions,
      items: [
        ...pick(['Off', 'English', 'French'], captions, setCaptions, true),
        { key: 'size', label: 'Text Size', value: 'Medium', items: pick(['Small', 'Medium', 'Large'], 'Medium', say) },
      ],
    },
  ]
  return <ActionMenu open={card !== null} onClose={close} title="Playback" items={items} />
}

// X opens the menu. The page asks for More (`story-asks`) before it is drawn
// (`story-loaded`), both sent by the test, so either can come under the menu.
function WaitingPage() {
  const { request } = useFocus()
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  useFocusActions({ undo: () => setOpen(true) })
  useEffect(() => {
    const ask = () => request(['more'])
    const load = () => setLoaded(true)
    window.addEventListener('story-asks', ask)
    window.addEventListener('story-loaded', load)
    return () => {
      window.removeEventListener('story-asks', ask)
      window.removeEventListener('story-loaded', load)
    }
  }, [request])
  return (
    <Cards>
      {(screen) => (
        <>
          {loaded && <Box id="more">More</Box>}
          <PlayerMenu {...screen} card={open ? 'open' : null} close={() => setOpen(false)} />
        </>
      )}
    </Cards>
  )
}

function RemoveDialog({ card, close, remove }: Screen) {
  return (
    <TvDialog
      open={card !== null}
      onClose={close}
      title={`Remove ${card}?`}
      actions={[{ key: 'remove', label: 'Remove', tone: 'danger', onSelect: () => card && remove(card) }]}
    >
      It leaves this row, and its place in it is lost.
    </TvDialog>
  )
}

function Toasts() {
  const [removed, setRemoved] = useState<string[]>([])
  useFocusActions({ undo: () => setRemoved((now) => [...now, 'the page']) })
  return (
    <>
      <Cards
        onCard={(card) => {
          setRemoved((now) => [...now, card])
          tvNotify(`Removed ${card}`, { undo: () => setRemoved((now) => now.filter((title) => title !== card)) })
        }}
      />
      <div className="fixed top-12 right-12 flex items-center gap-6 text-sm">
        <span className="text-muted-foreground">
          Removed <span data-testid="removed">{removed.join(', ') || 'none'}</span>
        </span>
        <Box id="plain" onSelect={() => tvNotify('Added to Queue')}>
          Say Something
        </Box>
        <Box id="fails" onSelect={() => tvNotify('Moved Paper Boats', { undo: () => Promise.reject(new Error('the server didn’t answer.')) })}>
          Fail an Undo
        </Box>
      </div>
    </>
  )
}

function Shelf() {
  const navigate = useNavigate()
  useFocusRestore({ ready: true, fallback: ['edit'] })
  return (
    <FocusGroup name="content" role="main" className="flex h-full flex-col items-start gap-6 p-12">
      <h1 className="type-page-title">Shelf</h1>
      <Box id="edit" onSelect={() => navigate('/edit')}>
        Edit the Shelf
      </Box>
    </FocusGroup>
  )
}

function EditShelf() {
  const navigate = useNavigate()
  const [colour, setColour] = useState('Blue')
  const { guard } = useDiscardGuard({ dirty: colour !== 'Blue', onDiscard: () => navigate(-1) })
  useFocusRestore({ ready: true, fallback: ['Blue'] })
  return (
    <FocusGroup name="content" role="main" className="flex h-full flex-col gap-6 p-12">
      <h1 className="type-page-title">Edit the Shelf</h1>
      <p className="text-sm text-muted-foreground">
        Colour: <span data-testid="colour">{colour}</span>
      </p>
      <FocusGroup name="colours" className="grid grid-cols-4 gap-6">
        {['Blue', 'Green', 'Red'].map((name) => (
          <Box key={name} id={name} onSelect={() => setColour(name)}>
            {name}
          </Box>
        ))}
      </FocusGroup>
      {guard}
    </FocusGroup>
  )
}

function GuardedCouch({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  return <Couch onBack={() => navigate(-1)}>{children}</Couch>
}

function Guarded() {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <GuardedCouch><Shelf /></GuardedCouch> },
      { path: '/edit', element: <GuardedCouch><EditShelf /></GuardedCouch> },
    ]),
  )
  return <RouterProvider router={router} />
}

const meta: Meta = {
  title: 'TV/Overlays',
  parameters: { layout: 'fullscreen' },
}

export default meta

export const Menu: StoryObj = {
  render: () => (
    <Routed>
      <Cards>{(screen) => <CardMenu {...screen} />}</Cards>
    </Routed>
  ),
}

export const MenuWithSubPages: StoryObj = {
  name: 'Menu with sub-pages',
  render: () => (
    <Routed>
      <Cards>{(screen) => <PlayerMenu {...screen} />}</Cards>
    </Routed>
  ),
}

export const MenuOverAWaitingPage: StoryObj = {
  name: 'Menu over a waiting page',
  render: () => (
    <Routed>
      <WaitingPage />
    </Routed>
  ),
}

export const Dialog: StoryObj = {
  render: () => (
    <Routed>
      <Cards>{(screen) => <RemoveDialog {...screen} />}</Cards>
    </Routed>
  ),
}

export const ToastWithUndo: StoryObj = {
  name: 'Toast with Undo',
  render: () => (
    <Routed>
      <Toasts />
    </Routed>
  ),
}

export const DiscardGuard: StoryObj = {
  name: 'Discard guard',
  render: () => <Guarded />,
}
