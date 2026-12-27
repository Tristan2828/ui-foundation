import type { Meta, StoryObj } from '@/fixtures/types'
import { useLayoutEffect, useState } from 'react'
import { createMemoryRouter, Outlet, RouterProvider, useNavigate, useOutletContext } from 'react-router'
import { Accent } from '@/components/app/accent'
import { usePageAccent } from '@/hooks/use-accent'
import type { Control } from '@/hooks/use-controls'
import {
  ActionMenu,
  FocusGroup,
  MediaCard,
  PillTabs,
  Shelf,
  TvButton,
  TvDialog,
  TvList,
  tvNotify,
  TvPage,
  TvRow,
  TvShell,
  TvToaster,
  useFocusRestore,
  type TvSection,
} from '.'

// Section accents on a couch (docs/foundation/tv.md "A section's own
// colour"), driven in e2e/tv-accent.spec.ts: a small app whose Clips
// section is red, its Home mixing red cards with its own, the app's name
// kept in the app's colour in the rail. Clips names the accent in its
// layout, and Kept, a page of that section, names `app`.

type Action = 'menu' | 'undo'
const CONTROLS: readonly Control<Action>[] = [
  { action: 'menu', keys: ['m'], buttons: ['start'] },
  { action: 'undo', keys: ['x'], buttons: ['west'] },
]
const SECTIONS: readonly TvSection[] = [
  { key: 'home', label: 'Home', to: '/' },
  { key: 'clips', label: 'Clips', to: '/clips', count: 12 },
  { key: 'reading', label: 'Reading', to: '/reading', count: 3 },
]

type Card = { id: string; title: string; clip: boolean; part?: number }
const CARDS: readonly Card[] = [
  { id: 'harbor', title: 'Harbor Light', clip: false, part: 0.4 },
  { id: 'bread', title: 'A Year of Bread', clip: true, part: 0.6 },
  { id: 'boats', title: 'Paper Boats', clip: false, part: 0.7 },
  { id: 'piano', title: 'Restoring a Piano', clip: true, part: 0.2 },
]

type Asked = { menu: (title: string) => void; remove: (title: string) => void }
const useAsked = () => useOutletContext<Asked>()

function CouchApp() {
  const [menu, setMenu] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  useLayoutEffect(() => {
    const root = document.documentElement
    const before = root.dataset.density
    root.dataset.density = 'extra-large'
    return () => {
      if (before === undefined) delete root.dataset.density
      else root.dataset.density = before
    }
  }, [])
  return (
    <TvShell
      brand={
        <Accent accent="app" render={<span data-testid="brand" className="text-link" />}>
          evening
        </Accent>
      }
      sections={SECTIONS}
      clock={false}
      controls={CONTROLS}
    >
      <Outlet context={{ menu: setMenu, remove: setRemoving } satisfies Asked} />
      <ActionMenu
        open={menu !== null}
        onClose={() => setMenu(null)}
        title={menu ?? ''}
        items={[
          { key: 'play', label: 'Play' },
          { key: 'queue', label: 'Add to Queue', onSelect: () => tvNotify('Added to Queue', { undo: () => {} }) },
          { key: 'remove', label: 'Remove', tone: 'danger', onSelect: () => setRemoving(menu) },
        ]}
      />
      <TvDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing}?`}
        actions={[
          { key: 'archive', label: 'Archive', onSelect: () => {} },
          { key: 'remove', label: 'Remove', tone: 'danger', onSelect: () => {} },
        ]}
      >
        It leaves every list. See <span className="text-link underline">how lists work</span>.
      </TvDialog>
      <TvToaster />
    </TvShell>
  )
}

function CardOf({ card, accent }: { card: Card; accent?: 'red' | 'app' }) {
  const { menu, remove } = useAsked()
  return (
    <MediaCard
      id={card.id}
      accent={accent}
      shape="landscape"
      art={<span className="absolute inset-0 block bg-muted" />}
      title={card.title}
      meta={<span className="text-link">See the source</span>}
      topLeft={<span className="rounded-md bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{card.clip ? 'Clip' : 'Show'}</span>}
      progress={card.part}
      does="Remove"
      onSelect={() => remove(card.title)}
      actions={{ menu: { does: 'More', run: () => menu(card.title) } }}
    />
  )
}

function Home() {
  useFocusRestore({ ready: true, fallback: ['harbor'] })
  return (
    <TvPage title="Home">
      <p data-testid="page-link" className="text-base">
        <span className="text-link underline">What is new</span>
      </p>
      <Shelf name="continue" title="Continue">
        {CARDS.map((card) => (
          <CardOf key={card.id} card={card} accent={card.clip ? 'red' : undefined} />
        ))}
      </Shelf>
      <FocusGroup name="home-buttons" className="flex gap-4">
        <TvButton id="resume" variant="primary">
          Resume
        </TvButton>
        <TvButton id="clear" variant="danger">
          Clear
        </TvButton>
      </FocusGroup>
    </TvPage>
  )
}

function ClipsLayout() {
  usePageAccent('red')
  return <Outlet context={useAsked()} />
}

const TABS = [
  { key: 'new', label: 'New', count: 12 },
  { key: 'queue', label: 'Queue' },
]

function Clips() {
  const navigate = useNavigate()
  const { remove } = useAsked()
  const [tab, setTab] = useState('new')
  useFocusRestore({ ready: true, fallback: ['bread'] })
  return (
    <TvPage title="Clips" tabs={<PillTabs name="tabs" tabs={TABS} value={tab} onChange={setTab} />}>
      <p data-testid="page-link" className="text-base">
        <span className="text-link underline">What is new</span>
      </p>
      <Shelf name="clips" title="New">
        {CARDS.map((card) => (
          <CardOf key={card.id} card={card} accent={card.clip ? undefined : 'app'} />
        ))}
      </Shelf>
      <FocusGroup name="clips-buttons" className="flex gap-4">
        <TvButton id="kept" variant="primary" onSelect={() => navigate('/clips/kept')}>
          Kept
        </TvButton>
        <TvButton id="more" variant="secondary" onSelect={() => navigate('/clips/more')}>
          More Clips
        </TvButton>
        <TvButton id="delete" variant="danger" onSelect={() => remove('every clip')}>
          Delete All
        </TvButton>
      </FocusGroup>
      <TvList name="clip-settings">
        <TvRow id="autoplay" title="Play the next one" checked />
        <TvRow id="forget" title="Forget this list" tone="danger" />
      </TvList>
    </TvPage>
  )
}

function Plain({ title, accent }: { title: string; accent?: 'red' | 'app' }) {
  usePageAccent(accent)
  useFocusRestore({ ready: true })
  return (
    <TvPage title={title}>
      <p data-testid="page-link" className="text-base">
        <span className="text-link underline">What is new</span>
      </p>
      <FocusGroup name="plain-buttons" className="flex gap-4">
        <TvButton id="open" variant="primary">
          Open
        </TvButton>
        <TvButton id="discard" variant="danger">
          Discard
        </TvButton>
      </FocusGroup>
    </TvPage>
  )
}

function Routed({ at }: { at: string }) {
  const [router] = useState(() =>
    createMemoryRouter(
      [
        {
          element: <CouchApp />,
          children: [
            { path: '/', element: <Home /> },
            { path: '/reading', element: <Plain title="Reading" /> },
            {
              path: '/clips',
              element: <ClipsLayout />,
              children: [
                { index: true, element: <Clips /> },
                { path: 'more', element: <Plain title="More Clips" accent="red" /> },
                { path: 'kept', element: <Plain title="Kept" accent="app" /> },
              ],
            },
          ],
        },
      ],
      { initialEntries: [at] },
    ),
  )
  return <RouterProvider router={router} />
}

const meta: Meta = {
  title: 'TV/Accent',
  parameters: { layout: 'fullscreen' },
}

export default meta

export const MixedPage: StoryObj = {
  name: 'Mixed page',
  render: () => <Routed at="/" />,
}

export const WholePage: StoryObj = {
  name: 'Whole page',
  render: () => <Routed at="/clips" />,
}
