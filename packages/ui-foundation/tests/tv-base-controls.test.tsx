// The rows an app lists in a legend or a guide (`BASE_CONTROLS`) are the ones
// FocusProvider binds: rendered with `useControls` watched, it is handed
// those very rows, and no other key or button of the kit's own.
import type { ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Control } from '../src/hooks/use-controls'
import { BASE_CONTROLS, FocusProvider } from '../src/tv/focus'

const { bound } = vi.hoisted(() => ({ bound: [] as Control[] }))
vi.mock('../src/hooks/use-controls', async (original) => ({
  ...(await original<typeof import('../src/hooks/use-controls')>()),
  useControls: ({ controls }: { controls: readonly Control[] }) => {
    bound.push(...controls)
    return { pad: 'none' }
  },
}))
// Drawn on <body>, which there is none of here.
vi.mock('../src/tv/focus/focus-ring', () => ({ FocusRing: () => null }))

const render = (provider: ReactNode) => renderToString(<MemoryRouter>{provider}</MemoryRouter>)
const APP: readonly Control<'queue' | 'menu'>[] = [
  { action: 'queue', keys: ['x'], buttons: ['west'] },
  { action: 'menu', keys: ['m'], buttons: ['start'], remote: 'Hold OK' },
]
// The engine's own rows, which name no action an app sees.
const isInner = ({ action }: Control) => action.startsWith('focus:')
const inputsOf = (rows: readonly Control[]) => [...new Set(rows.flatMap(({ keys = [], buttons = [] }) => [...keys, ...buttons]))].sort()

beforeEach(() => {
  bound.length = 0
})

describe('BASE_CONTROLS', () => {
  it('are the rows the kit binds, ahead of the app’s own', () => {
    render(<FocusProvider controls={APP}>page</FocusProvider>)
    expect(bound.filter((row) => !isInner(row))).toEqual([...BASE_CONTROLS, ...APP])
  })

  it('leave out no key or button the kit answers, with a hold or without', () => {
    render(<FocusProvider>page</FocusProvider>)
    expect(inputsOf(bound)).toEqual(inputsOf(BASE_CONTROLS))
    bound.length = 0
    render(
      <FocusProvider controls={APP} holdSelect="menu">
        page
      </FocusProvider>,
    )
    expect(inputsOf(bound)).toEqual(inputsOf([...BASE_CONTROLS, ...APP]))
  })

  it('each have a name on a remote, no two the same', () => {
    const names = BASE_CONTROLS.map(({ remote }) => remote)
    expect(names).toEqual(['Up', 'Down', 'Left', 'Right', 'OK', 'Back'])
  })
})
