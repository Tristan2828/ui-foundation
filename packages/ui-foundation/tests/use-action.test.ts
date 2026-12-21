// useAction with two runs at once (a button not disabled while pending):
// `pending` stays true until the latest run settles, and the latest run's
// outcome is the one shown. Run against a small stand-in for React's
// hooks, since these tests have no DOM to render into.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const slots: unknown[] = []
let slot = 0

vi.mock('react', () => ({
  useState: <T,>(initial: T) => {
    const index = slot++
    if (!(index in slots)) slots[index] = initial
    const set = (value: T) => {
      slots[index] = value
    }
    return [slots[index] as T, set]
  },
  useRef: <T,>(initial: T) => {
    const index = slot++
    if (!(index in slots)) slots[index] = { current: initial }
    return slots[index]
  },
  useCallback: <T,>(fn: T) => {
    const index = slot++
    if (!(index in slots)) slots[index] = fn
    return slots[index]
  },
  useEffect: (effect: () => void) => {
    slot++
    effect()
  },
}))

const { useAction } = await import('../src/hooks/use-action')

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

// Each call is a render: the hook's state as it would be drawn now.
function renderAction(action: (n: number) => Promise<number>) {
  return () => {
    slot = 0
    return useAction(action)
  }
}

beforeEach(() => {
  slots.length = 0
})

describe('useAction with overlapping runs', () => {
  it('stays pending until the latest run settles, when the first settles first', async () => {
    const calls = [deferred<number>(), deferred<number>()]
    let n = 0
    const render = renderAction(() => calls[n++].promise)
    const first = render().run(1)
    const second = render().run(2)
    calls[0].resolve(1)
    await first
    expect(render().pending).toBe(true)
    calls[1].resolve(2)
    await second
    expect(render().pending).toBe(false)
  })

  it("shows the latest run's outcome, not an earlier run's failure", async () => {
    const calls = [deferred<number>(), deferred<number>()]
    let n = 0
    const render = renderAction(() => calls[n++].promise)
    const first = render().run(1)
    const second = render().run(2)
    calls[0].reject(new Error('The first failed'))
    expect(await first).toEqual({ ok: false, error: 'The first failed' })
    expect(render().error).toBeNull()
    expect(render().pending).toBe(true)
    calls[1].resolve(2)
    await second
    expect(render()).toMatchObject({ pending: false, error: null })
  })

  it('a single run still ends pending, and shows its failure', async () => {
    const call = deferred<number>()
    const render = renderAction(() => call.promise)
    const run = render().run(1)
    expect(render().pending).toBe(true)
    call.reject(new Error('Nope'))
    await run
    expect(render()).toMatchObject({ pending: false, error: 'Nope' })
  })

  it('keeps the reason while it is tried again, and clears it once that works', async () => {
    const calls = [deferred<number>(), deferred<number>()]
    let n = 0
    const render = renderAction(() => calls[n++].promise)
    const run = render().run(1)
    calls[0].reject(new Error('Nope'))
    await run
    const retry = render().retry()
    expect(render()).toMatchObject({ pending: true, error: 'Nope' })
    calls[1].resolve(2)
    await retry
    expect(render()).toMatchObject({ pending: false, error: null })
  })
})
