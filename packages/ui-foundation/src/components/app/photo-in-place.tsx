// A record's photo edited in place: the record's edit for a section's
// pencil, beside PhotoTile (photo-tile.tsx), the view's tile. Its control
// is the form's own ImageField, so Replace and Remove look as on the form,
// and the new photo (or none) saves the moment it's stored.
import type { ImageUpload } from '@/lib/image-file'
import { editInPlace, type EditInPlace } from './edit-in-place'
import { ImageField } from './image-field'

export type PhotoInPlaceOptions<Id extends string | number = string> = {
  /** The record's saved photo id, or null. */
  value: Id | null
  /** Saves the new id (or null on Remove): the record's single-field save. */
  save: (id: Id | null) => Promise<unknown>
  upload: ImageUpload<Id>
  thumbFor: (id: Id) => string | null
  accept?: readonly string[]
  maxSize?: number
  noun?: string
}

/**
 * A record's photo edited in place: give it to a section's `edit` (or a
 * field's). Its pencil opens ImageField, which uploads a picked photo, and
 * the new one (or none, on Remove) saves the moment it's stored.
 */
export function photoInPlace<Id extends string | number = string>({
  value,
  save,
  upload,
  thumbFor,
  accept,
  maxSize,
  noun,
}: PhotoInPlaceOptions<Id>): EditInPlace {
  return editInPlace<Id | null>({
    kind: 'choice',
    value,
    save,
    control: (props) => (
      <ImageField<Id>
        id={props.id}
        aria-label={props.label}
        aria-describedby={props.describedBy}
        value={props.value}
        thumbFor={thumbFor}
        onChange={(id) => props.commit(id)}
        upload={upload}
        accept={accept}
        maxSize={maxSize}
        noun={noun}
        invalid={props.invalid}
        readOnly={props.disabled}
      />
    ),
  })
}
