// Error reporting in the browser (src/error-reporting/reporter.ts): each source reports once with reporting on and never with it off,
// expected AppError kinds are never reported, and a report carries no
// query string.
import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it } from 'vitest'
import type { AppError } from '../src/api/contracts'
import type { ClientErrorReport } from '../src/api/gateway/client-errors'
import { toAppError } from '../src/api/gateway/errors'
import {
  createErrorReporter,
  resolveErrorReporting,
  routePattern,
  scrub,
  type ErrorReporter,
} from '../src/error-reporting/reporter'

let uninstall: (() => void) | undefined
afterEach(() => uninstall?.())

const PAGE = 'https://app.example.com/timers/2'

function setUp({
  signedIn = true,
  now = (): number => 0,
  ignore,
  muted,
}: {
  signedIn?: boolean
  now?: () => number
  ignore?: (report: ClientErrorReport) => boolean
  muted?: () => boolean
} = {}) {
  const sent: ClientErrorReport[] = []
  const reporter = createErrorReporter({
    options: { release: 'abc1234', ignore },
    send: (report) => sent.push(report),
    now,
    page: () => PAGE,
    muted,
  })
  reporter.setSignedIn(signedIn)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const target = new EventTarget()
  uninstall = reporter.install(queryClient, target)
  return { sent, reporter, queryClient, target }
}

function windowError(target: EventTarget, error: unknown, event: { message?: string; filename?: string } = {}) {
  target.dispatchEvent(Object.assign(new Event('error'), { error, message: String(error), filename: '', ...event }))
}

function withStack<E extends Error>(error: E, ...frames: string[]): E {
  error.stack = [`${error.name}: ${error.message}`, ...frames].join('\n')
  return error
}

function rejection(target: EventTarget, reason: unknown) {
  target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason }))
}

async function failQuery(queryClient: QueryClient, error: unknown, key = 'widgets') {
  await queryClient.fetchQuery({ queryKey: [key, error], queryFn: () => Promise.reject(error) }).catch(() => {})
}

async function failMutation(queryClient: QueryClient, error: unknown) {
  await queryClient
    .getMutationCache()
    .build(queryClient, { mutationFn: () => Promise.reject(error) })
    .execute(undefined)
    .catch(() => {})
}

describe('resolveErrorReporting', () => {
  it('is off unless the app turns it on', () => {
    expect(resolveErrorReporting(undefined)).toBeNull()
    expect(resolveErrorReporting(false)).toBeNull()
    expect(resolveErrorReporting(true)).toEqual({})
    expect(resolveErrorReporting({ release: 'x' })).toEqual({ release: 'x' })
  })
})

describe('the sources', () => {
  it('reports an uncaught error once, with its stack and the release', () => {
    const { sent, target, reporter } = setUp()
    reporter.setRoute('/widgets/:id')
    const error = new TypeError('Cannot read properties of undefined')
    windowError(target, error)
    windowError(target, error)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({
      source: 'window',
      type: 'TypeError',
      message: 'Cannot read properties of undefined',
      route: '/widgets/:id',
      release: 'abc1234',
    })
    expect(sent[0].stack).toContain('TypeError')
  })

  it('reports an unhandled rejection once, but never one that is an AppError', () => {
    const { sent, target } = setUp()
    rejection(target, toAppError(500, { detail: 'Database is down' }))
    rejection(target, toAppError(422, { detail: [] }))
    expect(sent).toEqual([])
    rejection(target, new Error('lost promise'))
    rejection(target, new Error('lost promise'))
    expect(sent.map((report) => [report.source, report.message])).toEqual([['unhandledrejection', 'lost promise']])
  })

  it('reports a server failure of a query once, with its method and status', async () => {
    const { sent, queryClient } = setUp()
    await failQuery(queryClient, toAppError(503, { detail: 'Database is down' }))
    await failQuery(queryClient, toAppError(503, { detail: 'Database is down' }), 'again')
    expect(sent).toEqual([
      { source: 'query', type: 'ServerError', message: 'Database is down', method: 'GET', status: 503, release: 'abc1234' },
    ])
  })

  it('reports a server failure of a mutation', async () => {
    const { sent, queryClient } = setUp()
    await failMutation(queryClient, toAppError(500, { detail: 'Internal server error' }))
    expect(sent).toMatchObject([{ source: 'mutation', type: 'ServerError', status: 500 }])
  })

  it('never reports auth, notfound, validation, rate_limited or network failures', async () => {
    const { sent, queryClient } = setUp()
    const expected: AppError[] = [
      toAppError(401, { detail: 'Not authenticated' }),
      toAppError(404, { detail: 'Not found' }),
      toAppError(422, { detail: [{ loc: ['body', 'name'], msg: 'required', type: 'missing' }] }),
      toAppError(429, { detail: 'Slow down' }),
      { kind: 'network', message: 'Network error' },
    ]
    for (const [n, error] of expected.entries()) {
      await failQuery(queryClient, error, `q${n}`)
      await failMutation(queryClient, error)
    }
    expect(sent).toEqual([])
  })

  it('reports a crash inside a query function, with its stack and no request', async () => {
    const { sent, queryClient } = setUp()
    await queryClient
      .fetchQuery({
        queryKey: ['crash'],
        queryFn: () => {
          const row = undefined as unknown as { name: string }
          return row.name
        },
      })
      .catch(() => {})
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ source: 'query', type: 'TypeError', release: 'abc1234' })
    expect(sent[0].stack).toContain('TypeError')
    expect(sent[0]).not.toHaveProperty('method')
    expect(sent[0]).not.toHaveProperty('status')
  })

  it('reports a crash inside a mutation function, and a thrown string', async () => {
    const { sent, queryClient } = setUp()
    await failMutation(queryClient, new SyntaxError('Unexpected token < in JSON'))
    await failQuery(queryClient, 'bad row')
    expect(sent).toMatchObject([
      { source: 'mutation', type: 'SyntaxError', message: 'Unexpected token < in JSON' },
      { source: 'query', type: 'Error', message: 'bad row' },
    ])
  })

  it('never reports a query cancelled, aborted or timed out', async () => {
    const { sent, queryClient } = setUp()
    const pending = queryClient
      .fetchQuery({ queryKey: ['slow'], queryFn: () => new Promise<never>(() => {}) })
      .catch(() => {})
    await queryClient.cancelQueries({ queryKey: ['slow'] })
    await pending
    await failQuery(queryClient, new DOMException('The operation was aborted.', 'AbortError'), 'aborted')
    await failQuery(queryClient, new DOMException('The operation timed out.', 'TimeoutError'), 'timed-out')
    await failMutation(queryClient, new DOMException('The operation was aborted.', 'AbortError'))
    expect(sent).toEqual([])
  })

  it('sends nothing while signed out', async () => {
    const { sent, target, queryClient } = setUp({ signedIn: false })
    windowError(target, new Error('boom'))
    await failQuery(queryClient, toAppError(500, { detail: 'x' }))
    expect(sent).toEqual([])
  })

  it('the same error goes again after a minute', () => {
    let clock = 0
    const { sent, target } = setUp({ now: () => clock })
    windowError(target, new Error('boom'))
    clock = 59_000
    windowError(target, new Error('boom'))
    clock = 60_000
    windowError(target, new Error('boom'))
    expect(sent).toHaveLength(2)
  })

  it('stops listening once uninstalled', () => {
    const { sent, target } = setUp()
    uninstall?.()
    uninstall = undefined
    windowError(target, new Error('boom'))
    expect(sent).toEqual([])
  })

  it('reports a route crash through report()', () => {
    const { sent, reporter } = setUp()
    ;(reporter as ErrorReporter).report('route', new RangeError('Invalid time value'))
    expect(sent).toMatchObject([{ source: 'route', type: 'RangeError', message: 'Invalid time value' }])
  })
})

describe("errors that can't be the app's (#205)", () => {
  it("drops Firefox for iOS's injected scripts, whose only frame is the page's own address", () => {
    const { sent, target } = setUp()
    windowError(
      target,
      withStack(new TypeError("undefined is not an object (evaluating 'window.__firefox__.reader')"), `global code@${PAGE}:1:28`),
    )
    windowError(target, withStack(new ReferenceError("Can't find variable: __firefox__")), { filename: PAGE })
    // An earlier route of the same page: the script was injected when the page loaded there.
    windowError(
      target,
      withStack(
        new TypeError("undefined is not an object (evaluating 'window.__firefox__.refresh_youtube_quality_1')"),
        'global code@https://app.example.com/timers/1:1:5',
      ),
    )
    expect(sent).toEqual([])
  })

  it("drops a wallet extension's error, and a rejection from an extension's script", () => {
    const { sent, target } = setUp()
    windowError(
      target,
      withStack(
        new TypeError("undefined is not an object (evaluating 'window.ethereum.selectedAddress = undefined')"),
        `global code@${PAGE}:1:1`,
      ),
    )
    rejection(target, withStack(new Error('wallet locked'), '    at connect (chrome-extension://abcdef/inpage.js:1:2400)'))
    rejection(target, withStack(new Error('wallet locked'), 'connect@moz-extension://1234/inpage.js:1:9'))
    rejection(target, withStack(new Error('wallet locked'), 'connect@safari-web-extension://1234/inpage.js:1:9'))
    expect(sent).toEqual([])
  })

  it('drops `Script error.` from a script on another origin, which says nothing else', () => {
    const { sent, target } = setUp()
    windowError(target, null, { message: 'Script error.' })
    expect(sent).toEqual([])
  })

  it('keeps an error with a frame in the app\'s scripts, even beside injected frames', () => {
    const { sent, target } = setUp()
    windowError(target, withStack(new TypeError('x is undefined'), '    at f (https://app.example.com/assets/index-abc.js:1:200)'))
    windowError(
      target,
      withStack(new TypeError('y is undefined'), `g@${PAGE}:1:1`, 'f@https://app.example.com/assets/index-abc.js:1:200'),
    )
    windowError(target, withStack(new TypeError('z is undefined'), '    at f (http://localhost:5180/src/routes/widgets.tsx:4:2)'))
    expect(sent.map((report) => report.message)).toEqual(['x is undefined', 'y is undefined', 'z is undefined'])
  })

  it("keeps an error with no location at all, as a thrown string: it may be the app's", () => {
    const { sent, target } = setUp()
    windowError(target, 'something odd')
    rejection(target, 'lost promise')
    expect(sent.map((report) => report.source)).toEqual(['window', 'unhandledrejection'])
  })

  it('never filters a route crash, a query or a mutation by where it was thrown', async () => {
    const { sent, reporter, queryClient } = setUp()
    reporter.report('route', withStack(new Error('render failed'), `global code@${PAGE}:1:1`))
    await failQuery(queryClient, toAppError(500, { detail: 'Database is down' }))
    await failMutation(queryClient, toAppError(500, { detail: 'Internal server error' }))
    expect(sent.map((report) => report.source)).toEqual(['route', 'query', 'mutation'])
  })

  it("drops what the app's `ignore` says to, from any source", async () => {
    const { sent, target, queryClient } = setUp({ ignore: (report) => report.message.includes('ResizeObserver') })
    windowError(target, new Error('ResizeObserver loop completed with undelivered notifications.'))
    windowError(target, new Error('boom'))
    await failQuery(queryClient, toAppError(500, { detail: 'ResizeObserver is down' }))
    expect(sent.map((report) => report.message)).toEqual(['boom'])
  })

  it('sends nothing while muted (the page reloading onto a new build)', () => {
    let muted = true
    const { sent, target } = setUp({ muted: () => muted })
    windowError(target, new Error('boom'))
    muted = false
    windowError(target, new Error('boom'))
    expect(sent).toHaveLength(1)
  })
})

describe('what a report never holds', () => {
  it('cuts query strings and fragments from the message and the stack, keeping line numbers', () => {
    const { sent, target } = setUp()
    const error = new Error('Failed to load https://app.example.com/widgets?search=alice#row-3')
    error.stack = 'Error: x\n    at load (https://app.example.com/assets/index.js?v=secret:12:34)'
    windowError(target, error)
    expect(sent[0].message).toBe('Failed to load https://app.example.com/widgets')
    expect(sent[0].stack).toBe('Error: x\n    at load (https://app.example.com/assets/index.js:12:34)')
    expect(JSON.stringify(sent)).not.toMatch(/alice|secret|row-3/)
  })

  it('caps the length', () => {
    expect(scrub('x'.repeat(3000), 2000)).toHaveLength(2000)
  })
})

describe('routePattern', () => {
  it('puts the route params back as names', () => {
    expect(routePattern('/widgets/7/edit', { id: '7' })).toBe('/widgets/:id/edit')
    expect(routePattern('/people/alice%20b', { slug: 'alice b' })).toBe('/people/:slug')
    expect(routePattern('/files/a/b/c', { '*': 'a/b/c' })).toBe('/files/*')
    expect(routePattern('/widgets', {})).toBe('/widgets')
  })
})
