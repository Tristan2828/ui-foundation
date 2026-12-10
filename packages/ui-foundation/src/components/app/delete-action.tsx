// The one delete (the dialogs and feedback standard D1): a record's
// Delete in its header and a row's delete in a table both use it.
//
// - The confirm asks "Delete <name>?" and says what happens, by `kind`:
//   `soft` "It goes to Deleted, and Restore brings it back.", `hard` "This
//   can't be undone." A confirm dialog (420px; a bottom sheet on a phone,
//   the action above Cancel), Cancel first, then the filled red button.
// - A failed delete keeps the dialog open with the reason in a Notice and
//   Try again (useAction, ActionError). A slow one spins in the button.
// - Done: the dialog closes, `onDeleted` runs (leave the record's page),
//   and the toast says "Deleted <name>". A soft delete's toast has Undo
//   (`onRestore`), then "Restored <name>".
// - The sentence under the question is built from facts, in a fixed
//   order, so every delete reads the same: what stays (`keeps`, "Its
//   items stay."), then what happens by `kind`, then what to do instead
//   (`instead`, "archive it": "To keep it, archive it instead."). A soft
//   delete on a list with no Deleted view (`deletedView={false}`) says
//   "You can undo this right after." while it has an Undo, and "This
//   can’t be undone." while it hasn't. `description` replaces it all.
// - `remove` and `restore` take the record's mutations (anything with
//   `mutateAsync(id)`, TanStack Query's included) and its `id`, in place
//   of `onDelete` and `onRestore`. Undo awaits `restore.mutateAsync`:
//   a mutation's own callbacks don't run once the page or the row has
//   gone, and by Undo both have.
// - `verb` covers the other ways something leaves a list: `verb="Retire"`
//   asks "Retire <name>?" on a "Retire" button and says "Retired <name>".
//
// - `reason` puts one field between the sentence and the buttons, a
//   "Why" box, optional: what's typed (trimmed, '' for nothing) is
//   `onDelete`'s argument, and Try again sends it again. While something's
//   typed, closing asks "Discard your changes?" first (the dialog
//   standard's `dirty`). Width, words and the buttons stay as they are.
//
// The trigger is an icon (IconAction's Trash2, named "Delete <name>", its
// tooltip "Delete") unless `trigger` says
// otherwise: `"button"` for a "Delete" button in words, an element of the
// caller's, or `null` for none, opened with `open`/`onOpenChange` (a row's
// menu item).
import { useId, useState, type ReactElement, type ReactNode } from 'react'
import { Trash2Icon } from 'lucide-react'
import { useAction } from '@/hooks/use-action'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ActionError } from './action-error'
import { IconAction } from './icon-action'
import { notify, pastTense } from './notify'

export type DeleteKind = 'soft' | 'hard'

/** The one field a confirm can ask: an optional reason, in a textarea. */
export type DeleteReason = {
  /** The field's label: "Why" unless set ("Why remove it?"). */
  label?: string
  /** A line under the box, in muted type ("Kept with its history."). */
  hint?: ReactNode
  placeholder?: string
}

/**
 * A record's delete or restore, as a mutation: TanStack Query's
 * `useMutation` result fits, or anything with the same `mutateAsync`.
 * Method syntax, so a mutation of a narrower id (a number) still fits.
 */
export type DeleteMutation<TId> = { mutateAsync(id: TId): Promise<unknown> }

export type DeleteActionProps<TId = string | number> = {
  /** What's deleted, as the page names it: "The Long Walk". */
  name: string
  /** `soft`: it goes to Deleted and Restore brings it back. `hard`: it's gone. */
  kind: DeleteKind
  /**
   * Deletes it. A rejection keeps the dialog open with the reason. With
   * `reason`, it's given what was typed, trimmed ('' for nothing).
   * Left out, `remove.mutateAsync(id)` deletes it.
   */
  onDelete?: (reason: string) => Promise<unknown>
  /** A soft delete's Undo: restores it. Without it (or `restore`) the toast has no Undo. */
  onRestore?: () => Promise<unknown>
  /** The record's id, for `remove` and `restore`. */
  id?: TId
  /** The record's delete mutation, called with `id` when `onDelete` isn't given. */
  remove?: DeleteMutation<TId>
  /** The record's restore mutation, the toast's Undo when `onRestore` isn't given. */
  restore?: DeleteMutation<TId>
  /**
   * Whether the list has a Deleted view to restore it from: true unless
   * set. A soft delete without one says Undo brings it back.
   */
  deletedView?: boolean
  /** What stays when it goes, a sentence said first: "Its items stay." */
  keeps?: string
  /** What to do instead to keep it: "archive it" says "To keep it, archive it instead." last. */
  instead?: string
  /** After it's deleted and the toast is up: leave the record's page, say. */
  onDeleted?: () => void
  /** The action's word, "Delete" unless set ("Retire"). */
  verb?: string
  /** The word once it's done, "Deleted" unless set. Defaults to `verb` + "d" ("Retired"), or + "ed". */
  verbDone?: string
  /** Another sentence under the question, in place of the one built from `kind`, `keeps` and `instead`. */
  description?: ReactNode
  /** Ask a reason: one optional field between the sentence and the buttons, passed to `onDelete`. */
  reason?: DeleteReason
  /** `"icon"` (the default), `"button"` (the verb in words), an element to open it, or `null` for none. */
  trigger?: 'icon' | 'button' | ReactElement | null
  /** The icon trigger's size: `default` (36px, a header) or `sm` (32px, a row). */
  size?: 'default' | 'sm'
  /** Open it from outside, with `trigger={null}`. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

const SAYS: Record<DeleteKind, string> = {
  soft: 'It goes to Deleted, and Restore brings it back.',
  hard: 'This can’t be undone.',
}
const SOFT_UNDO_ONLY = 'You can undo this right after.'

// The sentence under "Delete <name>?": what stays, what happens, what to do instead.
function deleteSentence({
  kind,
  deletedView = true,
  canUndo,
  keeps,
  instead,
}: {
  kind: DeleteKind
  deletedView?: boolean
  canUndo: boolean
  keeps?: string
  instead?: string
}): string {
  const happens = kind === 'hard' || deletedView ? SAYS[kind] : canUndo ? SOFT_UNDO_ONLY : SAYS.hard
  return [keeps, happens, instead && `To keep it, ${instead} instead.`].filter(Boolean).join(' ')
}

export function DeleteAction<TId = string | number>({
  name,
  kind,
  onDelete: onDeleteProp,
  onRestore: onRestoreProp,
  id,
  remove: removeMutation,
  restore: restoreMutation,
  deletedView,
  keeps,
  instead,
  onDeleted,
  verb = 'Delete',
  verbDone,
  description,
  reason,
  trigger = 'icon',
  size = 'default',
  open: openProp,
  onOpenChange,
}: DeleteActionProps<TId>) {
  const onDelete =
    onDeleteProp ??
    (() => {
      if (!removeMutation || id === undefined) return Promise.reject(new Error('DeleteAction needs onDelete, or remove and id'))
      return removeMutation.mutateAsync(id)
    })
  const onRestore = onRestoreProp ?? (restoreMutation && id !== undefined ? () => restoreMutation.mutateAsync(id) : undefined)
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOpenState(next)
    onOpenChange?.(next)
  }
  const done = verbDone ?? pastTense(verb)
  const remove = useAction(onDelete, { failed: `Couldn't ${verb.toLowerCase()} ${name}` })
  const reasonId = useId()
  const [typed, setTyped] = useState('')
  // A closed confirm starts empty next time, however it was closed.
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (!open) setTyped('')
  }

  const confirm = async () => {
    const outcome = await remove.run(reason ? typed.trim() : '')
    if (!outcome.ok) return
    // Whether or not this is still on screen: a row's delete is gone with
    // its row once the list refetches, and the toast must still show.
    notify.done(done, name, kind === 'soft' && onRestore ? { undo: onRestore } : {})
    setOpen(false)
    onDeleted?.()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (remove.pending) return
        if (!next) remove.reset()
        setOpen(next)
      }}
    >
      {trigger === 'icon' && (
        // Named for the record, "Delete The Long Walk", so several on
        // one page are told apart; the tooltip still says the verb alone.
        <DialogTrigger
          render={<IconAction icon={Trash2Icon} label={verb} accessibleName={`${verb} ${name}`} tone="destructive" size={size} />}
        />
      )}
      {trigger === 'button' && (
        <DialogTrigger render={<Button variant="outline" size={size === 'sm' ? 'sm' : 'default'} />}>{verb}</DialogTrigger>
      )}
      {trigger && typeof trigger === 'object' && <DialogTrigger render={trigger} />}
      <DialogContent
        size="confirm"
        dirty={reason !== undefined && typed.trim() !== '' && !remove.pending}
        data-slot="delete-action"
        data-kind={kind}
      >
        <DialogHeader>
          <DialogTitle>
            {verb} {name}?
          </DialogTitle>
          <DialogDescription>
            {description ?? deleteSentence({ kind, deletedView, canUndo: onRestore !== undefined, keeps, instead })}
          </DialogDescription>
        </DialogHeader>
        {reason && (
          <Field data-slot="delete-action-reason">
            <FieldLabel htmlFor={reasonId}>{reason.label ?? 'Why'}</FieldLabel>
            <Textarea
              id={reasonId}
              value={typed}
              placeholder={reason.placeholder}
              disabled={remove.pending}
              onChange={(event) => setTyped(event.target.value)}
            />
            {reason.hint && <FieldDescription>{reason.hint}</FieldDescription>}
          </Field>
        )}
        {/* Try again is the whole confirm again: the toast and closing included. */}
        <ActionError action={{ ...remove, retry: confirm }} />
        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={remove.pending} />}>Cancel</DialogClose>
          <Button variant="destructive" disabled={remove.pending} onClick={() => void confirm()}>
            {remove.pending && <Spinner className="size-4" />}
            {verb}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
