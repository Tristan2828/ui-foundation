import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AppError } from '@/api/contracts'
import { retryTransient } from '@/api/query-client'
import { deletePushSubscription, listPushDevices, renamePushDevice, sendTestPush, type PushDevice } from '@/api/gateway/push'
import {
  PUSH_DEVICES_QUERY_KEY,
  PUSH_STATUS_QUERY_KEY,
  PUSH_THIS_DEVICE_QUERY_KEY,
  type PushPermission,
} from './use-push-permission'

// The account's devices that get notifications, for the notification
// settings (NotificationDevices, TestNotificationSetting): the list with
// this browser's own marked, a rename, a remove and a test send. One
// query, shared with usePushPermission's status check
// (PUSH_DEVICES_QUERY_KEY), so a page holding both makes one request.

/** A device in the list, and whether it is this browser. */
export type PushDeviceRow = PushDevice & { thisDevice: boolean }

/** What usePushDevices returns, and what NotificationDevices and TestNotificationSetting show. */
export type PushDevices = {
  /** This device first, then the newest. Undefined while loading, or when unavailable. */
  devices: PushDeviceRow[] | undefined
  /** The list's failure; a 404 (push off on the server) is `unavailable` instead. */
  error: AppError | null
  /** The backend has push turned off. */
  unavailable: boolean
  /** Fetches the list again (Try again). */
  refetch: () => void
  /** Renames one; rejects with the AppError (a 422 under the field). */
  rename: (id: number, name: string) => Promise<unknown>
  /** Removes one. This device is turned off (`push.disable`); another is deleted on the server. */
  remove: (device: PushDeviceRow) => Promise<unknown>
  /** Sends a test to this device, opening `url`. Rejects with the AppError. */
  sendTest: (url: string) => Promise<unknown>
}

const byThisThenNewest = (a: PushDeviceRow, b: PushDeviceRow) =>
  Number(b.thisDevice) - Number(a.thisDevice) || b.createdAt.localeCompare(a.createdAt) || b.id - a.id

/** The list as it's shown: this browser's own marked (by its hash) and first, then the newest. */
export function pushDeviceRows(devices: readonly PushDevice[], thisDeviceHash: string | null | undefined): PushDeviceRow[] {
  return devices
    .map((device) => ({ ...device, thisDevice: !!thisDeviceHash && device.endpointHash === thisDeviceHash }))
    .sort(byThisThenNewest)
}

/**
 * Removes a device: this one is turned off (unsubscribed as well as
 * deleted), another is deleted on the server and turns itself off the next
 * time it opens.
 */
export async function removePushDevice(
  device: PushDeviceRow,
  how: { disable?: () => Promise<void>; remove: (id: number) => Promise<void> },
): Promise<void> {
  if (device.thisDevice && how.disable) await how.disable()
  else await how.remove(device.id)
}

/**
 * The list's query. Only a network error is tried again, as every query
 * is: a 401, a 404 (push off on the server) or a 422 won't change.
 */
export const pushDevicesQuery = {
  queryKey: PUSH_DEVICES_QUERY_KEY,
  queryFn: listPushDevices,
  staleTime: 30_000,
  retry: retryTransient,
}

/** The devices behind `push` (usePushPermission's result). */
export function usePushDevices(push: PushPermission): PushDevices {
  const queryClient = useQueryClient()
  const list = useQuery<PushDevice[], AppError>(pushDevicesQuery)
  const unavailable = push.status === 'unavailable' || list.error?.kind === 'notfound'
  const devices = list.data && pushDeviceRows(list.data, push.thisDeviceHash)

  const rename = useMutation<PushDevice, AppError, { id: number; name: string }>({
    mutationFn: ({ id, name }) => renamePushDevice(id, name),
    onSuccess: (renamed) =>
      queryClient.setQueryData<PushDevice[]>(PUSH_DEVICES_QUERY_KEY, (old) =>
        old?.map((device) => (device.id === renamed.id ? renamed : device)),
      ),
  })

  const forget = (id: number) =>
    queryClient.setQueryData<PushDevice[]>(PUSH_DEVICES_QUERY_KEY, (old) => old?.filter((device) => device.id !== id))

  const remove = useMutation<void, AppError | Error, PushDeviceRow>({
    mutationFn: (device) => removePushDevice(device, { disable: push.disableAsync, remove: deletePushSubscription }),
    onSuccess: (_, device) => {
      forget(device.id)
      void queryClient.invalidateQueries({ queryKey: PUSH_DEVICES_QUERY_KEY })
    },
  })

  const thisDevice = devices?.find((device) => device.thisDevice)
  const sendTest = useMutation<void, AppError, string>({
    mutationFn: (url) => {
      if (!thisDevice) return Promise.reject({ kind: 'notfound', message: "This device isn't in the list." } satisfies AppError)
      return sendTestPush(thisDevice.id, url)
    },
    onError: (error) => {
      // Gone from its push service (the backend deleted it), or removed
      // elsewhere: work the status and the list out again.
      if (error.kind !== 'notfound') return
      void queryClient.invalidateQueries({ queryKey: PUSH_DEVICES_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: PUSH_STATUS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: PUSH_THIS_DEVICE_QUERY_KEY })
    },
  })

  return {
    devices: unavailable ? undefined : devices,
    error: unavailable ? null : (list.error ?? null),
    unavailable,
    refetch: () => void list.refetch(),
    rename: (id, name) => rename.mutateAsync({ id, name }),
    remove: (device) => remove.mutateAsync(device),
    sendTest: (url) => sendTest.mutateAsync(url),
  }
}
