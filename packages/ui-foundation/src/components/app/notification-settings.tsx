// Notifications as rows of a settings page (design-language.md "A settings
// page"): this device's switch (ThisDeviceSetting), a test send to it
// (TestNotificationSetting) and the account's devices (NotificationDevices),
// each a SettingsRow, in one SettingsCard the app puts them in:
//
//   const push = usePushPermission()
//   <SettingsCard>
//     <ThisDeviceSetting push={push} />
//     <TestNotificationSetting push={push} />
//     <NotificationDevices push={push} />
//   </SettingsCard>
//
// - The switch asks the browser only from its click (Safari shows the
//   prompt only then). Where it can't be turned on (blocked, needs-install,
//   unsupported, mock, unavailable) it is off and disabled, and its help
//   line is PUSH_STATUS_WORDS', the words AllowReminders shows.
// - Send a Test answers on its own help line, in place, with no toast:
//   sent, wait N seconds, can't be reached, or the failure.
// - Each device: its name edited in place (✓ Saved; a device saved before
//   names reads "Unknown device"), This Device on this browser's own,
//   "Added <date>" and Remove, a hard delete's confirm. Removing this
//   device turns it off. The list has its four states; push off on the
//   server says so, and isn't an error.
// - `devices` (usePushDevices' result) lets a story or test show any
//   state; left out, each part fetches it.
import { useContext, useId, useState, type ReactNode } from 'react'
import { SendIcon } from 'lucide-react'
import type { AppError } from '@/api/contracts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { usePushDevices, type PushDeviceRow, type PushDevices } from '@/hooks/use-push-devices'
import type { PushPermission } from '@/hooks/use-push-permission'
import { DeleteAction } from './delete-action'
import { EditInPlaceContext } from './edit-in-place'
import { inPlace } from './edit-in-place-presets'
import { EditInPlaceScope } from './edit-in-place-scope'
import { EditableValue } from './editable-value'
import { ErrorState } from './error-state'
import { hasStatusWords, PUSH_STATUS_WORDS } from './push-status-words'
import { SettingsRow } from './settings-page'

// ─── This device ────────────────────────────────────────────────────────

export type ThisDeviceSettingProps = {
  /** usePushPermission()'s result. */
  push: PushPermission
  /** Defaults to "On This Device". */
  label?: string
  /** The help line while it can be switched; defaults to what it does. */
  help?: ReactNode
}

const THIS_DEVICE_HELP = 'Notifications reach this browser, even with the app closed. Your browser asks first.'

/** This device's notifications as a settings row with a switch, turned on from its click. */
export function ThisDeviceSetting({ push, label = 'On This Device', help = THIS_DEVICE_HELP }: ThisDeviceSettingProps) {
  const id = useId()
  const { status, pending, error } = push
  const switchable = status === 'on' || status === 'off'
  return (
    <SettingsRow
      label={label}
      htmlFor={id}
      help={
        <>
          {hasStatusWords(status) ? PUSH_STATUS_WORDS[status].text : help}
          {error && (
            <span role="alert" className="block text-destructive-text">
              {error}
            </span>
          )}
        </>
      }
      control={(aria) =>
        status === undefined ? (
          <Skeleton data-slot="this-device-loading" className="h-[--spacing(4.6)] w-8 rounded-full" />
        ) : (
          <Switch
            {...aria}
            id={id}
            checked={status === 'on'}
            disabled={!switchable || pending}
            aria-busy={pending || undefined}
            // Straight from the click: Safari shows the prompt only in it.
            onCheckedChange={(on) => (on ? push.enable() : push.disable())}
          />
        )
      }
    />
  )
}

// ─── A test ─────────────────────────────────────────────────────────────

export type TestNotificationSettingProps = {
  push: PushPermission
  /** The app's own path the notification opens. Defaults to this page's. */
  url?: string
  /** usePushDevices(push)'s result; left out, it's fetched. */
  devices?: PushDevices
  /** Defaults to "Send a Test". */
  label?: string
}

type TestResult = { state: 'idle' } | { state: 'sending' } | { state: 'sent' } | { state: 'failed'; error: AppError }

function testLine(result: TestResult, on: boolean): { text: string; alert?: boolean } {
  if (!on) return { text: 'Turn on notifications for this device first.' }
  if (result.state === 'sent') return { text: 'Sent. It should arrive in a few seconds.' }
  if (result.state !== 'failed') return { text: 'A notification to this device now.' }
  const { error } = result
  if (error.kind === 'rate_limited') return { text: `Wait ${error.retryAfterSeconds ?? 60} seconds and try again.` }
  if (error.kind === 'notfound') return { text: 'This device can’t be reached any more. Turn it off and on again.' }
  return { text: error.message, alert: true }
}

function TestNotificationRow({ push, url, devices, label }: Required<Omit<TestNotificationSettingProps, 'url'>> & { url?: string }) {
  const [result, setResult] = useState<TestResult>({ state: 'idle' })
  const on = push.status === 'on'
  const line = testLine(result, on)
  const send = async () => {
    setResult({ state: 'sending' })
    try {
      await devices.sendTest(url ?? location.pathname)
      setResult({ state: 'sent' })
    } catch (error) {
      setResult({ state: 'failed', error: error as AppError })
    }
  }
  return (
    <SettingsRow
      label={label}
      help={
        <span data-slot="test-notification-result" role={line.alert ? 'alert' : 'status'} className={line.alert ? 'text-destructive-text' : undefined}>
          {line.text}
        </span>
      }
      control={(aria) => (
        <Button {...aria} variant="outline" disabled={!on || result.state === 'sending'} onClick={() => void send()}>
          <SendIcon aria-hidden="true" />
          {result.state === 'sending' ? 'Sending…' : 'Send a Test'}
        </Button>
      )}
    />
  )
}

function TestNotificationFetched(props: Omit<TestNotificationSettingProps, 'devices'> & { label: string }) {
  const devices = usePushDevices(props.push)
  return <TestNotificationRow {...props} devices={devices} />
}

/** Send a Test: one notification to this device, its result on the row's own line. */
export function TestNotificationSetting({ devices, label = 'Send a Test', ...props }: TestNotificationSettingProps) {
  return devices ? (
    <TestNotificationRow {...props} label={label} devices={devices} />
  ) : (
    <TestNotificationFetched {...props} label={label} />
  )
}

// ─── The devices ────────────────────────────────────────────────────────

export type NotificationDevicesProps = {
  push: PushPermission
  /** usePushDevices(push)'s result; left out, it's fetched. */
  devices?: PushDevices
  /** Defaults to "Devices". */
  label?: string
  help?: ReactNode
}

const DEVICES_HELP = 'The devices on your account that get notifications. Each device turns its own on.'

const ADDED = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

const deviceName = (device: PushDeviceRow) => device.name ?? 'Unknown device'

function DeviceItem({ device, devices }: { device: PushDeviceRow; devices: PushDevices }) {
  return (
    <li
      data-slot="notification-device"
      data-this-device={device.thisDevice || undefined}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <EditableValue
          label="Name"
          layout="inline"
          edit={inPlace.text({
            value: device.name,
            required: true,
            maxLength: 60,
            save: (name) => devices.rename(device.id, name),
          })}
        >
          {device.name ?? <span className="text-muted-foreground">Unknown device</span>}
        </EditableValue>
        {device.thisDevice && <Badge variant="outline">This Device</Badge>}
      </div>
      <div className="flex items-center gap-3">
        <span className="type-caption text-muted-foreground">Added {ADDED.format(new Date(device.createdAt))}</span>
        <DeleteAction
          name={deviceName(device)}
          kind="hard"
          verb="Remove"
          trigger="button"
          size="sm"
          onDelete={() => devices.remove(device)}
        />
      </div>
    </li>
  )
}

function DeviceList({ devices }: { devices: PushDevices }) {
  const scoped = useContext(EditInPlaceContext) !== null
  if (devices.unavailable) return <p className="type-body text-muted-foreground">{PUSH_STATUS_WORDS.unavailable.text}</p>
  if (devices.error) return <ErrorState error={devices.error} onRetry={devices.refetch} size="compact" />
  if (!devices.devices) {
    return (
      <div data-slot="notification-devices-loading" aria-busy="true" className="flex flex-col gap-3">
        <Skeleton className="h-5 w-full max-w-md" />
        <Skeleton className="h-5 w-full max-w-sm" />
        <Skeleton className="h-5 w-full max-w-xs" />
      </div>
    )
  }
  if (devices.devices.length === 0) {
    return <p className="type-body text-muted-foreground">No devices get notifications yet.</p>
  }
  const list = (
    <ul data-slot="notification-devices" className="flex flex-col divide-y divide-border">
      {devices.devices.map((device) => (
        <DeviceItem key={device.id} device={device} devices={devices} />
      ))}
    </ul>
  )
  // A page that runs its own editing in place (an EditInPlaceScope round
  // the card) keeps it; otherwise the names get one of their own.
  return scoped ? list : <EditInPlaceScope>{list}</EditInPlaceScope>
}

function DevicesFetched({ push }: { push: PushPermission }) {
  return <DeviceList devices={usePushDevices(push)} />
}

/**
 * The account's devices that get notifications, as a settings row with the
 * list under its label: each named (renamed in place), when it was added,
 * This Device on this one, and Remove.
 */
export function NotificationDevices({ push, devices, label = 'Devices', help = DEVICES_HELP }: NotificationDevicesProps) {
  return (
    <SettingsRow
      label={label}
      help={help}
      layout="below"
      control={devices ? <DeviceList devices={devices} /> : <DevicesFetched push={push} />}
    />
  )
}
