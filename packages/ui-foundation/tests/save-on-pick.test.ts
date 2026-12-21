// SaveOnPick and EntityView's switch fact, picked: what is sent, what the
// control is told and what the line under it says. Run against a small
// stand-in for React's hooks, as use-action.test.ts is, since these tests
// have no DOM; e2e/save-on-pick.spec.ts has them in a browser.
import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const slots: unknown[] = []
let slot = 0
let effects: (() => void | (() => void))[] = []

vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>()
  const kept = <T,>(first: () => T) => {
    const index = slot++
    if (!(index in slots)) slots[index] = first()
    return index
  }
  return {
    ...react,
    useState: <T,>(initial: T) => {
      const index = kept(() => initial)
      return [slots[index] as T, (value: T) => void (slots[index] = value)]
    },
    useRef: <T,>(initial: T) => slots[kept(() => ({ current: initial }))],
    useCallback: <T,>(fn: T) => slots[kept(() => fn)],
    useId: () => 'line',
    useContext: () => false,
    useEffect: (effect: () => void) => void effects.push(effect),
  }
})
const failedToast = vi.fn()
vi.mock('../src/components/app/notify', () => ({ notify: { failed: failedToast } }))

const { SaveOnPick } = await import('../src/components/app/save-on-pick')
const { ActionError } = await import('../src/components/app/action-error')
const { FactSwitch } = await import('../src/components/app/fact-extras')
const { Switch } = await import('../src/components/ui/switch')
type Control = import('../src/components/app/save-on-pick').SaveOnPickControl<string>
type Props = import('../src/components/app/save-on-pick').SaveOnPickProps<string>
type Line = { id?: string; action: { error: string | null; pending: boolean; retry?: () => Promise<unknown> } }

function find(node: ReactNode, type: unknown): ReactElement | undefined {
  if (Array.isArray(node)) {
    for (const child of node as ReactNode[]) {
      const found = find(child, type)
      if (found) return found
    }
    return undefined
  }
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined
  return node.type === type ? node : find(node.props.children, type)
}

let unmounts: (() => void)[] = []
// One render: the hooks from the first slot, then the effects.
function draw(component: () => ReactNode): ReactNode {
  slot = 0
  effects = []
  const tree = component()
  unmounts = effects.map((effect) => effect()).filter((undo) => undo !== undefined)
  return tree
}
const unmount = () => unmounts.forEach((undo) => undo())
const settled = () => new Promise((resolve) => setTimeout(resolve, 0))
const lineOf = (tree: ReactNode) => find(tree, ActionError)!.props as Line

function renderPick(props: Omit<Props, 'children'>) {
  let control!: Control
  const tree = draw(() => SaveOnPick<string>({ ...props, children: (given) => void (control = given) }))
  return { control, line: lineOf(tree) }
}

beforeEach(() => {
  slots.length = 0
  failedToast.mockClear()
})

describe('SaveOnPick', () => {
  it('says why a pick was refused, and ties the line to the control', async () => {
    const save = vi.fn(() => Promise.reject(new Error('Not on a Sunday')))
    const props = { save }
    expect(renderPick(props).control).toMatchObject({ pending: false, invalid: false, describedBy: undefined })
    renderPick(props).control.pick('Sun')
    expect(renderPick(props).control.pending).toBe(true)
    await settled()
    const { control, line } = renderPick(props)
    expect(save).toHaveBeenCalledExactlyOnceWith('Sun')
    expect(control).toMatchObject({ pending: false, invalid: true, describedBy: 'line' })
    expect(line).toMatchObject({ id: 'line', action: { error: 'Not on a Sunday', pending: false } })
    expect(failedToast).not.toHaveBeenCalled()
  })

  it('Try Again sends the same value, the line staying until it works', async () => {
    const save = vi.fn<(value: string) => Promise<unknown>>().mockRejectedValueOnce(new Error('No answer')).mockResolvedValue(undefined)
    renderPick({ save }).control.pick('Sun')
    await settled()
    void renderPick({ save }).line.action.retry!()
    expect(renderPick({ save }).line.action).toMatchObject({ error: 'No answer', pending: true })
    await settled()
    expect(save.mock.calls).toEqual([['Sun'], ['Sun']])
    expect(renderPick({ save }).line.action).toMatchObject({ error: null, pending: false })
    expect(renderPick({ save }).control).toMatchObject({ invalid: false, describedBy: undefined })
  })

  it('a new pick clears the line at once', async () => {
    const save = vi.fn<(value: string) => Promise<unknown>>().mockRejectedValueOnce(new Error('No answer')).mockResolvedValue(undefined)
    renderPick({ save }).control.pick('Sun')
    await settled()
    renderPick({ save }).control.pick('Sat')
    expect(renderPick({ save })).toMatchObject({ control: { pending: true, invalid: false }, line: { action: { error: null } } })
    await settled()
    expect(save).toHaveBeenLastCalledWith('Sat')
  })

  it('check refuses with nothing sent and no Try Again, and the next pick clears it', async () => {
    const save = vi.fn(() => Promise.resolve())
    const props = { save, check: (value: string) => (value === '' ? 'Keep at least one day' : null) }
    renderPick(props).control.pick('')
    const { control, line } = renderPick(props)
    expect(save).not.toHaveBeenCalled()
    expect(control).toMatchObject({ pending: false, invalid: true, describedBy: 'line' })
    expect(line.action.error).toBe('Keep at least one day')
    expect(line.action.retry).toBeUndefined()
    control.pick('Sat')
    expect(renderPick(props).line.action.error).toBeNull()
    await settled()
    expect(save).toHaveBeenCalledExactlyOnceWith('Sat')
  })

  it('gone while it saves, a refusal is a toast', async () => {
    let refuse!: (reason: Error) => void
    const save = () => new Promise((_, reject) => (refuse = reject))
    renderPick({ save, failed: "Couldn't change Days" }).control.pick('Sun')
    unmount()
    refuse(new Error('No answer'))
    await settled()
    expect(failedToast).toHaveBeenCalledExactlyOnceWith("Couldn't change Days: No answer")
  })
})

describe("EntityView's switch fact", () => {
  type Fact = Parameters<typeof FactSwitch>[0]['fact']

  // FactSwitch draws a SaveOnPick: both in one go, their hooks in turn.
  function renderFact(fact: Fact) {
    const tree = draw(() => {
      const outer = FactSwitch({ fact, label: 'Shared' })
      return SaveOnPick(find(outer, SaveOnPick)!.props as SaveOnPickPropsOfFact)
    })
    return { control: find(tree, Switch)!.props as SwitchProps, line: lineOf(tree) }
  }
  type SaveOnPickPropsOfFact = import('../src/components/app/save-on-pick').SaveOnPickProps<boolean>
  type SwitchProps = { checked: boolean; onCheckedChange: (on: boolean) => void; 'aria-describedby'?: string; 'aria-busy'?: boolean }

  it('goes back when its save rejects, with the reason and Try Again', async () => {
    const onCheckedChange = vi.fn(() => Promise.reject(new Error('Ask its owner')))
    const fact: Fact = { kind: 'switch', checked: false, onCheckedChange }
    renderFact(fact).control.onCheckedChange(true)
    expect(renderFact(fact).control).toMatchObject({ checked: true, 'aria-busy': true })
    await settled()
    const { control, line } = renderFact(fact)
    expect(control).toMatchObject({ checked: false, 'aria-describedby': 'line' })
    expect(line.action.error).toBe('Ask its owner')
    void line.action.retry!()
    await settled()
    expect(onCheckedChange.mock.calls).toEqual([[true], [true]])
  })

  it('shows nothing for a screen that keeps the refusal to itself', async () => {
    const fact: Fact = { kind: 'switch', checked: false, onCheckedChange: () => Promise.reject(new Error('x')).catch(() => undefined) }
    renderFact(fact).control.onCheckedChange(true)
    await settled()
    expect(renderFact(fact)).toMatchObject({ control: { checked: false }, line: { action: { error: null } } })
  })
})
