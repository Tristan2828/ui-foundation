import type { Meta, StoryObj } from '@/fixtures/types'
import { useEffect, useState, type ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { OnScreenKeyboard, TextEntry, TvTextField } from '.'
import type { Control } from '@/hooks/use-controls'
import { Focusable, FocusGroup, FocusProvider, useFocusRestore } from '../focus'

// Typing from a couch, driven in e2e/tv-typing.spec.ts: the search layout in
// a page beside its results, and the full layout in a TextEntry a button
// opens, there with a TV's own remote too. The results and the button are
// plain boxes.

type Action = 'secondary' | 'menu' | 'shift' | 'symbols'
const CONTROLS: readonly Control<Action>[] = [
  { action: 'secondary', keys: ['y'], buttons: ['north'] },
  { action: 'menu', keys: ['F2'], buttons: ['start'], remote: 'Hold OK' },
  { action: 'shift', buttons: ['l2'] },
  { action: 'symbols', buttons: ['r2'] },
]

const TITLES = ['Harbor Light', 'The Long Orchard', 'Paper Comets', 'Night Ferry', 'A Map of Rain', 'Copper Season']

const BOX = 'rounded-lg border border-border bg-card p-4 text-left text-lg text-card-foreground'

// What TvShell does for a couch app.
function useCouchSize() {
  useEffect(() => {
    const root = document.documentElement
    const density = root.dataset.density
    root.dataset.tv = ''
    root.dataset.density = 'extra-large'
    return () => {
      delete root.dataset.tv
      if (density) root.dataset.density = density
      else delete root.dataset.density
    }
  }, [])
}

function Search() {
  const [query, setQuery] = useState('')
  const [searched, setSearched] = useState('nothing')
  const found = TITLES.filter((title) => title.toLowerCase().includes(query.trim()))
  useFocusRestore({ ready: true, fallback: ['keys:0:0'] })
  return (
    <div className="flex gap-12">
      <div className="flex shrink-0 flex-col gap-6">
        <TvTextField id="query" label="Search" placeholder="Search titles" value={query} onChange={setQuery} onSubmit={setSearched} />
        <OnScreenKeyboard name="keys" layout="search" submitLabel="Search" value={query} onChange={setQuery} onSubmit={setSearched} />
        <p className="text-muted-foreground">
          Searched for <span data-testid="searched">{searched}</span>
        </p>
      </div>
      <FocusGroup name="results" className="flex grow flex-col gap-4">
        {found.map((title) => (
          <Focusable key={title} id={title} className={BOX}>
            {title}
          </Focusable>
        ))}
      </FocusGroup>
    </div>
  )
}

function Rename() {
  const [name, setName] = useState('')
  const [open, setOpen] = useState(false)
  const [ended, setEnded] = useState('nothing')
  useFocusRestore({ ready: true, fallback: ['rename'] })
  const end = (how: string) => (text: string) => {
    if (how === 'Saved') setName(text)
    setEnded(`${how} "${text}"`)
    setOpen(false)
  }
  return (
    <div className="flex flex-col items-start gap-6">
      <Focusable id="rename" onSelect={() => setOpen(true)} className={BOX}>
        Name the Shelf
      </Focusable>
      <p className="text-muted-foreground">
        Last: <span data-testid="ended">{ended}</span>
      </p>
      <TextEntry
        open={open}
        label="Shelf Name"
        value={name}
        layout="full"
        submitLabel="Save"
        autoCapitalize="first"
        onSubmit={end('Saved')}
        onCancel={end('Cancelled')}
      />
    </div>
  )
}

function Screen({ title, remote = false, children }: { title: string; remote?: boolean; children: ReactNode }) {
  useCouchSize()
  return (
    <FocusProvider controls={CONTROLS} remote={remote} holdSelect={remote ? 'menu' : undefined}>
      <FocusGroup name="content" role="main" className="fixed inset-0 flex flex-col gap-8 overflow-y-auto bg-background p-12 text-foreground">
        <h1 className="type-page-title">{title}</h1>
        {children}
      </FocusGroup>
    </FocusProvider>
  )
}

function InRouter({ children }: { children: ReactNode }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: children }]))
  return <RouterProvider router={router} />
}

const meta: Meta = {
  title: 'TV/Typing',
  parameters: { layout: 'fullscreen' },
}

export default meta

export const SearchLayout: StoryObj = {
  render: () => (
    <InRouter>
      <Screen title="Search">
        <Search />
      </Screen>
    </InRouter>
  ),
}

export const FullLayout: StoryObj = {
  render: () => (
    <InRouter>
      <Screen title="Shelves">
        <Rename />
      </Screen>
    </InRouter>
  ),
}

export const FullLayoutRemote: StoryObj = {
  render: () => (
    <InRouter>
      <Screen title="Shelves" remote>
        <Rename />
      </Screen>
    </InRouter>
  ),
}
