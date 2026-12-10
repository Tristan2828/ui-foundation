// A form's save refused because the record changed elsewhere (a 409,
// AppError kind `conflict`; useFormVersion): the Notice EntityForm and
// FormDialog put in their bar, above the buttons, in place of a failed
// save's. Warning, not destructive: nothing went wrong, two writers met.
// It says nothing was saved, that what's typed is still here, and what
// each button does, so Show Saved never drops the typing unannounced.
//
// Exported for an app's own dialog that saves a record with a version:
// plain props, no FormConflict needed, and its own status region (it's
// rendered every time, `show` saying when the Notice is in it), so the
// refusal is read out when it appears.
import { Button } from '@/components/ui/button'
import { Notice } from './notice'

export const FORM_CONFLICT_MESSAGE =
  'This was saved elsewhere (another tab, device or chat) after you opened it, so nothing was saved. ' +
  'What you typed is still here: Keep Mine saves this form as it is over that, Show Saved drops your changes and shows what was saved.'

export type FormConflictNoticeProps = {
  /** Whether the save was refused as changed elsewhere; false draws only the empty status region. */
  show: boolean
  /** While the saved record loads or the form saves again: both buttons wait. */
  pending?: boolean
  /** Show Saved: drop what's typed and show the record as saved. */
  onShowSaved: () => void
  /** Keep Mine: save the form as it is over the other save. */
  onKeepMine: () => void
  className?: string
}

export function FormConflictNotice({ show, pending = false, onShowSaved, onKeepMine, className }: FormConflictNoticeProps) {
  return (
    <Notice
      live
      tone="warning"
      title="Changed elsewhere"
      className={className}
      action={
        <>
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={onShowSaved}>
            Show Saved
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={onKeepMine}>
            Keep Mine
          </Button>
        </>
      }
    >
      {show && <span data-slot="form-conflict">{FORM_CONFLICT_MESSAGE}</span>}
    </Notice>
  )
}
