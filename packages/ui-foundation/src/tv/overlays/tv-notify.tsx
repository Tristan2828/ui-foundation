import { toast } from 'sonner'
import { messageOf } from '@/lib/refusal'
import { TvToast } from './tv-toast'

export type TvNotifyOptions = {
  /** Takes back what the toast says was done. Undo shows only when it's given. */
  undo?: () => unknown
}

/** Says what just happened, in a `TvToaster`. An undo that fails says so in a toast of its own. */
export function tvNotify(message: string, { undo }: TvNotifyOptions = {}): void {
  toast.custom((id) => (
    <TvToast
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
  ))
}
