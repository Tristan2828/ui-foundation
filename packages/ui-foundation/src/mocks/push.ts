// MSW handlers for /push/* (openapi/foundation.yaml), for an app whose
// contract has them. Like the reference backend they need the mock
// session, a device subscribing again gets its id back and keeps its name
// and date, and the list never holds an endpoint. Nothing is ever sent:
// under MSW, usePushPermission reads 'mock' and never subscribes, since
// MSW's own worker holds the page, so a test send just answers 204.
// seedMockPushDevices puts devices in the list for a fixture or a spec.
import { http, HttpResponse } from 'msw'
import type { components } from '@/api/schema'
import { hashEndpoint } from '@/lib/push-endpoint-hash'
import { isMockAuthenticated } from './auth'

type PushSubscriptionRequest = components['schemas']['PushSubscriptionRequest']
type PushDevice = components['schemas']['PushDevice']

/** RFC 8291's example key: a valid P-256 point, and nobody's real one. */
export const MOCK_PUSH_PUBLIC_KEY =
  'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'

type Stored = { id: number; request: PushSubscriptionRequest; name: string | null; createdAt: string }

let subscriptions = new Map<string, Stored>()
let nextId = 1

/** What POST /push/subscriptions has saved since the last reset. */
export function getMockPushSubscriptions(): readonly PushSubscriptionRequest[] {
  return [...subscriptions.values()].map(({ request }) => request)
}

/** A device to put in the mock list: a name (null reads "Unknown device") and when it was added. */
export type MockPushDevice = { name: string | null; createdAt: string; endpoint?: string }

/** Puts devices in the list (after a reset, say), each with an endpoint of its own unless given one. */
export function seedMockPushDevices(devices: readonly MockPushDevice[]): void {
  for (const device of devices) {
    const id = nextId++
    const endpoint = device.endpoint ?? `https://fcm.googleapis.com/fcm/send/mock-${id}`
    subscriptions.set(endpoint, {
      id,
      request: { endpoint, keys: { p256dh: 'mock-p256dh', auth: 'mock-auth' } },
      name: device.name,
      createdAt: device.createdAt,
    })
  }
}

export function resetMockPush(): void {
  subscriptions = new Map()
  nextId = 1
}

const unauthorized = () => HttpResponse.json({ detail: 'Not authenticated' }, { status: 401 })
const notFound = () => HttpResponse.json({ detail: 'No such subscription.' }, { status: 404 })

const byId = (id: unknown) => [...subscriptions.values()].find((stored) => String(stored.id) === id)

async function device(stored: Stored): Promise<PushDevice> {
  return { id: stored.id, name: stored.name, createdAt: stored.createdAt, endpointHash: await hashEndpoint(stored.request.endpoint) }
}

export const pushHandlers = [
  http.get('*/api/push/public-key', () =>
    isMockAuthenticated() ? HttpResponse.json({ publicKey: MOCK_PUSH_PUBLIC_KEY }) : unauthorized(),
  ),
  http.get('*/api/push/subscriptions', async () => {
    if (!isMockAuthenticated()) return unauthorized()
    const newest = [...subscriptions.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
    return HttpResponse.json(await Promise.all(newest.map(device)))
  }),
  http.post('*/api/push/subscriptions', async ({ request }) => {
    if (!isMockAuthenticated()) return unauthorized()
    const body = (await request.json()) as PushSubscriptionRequest
    const known = subscriptions.get(body.endpoint)
    const id = known?.id ?? nextId++
    subscriptions.set(body.endpoint, {
      id,
      request: body,
      name: known?.name ?? null,
      createdAt: known?.createdAt ?? new Date().toISOString(),
    })
    return HttpResponse.json({ id }, { status: 201 })
  }),
  http.patch('*/api/push/subscriptions/:id', async ({ params, request }) => {
    if (!isMockAuthenticated()) return unauthorized()
    const stored = byId(params.id)
    if (!stored) return notFound()
    const name = String(((await request.json()) as { name?: unknown }).name ?? '').trim()
    if (!name || name.length > 60) {
      return HttpResponse.json(
        { detail: [{ loc: ['body', 'name'], msg: name ? 'At most 60 characters.' : 'Required', type: 'value_error' }] },
        { status: 422 },
      )
    }
    stored.name = name
    return HttpResponse.json(await device(stored))
  }),
  http.post('*/api/push/subscriptions/:id/test', ({ params }) => {
    if (!isMockAuthenticated()) return unauthorized()
    return byId(params.id) ? new HttpResponse(null, { status: 204 }) : notFound()
  }),
  http.delete('*/api/push/subscriptions/:id', ({ params }) => {
    if (!isMockAuthenticated()) return unauthorized()
    const stored = byId(params.id)
    if (!stored) return notFound()
    subscriptions.delete(stored.request.endpoint)
    return new HttpResponse(null, { status: 204 })
  }),
]
