// A record's photo on its view: the view's side of an image, as ImageField
// is the form's. A tile that opens the photo large (ImageViewer), with
// Replace Photo beside it there; empty, a dashed tile that adds one. Adding
// and replacing happen in a small dialog holding the form's own ImageField,
// and the new photo (or none, on Remove) saves the moment it's stored.
//
// Two sizes: `thumb`, a square for a header's `leading` beside the title,
// and `large`, the photo whole for a section of its own. An app whose
// viewer shows more than the photo (its attachments after it) opens that
// with `onOpen`, and opens the dialog from its own Replace action with
// `picking` and `onPickingChange`.
//
// `photoInPlace` (photo-in-place.tsx) is the record's edit for a
// section's pencil: ImageField in place, Replace and Remove saving at once.
import { useId, useState, type ReactNode } from 'react'
import { ImageIcon, ImagePlusIcon, RefreshCwIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { ImageUpload } from '@/lib/image-file'
import { messageOf } from '@/lib/refusal'
import { titleCase } from '@/lib/title-case'
import { ImageField } from './image-field'
import { ImageViewer } from './image-viewer'

export type PhotoTileProps<Id extends string | number = string> = {
  /** The stored photo's id, as the record keeps it, or null for none. */
  value: Id | null
  /** A stored photo's thumbnail address, from its id: the `thumb` tile's image, and the dialog's. */
  thumbFor: (id: Id) => string | null
  /** The photo full size, from its id: what the viewer opens, and the `large` tile's image. Defaults to the thumbnail. */
  viewFor?: (id: Id) => string | null
  /** What the photo shows: "Photo of Fern". Its alt text, the viewer's title and the dialog's. */
  alt: string
  /** Under the photo in the viewer: the record's name. */
  caption?: ReactNode
  /** Saves the new photo's id once it's stored, or null when removed: the record's single-field save. */
  save: (id: Id | null) => Promise<unknown>
  /** Stores one file in the app's storage and resolves to its id and thumbnail: ImageField's `upload`. */
  upload: ImageUpload<Id>
  /** The image types taken. Defaults to the app's (`FoundationProviders images`). */
  accept?: readonly string[]
  /** The largest file taken, in bytes. Defaults to the app's (`FoundationProviders images`). */
  maxSize?: number
  /** What the image is, in the buttons' words: "Add photo", "Replace photo". Defaults to `'photo'`. */
  noun?: string
  /** `thumb` (default): a 96px square, the photo cropped to fill it. `large`: the photo whole, up to 320px tall. */
  size?: 'thumb' | 'large'
  /**
   * Opens the app's own viewer at the photo, in place of the tile's: for
   * a record whose viewer shows its other pictures after it. That viewer's
   * Replace action opens the dialog through `onPickingChange(true)`.
   */
  onOpen?: () => void
  /** The add-or-replace dialog is open: with `onPickingChange`, for an app that opens it itself. */
  picking?: boolean
  onPickingChange?: (open: boolean) => void
  /** Nothing can be changed: the photo still opens, an empty tile adds nothing. */
  readOnly?: boolean
  className?: string
}

const TILE = 'size-24 shrink-0 overflow-hidden rounded-lg'
const FOCUS = 'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'

export function PhotoTile<Id extends string | number = string>({
  value,
  thumbFor,
  viewFor,
  alt,
  caption,
  save,
  upload,
  accept,
  maxSize,
  noun = 'photo',
  size = 'thumb',
  onOpen,
  picking: ownPicking,
  onPickingChange,
  readOnly = false,
  className,
}: PhotoTileProps<Id>) {
  const Noun = titleCase(noun)
  const [localPicking, setLocalPicking] = useState(false)
  const picking = ownPicking ?? localPicking
  const setPicking = (open: boolean) => {
    if (ownPicking === undefined) setLocalPicking(open)
    onPickingChange?.(open)
  }
  const [viewing, setViewing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const problemId = useId()
  // The photo just saved, shown in the dialog until the record has it.
  const [draft, setDraft] = useState<{ id: Id | null; over: Id | null } | null>(null)
  if (draft && draft.over !== value) setDraft(null)
  const current = draft ? draft.id : value
  // A photo that didn't load shows as the image glyph instead.
  const [broken, setBroken] = useState<string | null>(null)

  const thumb = value === null ? null : thumbFor(value)
  const full = value === null ? null : (viewFor?.(value) ?? thumb)
  const src = size === 'large' ? full : thumb
  const shown = src !== null && src !== broken ? src : null

  const change = async (id: Id | null) => {
    setProblem(null)
    setSaving(true)
    setDraft({ id, over: value })
    try {
      await save(id)
    } catch (error) {
      setDraft(null)
      setProblem(messageOf(error))
    } finally {
      setSaving(false)
    }
  }

  const open = () => {
    if (onOpen) onOpen()
    else setViewing(true)
  }

  return (
    <div data-slot="photo-tile" data-size={size} className={cn('flex min-w-0', className)}>
      {value !== null ? (
        <button
          type="button"
          data-slot="photo-tile-open"
          aria-label={`Open ${Noun}`}
          onClick={open}
          className={cn(
            'block cursor-zoom-in rounded-lg transition-colors',
            FOCUS,
            size === 'thumb' && cn(TILE, 'border border-border bg-muted hover:border-ring'),
          )}
        >
          {shown ? (
            <img
              src={shown}
              alt={alt}
              onError={() => setBroken(shown)}
              className={
                size === 'thumb'
                  ? 'size-full object-cover'
                  : 'max-h-80 max-w-full rounded-lg border border-border object-contain'
              }
            />
          ) : (
            <span
              role="img"
              aria-label={alt}
              className={cn(
                'flex items-center justify-center text-muted-foreground',
                size === 'thumb' ? 'size-full' : cn(TILE, 'border border-border bg-muted'),
              )}
            >
              <ImageIcon aria-hidden="true" className="size-6" />
            </span>
          )}
        </button>
      ) : readOnly ? (
        <span
          role="img"
          aria-label={`No ${noun}`}
          className={cn(TILE, 'flex items-center justify-center border-2 border-dashed border-input text-muted-foreground')}
        >
          <ImageIcon aria-hidden="true" className="size-6" />
        </span>
      ) : (
        <button
          type="button"
          data-slot="photo-tile-add"
          aria-label={`No ${Noun}: Add One`}
          onClick={() => setPicking(true)}
          className={cn(
            TILE,
            FOCUS,
            'flex items-center justify-center border-2 border-dashed border-input text-muted-foreground transition-colors hover:bg-muted',
          )}
        >
          <ImagePlusIcon aria-hidden="true" className="size-6" />
        </button>
      )}

      {!onOpen && full && (
        <ImageViewer
          images={[{ src: full, alt, caption }]}
          index={viewing ? 0 : null}
          onIndexChange={(index) => setViewing(index !== null)}
          title={alt}
          actions={
            readOnly
              ? undefined
              : () => (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setViewing(false)
                      setPicking(true)
                    }}
                  >
                    <RefreshCwIcon aria-hidden="true" />
                    Replace {Noun}
                  </Button>
                )
          }
        />
      )}

      <Dialog
        open={picking && !readOnly}
        onOpenChange={(next) => {
          if (!next) setProblem(null)
          setPicking(next)
        }}
      >
        <DialogContent size="form" data-slot="photo-tile-dialog">
          <DialogHeader>
            <DialogTitle>{alt}</DialogTitle>
          </DialogHeader>
          <ImageField<Id>
            aria-label={Noun}
            aria-describedby={problem ? problemId : undefined}
            value={current}
            thumbFor={thumbFor}
            onChange={(id) => void change(id)}
            upload={upload}
            accept={accept}
            maxSize={maxSize}
            noun={noun}
            readOnly={saving}
          />
          {saving && (
            <p role="status" className="type-caption text-muted-foreground">
              Saving…
            </p>
          )}
          {problem && (
            <p id={problemId} role="alert" data-slot="photo-tile-problem" className="type-caption text-destructive-text">
              {problem}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
