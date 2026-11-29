// What each push status that can't be switched on says to do next, in
// one place: AllowReminders shows them as notices, ThisDeviceSetting as
// its row's help line.
import type { PushStatus } from '@/hooks/use-push-permission'

/** A status in which this device can't turn notifications on, and the words for it. */
export type PushStatusWords = { title?: string; text: string }

export const PUSH_STATUS_WORDS = {
  'needs-install': {
    title: 'Add the app to your Home Screen first',
    text: 'On iPhone and iPad, reminders work in the app from the Home Screen. Tap Share, then Add to Home Screen, open the app from there and allow reminders.',
  },
  blocked: {
    title: 'Notifications are blocked',
    text: 'This browser was told not to show this app’s notifications. Allow them in the site’s settings (the icon beside the address), then reload.',
  },
  unsupported: { text: 'This browser can’t show reminders.' },
  mock: { text: 'Reminders need the real backend: with mock data nothing can send them.' },
  unavailable: { text: 'This app’s server doesn’t send notifications yet.' },
} as const satisfies Record<Exclude<PushStatus, 'on' | 'off'>, PushStatusWords>

export type PushStatusWithWords = keyof typeof PUSH_STATUS_WORDS

export const hasStatusWords = (status: PushStatus | undefined): status is PushStatusWithWords =>
  status !== undefined && status in PUSH_STATUS_WORDS
