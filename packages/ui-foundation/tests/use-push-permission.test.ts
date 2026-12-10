// usePushPermission's rules (src/hooks/use-push-permission.ts) against a
// fake browser and backend: what each device and permission reads as, that
// enable() asks the browser before anything else, subscribes with the
// backend's key and saves it, replaces a subscription made with another
// key, and that disable() drops it on both sides. With the account's
// device list: push off on the server reads unavailable, a device removed
// elsewhere unsubscribes and reads off, and a list that fails reads the
// browser alone.
import { describe, expect, it } from 'vitest'
import type { AppError } from '../src/api/contracts'
import type { PushDevice } from '../src/api/gateway/push'
import { createPushController, type PushEnvironment } from '../src/hooks/use-push-permission'
import { hashEndpoint } from '../src/lib/push-endpoint-hash'
import { pushDeviceRows, removePushDevice, type PushDeviceRow } from '../src/hooks/use-push-devices'

const KEY = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'
const OTHER_KEY = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'

const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='), (c) => c.charCodeAt(0))

class FakeSubscription {
  unsubscribed = false
  constructor(
    readonly endpoint: string,
    key: string,
  ) {
    this.options = { applicationServerKey: bytes(key).buffer, userVisibleOnly: true }
  }
  options: PushSubscriptionOptions
  toJSON(): PushSubscriptionJSON {
    return { endpoint: this.endpoint, expirationTime: null, keys: { p256dh: 'p256dh-key', auth: 'auth-key' } }
  }
  unsubscribe() {
    this.unsubscribed = true
    return Promise.resolve(true)
  }
}

function fake(overrides: Partial<Omit<PushEnvironment, 'api'>> = {}, permission: NotificationPermission = 'default') {
  const log: string[] = []
  let subscription: FakeSubscription | null = null
  let registered: string | undefined
  let answer: NotificationPermission = 'granted'
  const notification = {
    permission,
    requestPermission: () => {
      log.push('ask')
      notification.permission = answer
      return Promise.resolve(answer)
    },
  }
  const registration = {
    get active() {
      return registered ? { scriptURL: `https://app.example${registered}` } : null
    },
    pushManager: {
      getSubscription: () => Promise.resolve(subscription as unknown as PushSubscription | null),
      subscribe: (options?: PushSubscriptionOptionsInit) => {
        const key = btoa(String.fromCharCode(...(options!.applicationServerKey as Uint8Array)))
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=+$/, '')
        log.push(`subscribe ${key === KEY ? 'KEY' : key}`)
        subscription = new FakeSubscription(`https://fcm.googleapis.com/fcm/send/${log.length}`, key)
        return Promise.resolve(subscription as unknown as PushSubscription)
      },
    },
  }
  const saved = new Map<string, number>()
  const env: PushEnvironment = {
    notification,
    serviceWorker: {
      register: (url) => {
        log.push(`register ${url}`)
        registered = url
        return Promise.resolve(registration)
      },
      getRegistration: () => Promise.resolve(registered ? registration : undefined),
      ready: () => Promise.resolve(registration),
      controllerScript: () => undefined,
    },
    pushSupported: true,
    standalone: false,
    appleMobile: false,
    api: {
      getPublicKey: () => {
        log.push('key')
        return Promise.resolve(KEY)
      },
      save: (request) => {
        const id = saved.get(request.endpoint) ?? saved.size + 1
        saved.set(request.endpoint, id)
        log.push(`save ${id}`)
        return Promise.resolve(id)
      },
      remove: (id) => {
        log.push(`remove ${id}`)
        return Promise.resolve()
      },
    },
    ...overrides,
  }
  return {
    env,
    log,
    current: () => subscription,
    subscribeWith(key: string) {
      registered = '/push-sw.js'
      subscription = new FakeSubscription('https://fcm.googleapis.com/fcm/send/old', key)
      return subscription
    },
    answer: (next: NotificationPermission) => {
      answer = next
    },
  }
}

describe('createPushController', () => {
  it('reads an iPhone in a browser tab as needs-install, and on the Home Screen as off', async () => {
    expect(await createPushController(fake({ appleMobile: true }).env).status()).toBe('needs-install')
    expect(await createPushController(fake({ appleMobile: true, standalone: true }).env).status()).toBe('off')
  })

  it('reads a browser without push as unsupported', async () => {
    expect(await createPushController(fake({ pushSupported: false }).env).status()).toBe('unsupported')
    expect(await createPushController(fake({ notification: undefined }).env).status()).toBe('unsupported')
  })

  it('reads a page under MSW as mock, and never asks or registers there', async () => {
    const browser = fake()
    browser.env.serviceWorker!.controllerScript = () => 'https://app.example/mockServiceWorker.js'
    const push = createPushController(browser.env)
    expect(await push.status()).toBe('mock')
    expect(await push.enable()).toBe('mock')
    expect(browser.log).toEqual([])
  })

  it('reads a refusal as blocked, and never asks again', async () => {
    const browser = fake({}, 'denied')
    const push = createPushController(browser.env)
    expect(await push.status()).toBe('blocked')
    expect(await push.enable()).toBe('blocked')
    expect(browser.log).toEqual([])
  })

  it('asks before anything else, then registers, subscribes with the backend key and saves it', async () => {
    const browser = fake()
    const push = createPushController(browser.env)
    expect(await push.status()).toBe('off')
    const pending = push.enable()
    // Asked in the same task as the click, before any await.
    expect(browser.log).toEqual(['ask'])
    expect(await pending).toBe('on')
    expect(browser.log).toEqual(['ask', 'register /push-sw.js', 'key', 'subscribe KEY', 'save 1'])
    expect(await push.status()).toBe('on')
  })

  it('stays off when the person dismisses the prompt, and blocked when they refuse', async () => {
    const browser = fake()
    browser.answer('default')
    expect(await createPushController(browser.env).enable()).toBe('off')
    browser.answer('denied')
    expect(await createPushController(browser.env).enable()).toBe('blocked')
    expect(browser.log).toEqual(['ask', 'ask'])
  })

  it('keeps a subscription made with the same key, and replaces one made with another', async () => {
    const same = fake({}, 'granted')
    same.subscribeWith(KEY)
    expect(await createPushController(same.env).enable()).toBe('on')
    expect(same.log).toEqual(['ask', 'register /push-sw.js', 'key', 'save 1'])

    const other = fake({}, 'granted')
    const old = other.subscribeWith(OTHER_KEY)
    expect(await createPushController(other.env).enable()).toBe('on')
    expect(old.unsubscribed).toBe(true)
    expect(other.log).toContain('subscribe KEY')
  })

  it('turns off on both sides: the backend forgets the device, the browser unsubscribes', async () => {
    const browser = fake({}, 'granted')
    const push = createPushController(browser.env, { serviceWorkerUrl: '/sw/push.js' })
    await push.enable()
    const subscription = browser.current()!
    expect(await push.disable()).toBe('off')
    expect(browser.log.slice(-2)).toEqual(['save 1', 'remove 1'])
    expect(subscription.unsubscribed).toBe(true)
    expect(browser.log).toContain('register /sw/push.js')
  })

  it('turning off a device that was never on does nothing', async () => {
    const browser = fake({}, 'granted')
    expect(await createPushController(browser.env).disable()).toBe('off')
    expect(browser.log).toEqual([])
  })

  // Signing out on a shared device: the next person must not get the last
  // one's reminders. The browser's side goes first, so it holds even when
  // the backend can't be told.
  it('forgets this device on sign-out: unsubscribed, and gone from the account', async () => {
    const browser = fake({}, 'granted')
    const push = createPushController(browser.env)
    await push.enable()
    const subscription = browser.current()!
    await push.forget()
    expect(subscription.unsubscribed).toBe(true)
    expect(browser.log.slice(-2)).toEqual(['save 1', 'remove 1'])
  })

  it('still unsubscribes when the backend fails, and never rejects', async () => {
    const browser = fake({}, 'granted')
    const push = createPushController(browser.env)
    await push.enable()
    const subscription = browser.current()!
    browser.env.api.save = () => Promise.reject({ kind: 'network', message: 'offline' } satisfies AppError)
    await expect(push.forget()).resolves.toBeUndefined()
    expect(subscription.unsubscribed).toBe(true)
  })

  it('forgetting a device with no subscription, or under MSW, does nothing', async () => {
    const none = fake({}, 'granted')
    await createPushController(none.env).forget()
    expect(none.log).toEqual([])
    const mock = fake({}, 'granted')
    mock.env.serviceWorker!.controllerScript = () => 'https://app.example/mockServiceWorker.js'
    await createPushController(mock.env).forget()
    expect(mock.log).toEqual([])
  })
})

// The backend's tests/test_push.py checks its endpoint_hash against the
// same pair: the two sides must agree, or no device finds itself.
const HASH_VECTOR = ['https://fcm.googleapis.com/fcm/send/abc123', '05WsUk2skTnEadK3gumTP-dXSxF6KLphv0QpFkDOJ84'] as const

const listed = async (...endpoints: string[]): Promise<PushDevice[]> =>
  Promise.all(
    endpoints.map(async (endpoint, i) => ({
      id: i + 1,
      name: null,
      createdAt: '2026-11-01T00:00:00Z',
      endpointHash: await hashEndpoint(endpoint),
    })),
  )

describe('createPushController with the device list', () => {
  it('hashes an endpoint as the backend does', async () => {
    expect(await hashEndpoint(HASH_VECTOR[0])).toBe(HASH_VECTOR[1])
  })

  it('reads a backend with push off (the list is a 404) as unavailable', async () => {
    const browser = fake({}, 'granted')
    const notFound: AppError = { kind: 'notfound', message: 'Not Found' }
    browser.env.api.list = () => Promise.reject(notFound)
    expect(await createPushController(browser.env).status()).toBe('unavailable')
  })

  it('unsubscribes quietly and reads off when this device was removed elsewhere', async () => {
    const browser = fake({}, 'granted')
    const old = browser.subscribeWith(KEY)
    browser.env.api.list = () => listed('https://fcm.googleapis.com/fcm/send/another')
    expect(await createPushController(browser.env).status()).toBe('off')
    expect(old.unsubscribed).toBe(true)
    // Nothing is saved or deleted on the server: it's gone there already.
    expect(browser.log).toEqual([])
  })

  it('reads on when this device is in the list, and gives its hash', async () => {
    const browser = fake({}, 'granted')
    const current = browser.subscribeWith(KEY)
    browser.env.api.list = () => listed('https://fcm.googleapis.com/fcm/send/another', current.endpoint)
    const push = createPushController(browser.env)
    expect(await push.status()).toBe('on')
    expect(current.unsubscribed).toBe(false)
    expect(await push.thisDeviceHash()).toBe(await hashEndpoint(current.endpoint))
  })

  it('reads the browser alone when the list fails for another reason', async () => {
    const browser = fake({}, 'granted')
    const current = browser.subscribeWith(KEY)
    const offline: AppError = { kind: 'network', message: 'Network error' }
    browser.env.api.list = () => Promise.reject(offline)
    expect(await createPushController(browser.env).status()).toBe('on')
    expect(current.unsubscribed).toBe(false)
  })

  it('has no hash with no subscription, or where push is out of reach', async () => {
    expect(await createPushController(fake({}, 'granted').env).thisDeviceHash()).toBeNull()
    expect(await createPushController(fake({ pushSupported: false }).env).thisDeviceHash()).toBeNull()
  })
})

describe('the device list', () => {
  const device = (id: number, createdAt: string, endpointHash: string): PushDevice => ({ id, name: null, createdAt, endpointHash })

  it('marks this device and puts it first, then the newest', () => {
    const rows = pushDeviceRows(
      [device(1, '2026-11-03T00:00:00Z', 'a'), device(2, '2026-11-01T00:00:00Z', 'mine'), device(3, '2026-11-05T00:00:00Z', 'c')],
      'mine',
    )
    expect(rows.map((row) => [row.id, row.thisDevice])).toEqual([
      [2, true],
      [3, false],
      [1, false],
    ])
    expect(pushDeviceRows([device(1, '2026-11-03T00:00:00Z', 'a')], null)[0].thisDevice).toBe(false)
  })

  it('removes this device by turning it off, and another on the server', async () => {
    const calls: string[] = []
    const how = {
      disable: async () => void calls.push('disable'),
      remove: async (id: number) => void calls.push(`remove ${id}`),
    }
    const row = (id: number, thisDevice: boolean): PushDeviceRow => ({ ...device(id, '2026-11-01T00:00:00Z', 'x'), thisDevice })
    await removePushDevice(row(4, true), how)
    await removePushDevice(row(5, false), how)
    expect(calls).toEqual(['disable', 'remove 5'])
  })
})
