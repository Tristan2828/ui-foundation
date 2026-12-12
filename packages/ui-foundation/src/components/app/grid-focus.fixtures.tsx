import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { ImageIcon, LayoutGridIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Button } from '@/components/ui/button'
import { useControls, type Control } from '@/hooks/use-controls'
import { useGridFocus } from '@/hooks/use-grid-focus'
import { Artwork } from './artwork'
import { DataTable, type DataTableCardLayout } from './data-table'

// useGridFocus on DataTable's covers (docs/foundation/controls.md "A grid
// of cards"), driven with fakeGamepad in e2e/grid-focus.spec.ts: a wall of
// placeholder covers in two runs that wraps with the width. The screen
// declares its own controls: the D-pad and the left stick move the ring,
// A presses the focused cover's Open button (its main control), which
// shows that item in place of the wall; B (or Back) brings the wall back,
// and the ring returns to the remembered cover. A line says what was
// opened and which key is focused.

type Item = { id: number; title: string; shelf: 'First shelf' | 'Second shelf'; hue: number }

const ITEMS: Item[] = Array.from({ length: 24 }, (_, i) => ({
  id: i + 1,
  title: `Item ${i + 1}`,
  shelf: i < 14 ? 'First shelf' : 'Second shelf',
  hue: (i * 37) % 360,
}))

// Covers drawn in the page itself (data: URIs), so the story needs no network.
const cover = (hue: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 3"><rect width="2" height="3" fill="hsl(${hue} 30% 60%)"/></svg>`,
  )}`

type Action = 'up' | 'down' | 'left' | 'right' | 'open' | 'back'

const CONTROLS: readonly Control<Action>[] = [
  { action: 'up', buttons: ['up', 'lsUp'], repeat: true, does: 'Move' },
  { action: 'down', buttons: ['down', 'lsDown'], repeat: true, does: 'Move' },
  { action: 'left', buttons: ['left', 'lsLeft'], repeat: true, does: 'Move' },
  { action: 'right', buttons: ['right', 'lsRight'], repeat: true, does: 'Move' },
  { action: 'open', buttons: ['south'], does: 'Open' },
  { action: 'back', buttons: ['east'], does: 'Back' },
]

const COLUMNS: LegacyColumnDef<Item, unknown>[] = [{ id: 'title', header: 'Title', cell: ({ row }) => row.original.title }]
const noop = () => {}

function CoverWall({ onOpen }: { onOpen: (item: Item) => void }) {
  const grid = useGridFocus({ rememberAs: 'fixtures:wall' })
  const [focused, setFocused] = useState<string | null>(null)
  const { pad } = useControls({
    controls: CONTROLS,
    onAction: (action) => {
      if (action === 'open') grid.press()
      else if (action !== 'back') grid.move(action)
      setFocused(grid.focusedKey())
    },
  })
  // Coming back: the ring on the remembered cover, once a pad is there.
  useEffect(() => {
    if (pad === 'connected') grid.restore()
  }, [pad, grid])
  const layouts: DataTableCardLayout<Item>[] = [
    {
      id: 'wall',
      label: 'Covers',
      icon: LayoutGridIcon,
      size: 'sm',
      aspect: '2:3',
      renderCard: (item) => (
        <article className="flex flex-col gap-1.5">
          <Artwork aspect="2:3" src={cover(item.hue)} placeholderIcon={ImageIcon} placeholderLabel={item.title} />
          <span className="font-medium text-foreground">{item.title}</span>
          <span>
            <Button size="sm" variant="outline" data-grid-main onClick={() => onOpen(item)}>
              Open <span className="sr-only">{item.title}</span>
            </Button>
          </span>
        </article>
      ),
    },
  ]
  return (
    <>
      <p className="text-sm text-muted-foreground">
        Pad: <span data-testid="pad-state">{pad}</span> · Focused: <span data-testid="focused-key">{focused ?? 'none'}</span>
      </p>
      <DataTable<Item>
        header={false}
        groupBy={(item) => ({ key: item.shelf, label: item.shelf })}
        columns={COLUMNS}
        layouts={layouts}
        layout="wall"
        onLayoutChange={noop}
        data={ITEMS}
        total={ITEMS.length}
        page={1}
        pageSize={50}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        error={null}
        onRetry={noop}
        getRowId={(row) => String(row.id)}
        emptyTitle="Nothing here yet"
      />
    </>
  )
}

function Opened({ item, onBack }: { item: Item; onBack: () => void }) {
  useControls({ controls: CONTROLS, onAction: (action) => action === 'back' && onBack() })
  return (
    <div className="flex flex-col items-start gap-3">
      <p data-testid="opened">Opened {item.title}</p>
      <Button variant="outline" onClick={onBack}>
        Back
      </Button>
    </div>
  )
}

function WallScreen() {
  const [open, setOpen] = useState<Item | null>(null)
  return (
    <div className="flex flex-col gap-4 p-6">
      <h1 className="type-page-title text-foreground">Wall</h1>
      {open ? <Opened item={open} onBack={() => setOpen(null)} /> : <CoverWall onOpen={setOpen} />}
    </div>
  )
}

function InRouter({ element }: { element: React.ReactNode }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element }]))
  return <RouterProvider router={router} />
}

const meta: Meta = {
  title: 'app/GridFocus',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

export const Wall: StoryObj = { render: () => <InRouter element={<WallScreen />} /> }
