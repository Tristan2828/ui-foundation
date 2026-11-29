import type { Meta, StoryObj } from '@/fixtures/types'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import type { AppError } from '@/api/contracts'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { PushDeviceRow, PushDevices } from '@/hooks/use-push-devices'
import type { PushPermission, PushStatus } from '@/hooks/use-push-permission'
import { NotificationDevices, TestNotificationSetting, ThisDeviceSetting } from './notification-settings'
import { SettingsCard } from './settings-page'

// The notification settings' three rows in every state, each in a
// SettingsCard as a settings page puts them, so axe, the token check and
// the glyph check measure each in both themes (e2e/fixtures-visual.spec.ts),
// and e2e/notification-settings.spec.ts drives them. A real page passes
// usePushPermission() and lets each row fetch its devices; these pass both
// as they would be. The devices are made up.
// - Card: the three together, on, with three devices (one this one).
// - ThisDevice: the switch in each status.
// - TestSent, TestRateLimited, TestGone, TestFailed: Send a Test pressed
//   on load, with each answer.
// - DevicesLoading, DevicesEmpty, DevicesError, DevicesUnavailable,
//   DevicesOne, DevicesMany (a 60-character name and one with none).

const push = (status: PushStatus | undefined, extra: Partial<PushPermission> = {}): PushPermission => ({
  status,
  pending: false,
  error: null,
  enable: () => {},
  disable: () => {},
  thisDeviceHash: 'this-device',
  ...extra,
})

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const PHONE: PushDeviceRow = {
  id: 3,
  name: 'iPhone, Home Screen app',
  createdAt: '2026-11-25T15:00:00Z',
  endpointHash: 'this-device',
  thisDevice: true,
}
const LAPTOP: PushDeviceRow = { id: 2, name: 'Windows, Chrome', createdAt: '2026-11-02T15:00:00Z', endpointHash: 'b', thisDevice: false }
const OLD: PushDeviceRow = { id: 1, name: null, createdAt: '2026-10-28T15:00:00Z', endpointHash: 'c', thisDevice: false }
const LONG: PushDeviceRow = {
  id: 4,
  name: 'The tablet on the kitchen wall beside the calendar and clock',
  createdAt: '2026-11-10T15:00:00Z',
  endpointHash: 'd',
  thisDevice: false,
}

type FakeOptions = {
  devices?: PushDeviceRow[] | undefined
  error?: AppError
  unavailable?: boolean
  test?: AppError
}

// A PushDevices that keeps its own list: renames and removes land after a
// short wait, and Send a Test answers as told.
function useFakeDevices({ devices: initial, error, unavailable = false, test }: FakeOptions): PushDevices {
  const [devices, setDevices] = useState(initial)
  return {
    devices: unavailable || error ? undefined : devices,
    error: error ?? null,
    unavailable,
    refetch: () => {},
    rename: async (id, name) => {
      await wait(150)
      setDevices((current) => current?.map((device) => (device.id === id ? { ...device, name } : device)))
    },
    remove: async (gone) => {
      await wait(150)
      setDevices((current) => current?.filter((device) => device.id !== gone.id))
    },
    sendTest: async () => {
      await wait(150)
      if (test) throw test
    },
  }
}

// Editing in place needs a data router (its leave prompt).
function InRouter({ children }: { children: ReactNode }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/settings/notifications', element: children }], {
    initialEntries: ['/settings/notifications'],
  }))
  return (
    <TooltipProvider>
      <div className="max-w-3xl">
        <RouterProvider router={router} />
      </div>
      <Toaster />
    </TooltipProvider>
  )
}

function Card() {
  const permission = push('on')
  const devices = useFakeDevices({ devices: [PHONE, LAPTOP, OLD] })
  return (
    <SettingsCard>
      <ThisDeviceSetting push={permission} />
      <TestNotificationSetting push={permission} devices={devices} />
      <NotificationDevices push={permission} devices={devices} />
    </SettingsCard>
  )
}

const SWITCH_STATES: { label: string; push: PushPermission }[] = [
  { label: 'Off', push: push('off') },
  { label: 'On', push: push('on') },
  { label: 'Turning on', push: push('off', { pending: true }) },
  { label: 'Failed', push: push('off', { error: "Couldn't reach the app. Check the connection and try again." }) },
  { label: 'Working it out', push: push(undefined) },
  { label: 'Refused', push: push('blocked') },
  { label: 'iPhone in a browser tab', push: push('needs-install') },
  { label: 'No push in this browser', push: push('unsupported') },
  { label: 'Mock data', push: push('mock') },
  { label: 'Push off on the server', push: push('unavailable') },
]

function ThisDeviceStates() {
  return (
    <div className="flex flex-col gap-4">
      {SWITCH_STATES.map((state) => (
        <section key={state.label} aria-label={state.label}>
          <SettingsCard>
            <ThisDeviceSetting push={state.push} />
          </SettingsCard>
        </section>
      ))}
    </div>
  )
}

// Presses Send a Test once it's drawn, so the fixture shows the answer.
function TestPressed({ test, on = true }: { test?: AppError; on?: boolean }) {
  const devices = useFakeDevices({ devices: [PHONE], test })
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (on) box.current?.querySelector('button')?.click()
  }, [on])
  return (
    <div ref={box}>
      <SettingsCard>
        <TestNotificationSetting push={push(on ? 'on' : 'off')} devices={devices} url="/settings/notifications" />
      </SettingsCard>
    </div>
  )
}

function Devices(options: FakeOptions) {
  const permission = push('on')
  const devices = useFakeDevices(options)
  return (
    <SettingsCard>
      <NotificationDevices push={permission} devices={devices} />
    </SettingsCard>
  )
}

const meta: Meta = {
  title: 'app/NotificationSettings',
  parameters: { controls: { disable: true } },
}

export default meta

export const Default: StoryObj = { name: 'Card', render: () => <InRouter><Card /></InRouter> }

export const ThisDevice: StoryObj = { render: () => <InRouter><ThisDeviceStates /></InRouter> }

export const TestSent: StoryObj = { render: () => <InRouter><TestPressed /></InRouter> }

export const TestOff: StoryObj = { render: () => <InRouter><TestPressed on={false} /></InRouter> }

export const TestRateLimited: StoryObj = {
  render: () => (
    <InRouter>
      <TestPressed test={{ kind: 'rate_limited', message: 'Too many test notifications.', retryAfterSeconds: 42 }} />
    </InRouter>
  ),
}

export const TestGone: StoryObj = {
  render: () => (
    <InRouter>
      <TestPressed test={{ kind: 'notfound', message: "This device can't be reached any more." }} />
    </InRouter>
  ),
}

export const TestFailed: StoryObj = {
  render: () => (
    <InRouter>
      <TestPressed test={{ kind: 'server', message: "The push service didn't take it. Try again later." }} />
    </InRouter>
  ),
}

export const DevicesLoading: StoryObj = { render: () => <InRouter><Devices devices={undefined} /></InRouter> }

export const DevicesEmpty: StoryObj = { render: () => <InRouter><Devices devices={[]} /></InRouter> }

export const DevicesError: StoryObj = {
  render: () => (
    <InRouter>
      <Devices error={{ kind: 'network', message: 'Network error — check your connection and try again.' }} />
    </InRouter>
  ),
}

export const DevicesUnavailable: StoryObj = { render: () => <InRouter><Devices unavailable /></InRouter> }

export const DevicesOne: StoryObj = { render: () => <InRouter><Devices devices={[PHONE]} /></InRouter> }

export const DevicesMany: StoryObj = {
  render: () => (
    <InRouter>
      <Devices devices={[PHONE, LONG, LAPTOP, OLD]} />
    </InRouter>
  ),
}
