import type { Meta, StoryObj } from '@/fixtures/types'
import { useEffect, useState, type ComponentProps } from 'react'
import { createPortal } from 'react-dom'
import { createMemoryRouter, Outlet, RouterProvider, useLocation, useNavigate } from 'react-router'
import { FocusGroup, FocusProvider, Focusable, useFocusActions, useFocusedKey, useFocusRestore, useInputMode, type FocusActions } from '.'
import type { Control } from '@/hooks/use-controls'

// The focus engine (docs/plans/tv-kit.md "The Focus Engine") on plain
// boxes, driven in e2e/tv-focus.spec.ts: a rail, a button that opens a trap,
// three rows of unequal length (the first scrolls sideways) and a grid under
// tabs, in a page that scrolls. X removes the focused box of a row. The
// rail's Later is a second page that draws nothing until it is told its
// answer is in (`fixture:ready` on window), so back and a press held
// across a page change can be seen.

type Action = 'remove'
const CONTROLS: readonly Control<Action>[] = [{ action: 'remove', keys: ['x'], buttons: ['west'] }]

const ROWS = [
  { name: 'first', title: 'First Row', count: 12 },
  { name: 'second', title: 'Second Row', count: 2 },
  { name: 'third', title: 'Third Row', count: 5 },
]
const TABS = ['New', 'Saved', 'Done']

function Box({ className = '', ...props }: ComponentProps<typeof Focusable>) {
  return <Focusable {...props} className={`shrink-0 rounded-lg border border-border bg-card p-4 text-left text-card-foreground ${className}`} />
}

function Rail() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (
    <FocusGroup name="rail" enter="current" className="flex w-48 shrink-0 flex-col gap-4 border-r border-border p-6">
      {[
        { key: 'home', label: 'Home', to: '/' },
        { key: 'later', label: 'Later', to: '/later' },
      ].map(({ key, label, to }) => (
        <Box key={key} id={key} current={pathname === to} onSelect={() => navigate(to)}>
          {label}
        </Box>
      ))}
    </FocusGroup>
  )
}

function Row({ name, title, count }: (typeof ROWS)[number]) {
  const [keys, setKeys] = useState(() => Array.from({ length: count }, (_, i) => `${name}-${i + 1}`))
  const focused = useFocusedKey()
  const actions: FocusActions<Action> = {
    remove: () => setKeys((now) => now.filter((key) => key !== focused)),
  }
  if (keys.length === 0) return null
  return (
    <FocusGroup name={name} block actions={actions} className="flex flex-col gap-3">
      <h2 className="text-foreground">{title}</h2>
      <div className="flex gap-4 overflow-x-auto overflow-y-hidden py-3">
        {keys.map((key) => (
          <Box key={key} id={key} className="w-56">
            <span data-focus-ring="" data-focus-lift="" className="block rounded-md bg-muted p-8 text-foreground">
              {key}
            </span>
          </Box>
        ))}
      </div>
    </FocusGroup>
  )
}

function TabsAndGrid() {
  const [tab, setTab] = useState('Saved')
  return (
    <div className="flex flex-col gap-4">
      <FocusGroup name="tabs" enter="current" className="flex gap-4">
        {TABS.map((label) => (
          <Box key={label} id={`tab-${label}`} current={label === tab} onSelect={() => setTab(label)}>
            {label}
          </Box>
        ))}
      </FocusGroup>
      <p className="text-muted-foreground">Showing {tab}</p>
      <FocusGroup name="grid" className="grid grid-cols-4 gap-4">
        {Array.from({ length: 10 }, (_, i) => (
          <Box key={i} id={`grid-${i + 1}`} className="h-32">
            Grid {i + 1}
          </Box>
        ))}
      </FocusGroup>
    </div>
  )
}

function Trap({ onClose }: { onClose: (picked: string) => void }) {
  return createPortal(
    <FocusGroup
      name="trap"
      trap
      enter="first"
      onClose={() => onClose('nothing')}
      role="dialog"
      aria-modal="true"
      aria-label="A Trap"
      className="fixed top-1/3 left-1/3 z-50 flex gap-4 rounded-lg border border-border bg-popover p-8"
    >
      <Box id="trap-delete" onSelect={() => onClose('Delete')}>
        Delete
      </Box>
      <Box id="trap-cancel" start onSelect={() => onClose('Cancel')}>
        Cancel
      </Box>
    </FocusGroup>,
    document.body,
  )
}

function Home() {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState('nothing')
  useFocusRestore({ ready: true, fallback: ['open'] })
  return (
    <>
      <div className="flex items-center gap-4">
        <Box id="open" onSelect={() => setOpen(true)}>
          Open a Trap
        </Box>
        <p className="text-muted-foreground">
          Picked <span data-testid="picked">{picked}</span>
        </p>
      </div>
      {ROWS.map((row) => (
        <Row key={row.name} {...row} />
      ))}
      <TabsAndGrid />
      {open && (
        <Trap
          onClose={(choice) => {
            setPicked(choice)
            setOpen(false)
          }}
        />
      )}
    </>
  )
}

function Later() {
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [presses, setPresses] = useState(0)
  useEffect(() => {
    const onReady = () => setReady(true)
    window.addEventListener('fixture:ready', onReady)
    return () => window.removeEventListener('fixture:ready', onReady)
  }, [])
  useFocusRestore({ ready, fallback: ['later-2'] })
  useFocusActions({ back: { does: 'Back', run: () => void navigate(-1) } })
  if (!ready) return <p className="text-muted-foreground">Loading</p>
  return (
    <FocusGroup name="later-row" className="flex gap-4">
      {[1, 2, 3].map((n) => (
        <Box key={n} id={`later-${n}`} onSelect={() => setPresses((now) => now + 1)}>
          Later {n}
        </Box>
      ))}
      <p className="text-muted-foreground">
        Pressed <span data-testid="presses">{presses}</span>
      </p>
    </FocusGroup>
  )
}

function State() {
  const mode = useInputMode()
  const focused = useFocusedKey()
  return (
    <p className="text-muted-foreground">
      In use: <span data-testid="mode">{mode}</span> · Focused: <span data-testid="focused">{focused ?? 'none'}</span>
    </p>
  )
}

function Screen() {
  return (
    <FocusProvider controls={CONTROLS}>
      <div className="fixed inset-0 flex bg-background text-foreground">
        <Rail />
        <FocusGroup name="content" role="main" className="flex min-w-0 grow flex-col gap-6 overflow-y-auto p-6">
          <h1 className="type-page-title text-foreground">Focus Engine</h1>
          <State />
          <Outlet />
        </FocusGroup>
      </div>
    </FocusProvider>
  )
}

function InRouter() {
  const [router] = useState(() =>
    createMemoryRouter([
      {
        element: <Screen />,
        children: [
          { path: '/', element: <Home /> },
          { path: '/later', element: <Later /> },
        ],
      },
    ]),
  )
  return <RouterProvider router={router} />
}

const meta: Meta = {
  title: 'TV/Focus',
  parameters: { layout: 'fullscreen' },
}

export default meta

export const Engine: StoryObj = { render: () => <InRouter /> }
