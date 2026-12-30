import { toast } from 'sonner'
import { messageOf } from '@/lib/refusal'
import { couchToastId } from './couch-toasts'
import { nextToast } from './newest-toast'
import { TvToast } from './tv-toast'

const SHOWN_MS = 4000
// Time to reach for the button.
const SHOWN_WITH_UNDO_MS = 6500

export type TvNotifyOptions = {
  /** Takes back what the toast says was done. Undo shows only when it's given. */
  undo?: () => unknown
}

/**
 * Says what just happened, in a `TvToaster`: for 4 seconds, 6.5 with an
 * Undo. Only the newest toast can be undone, so this one retires the Undo
 * of any still up. An undo that fails says so in a toast of its own.
 */
export function tvNotify(message: string, { undo }: TvNotifyOptions = {}): void {
  const number = nextToast()
  const show = (id: string | number) => (
    <TvToast
      number={number}
      message={message}
      undo={
        undo &&
        (() => {
          toast.dismiss(id)
          Promise.resolve()
            .then(undo)
            .catch((error: unknown) => tvNotify(`Couldn't undo: ${messageOf(error)}`))
        })
      }
    />
  )
  toast.custom(show, { id: couchToastId(number), duration: undo ? SHOWN_WITH_UNDO_MS : SHOWN_MS })
}
