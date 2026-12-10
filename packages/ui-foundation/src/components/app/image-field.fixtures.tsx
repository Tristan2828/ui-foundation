import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { shrinkImage, type ImageUpload } from '@/lib/image-file'
import { ImageRulesContext } from '@/lib/image-rules'
import { EntityForm } from './entity-form'
import { FormDialog } from './form-dialog'
import { ImageField } from './image-field'
import { delayedUpload, failingUpload, SAVED_PHOTO } from './image-upload.fixtures'

// One photo on a record, on the package's form layer (EntityForm,
// react-hook-form, zod), with a fake upload: a delayed store, a refusal
// from the "server", and a size limit; and an app's number ids in a
// FormDialog, its rules set once and the thumbnail opening large. Each
// form shows the value it would save (e2e/images.spec.ts; axe in both
// themes there, in every state, and here through
// e2e/fixtures-visual.spec.ts).

const MB = 1024 * 1024

const schema = z.object({
  name: z.string().min(1, 'Give the plant a name.'),
  photoId: z.string().nullable(),
})
type PlantForm = z.infer<typeof schema>

function PlantPhotoForm({
  title,
  upload,
  maxSize,
  initial,
}: {
  title: string
  upload: ImageUpload
  maxSize?: number
  initial: PlantForm & { photoUrl?: string }
}) {
  const slug = title.toLowerCase().replace(/\W+/g, '-')
  const form = useForm<PlantForm>({ resolver: zodResolver(schema), defaultValues: { name: initial.name, photoId: initial.photoId } })
  const [saved, setSaved] = useState<PlantForm | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <div data-form={slug} className="flex flex-col gap-3">
      <EntityForm
        title={title}
        onSubmit={form.handleSubmit(setSaved)}
        isSubmitting={false}
        submitLabel="Save"
        onCancel={() => form.reset()}
      >
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid || undefined}>
              <FieldLabel htmlFor={`${slug}-name`}>Name</FieldLabel>
              <Input id={`${slug}-name`} {...field} aria-invalid={fieldState.invalid || undefined} />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="photoId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid || undefined}>
              <FieldLabel htmlFor={`${slug}-photo`} id={`${slug}-photo-label`}>
                Photo
              </FieldLabel>
              <ImageField
                id={`${slug}-photo`}
                aria-labelledby={`${slug}-photo-label`}
                aria-describedby={`${slug}-photo-hint`}
                value={field.value}
                // The record's saved photo; one uploaded here shows its own thumbnail.
                thumbUrl={field.value === initial.photoId ? initial.photoUrl : null}
                onChange={field.onChange}
                upload={upload}
                maxSize={maxSize}
                invalid={fieldState.invalid}
                onBusyChange={setBusy}
              />
              <FieldDescription id={`${slug}-photo-hint`}>
                JPEG, PNG or WebP{maxSize ? `, up to ${maxSize / MB} MB` : ''}.
              </FieldDescription>
            </Field>
          )}
        />
      </EntityForm>
      <p className="type-caption text-muted-foreground">
        Uploading: <output data-testid={`${slug}-busy`}>{busy ? 'yes' : 'no'}</output> · Saved:{' '}
        <output data-testid={`${slug}-saved`}>{saved ? JSON.stringify(saved) : 'nothing yet'}</output>
      </p>
    </div>
  )
}

const meta: Meta<typeof ImageField> = {
  title: 'app/ImageField',
  component: ImageField,
  parameters: { controls: { disable: true } },
}

export default meta

// An empty field and one with the record's photo; each upload takes 1.2s.
export const Default: StoryObj<typeof ImageField> = {
  render: () => (
    <div className="flex flex-col gap-10">
      <PlantPhotoForm title="New Plant" upload={delayedUpload()} initial={{ name: 'Fern', photoId: null }} />
      <PlantPhotoForm
        title="Edit Plant"
        upload={delayedUpload()}
        initial={{ name: 'Monstera', photoId: 'file-saved', photoUrl: SAVED_PHOTO }}
      />
    </div>
  ),
}

// What's refused: every upload fails on the "server", and the second
// field takes files up to 1 MB (a bigger one is refused before it's sent).
export const Refusals: StoryObj<typeof ImageField> = {
  render: () => (
    <div className="flex flex-col gap-10">
      <PlantPhotoForm title="Upload Fails" upload={failingUpload()} initial={{ name: 'Cactus', photoId: null }} />
      <PlantPhotoForm title="Size Limit" upload={delayedUpload()} maxSize={MB} initial={{ name: 'Pothos', photoId: null }} />
    </div>
  ),
}

// Every look at once, for axe and the token check: empty, a photo, one
// whose address doesn't load (the glyph), read-only, and refused by the
// form (`invalid`).
function Looks() {
  const never: ImageUpload = () => new Promise(() => {})
  return (
    <FieldGroup className="max-w-xl">
      {[
        { label: 'Empty', value: null },
        { label: 'With a photo', value: 'a', thumbUrl: SAVED_PHOTO },
        { label: 'Address missing', value: 'b', thumbUrl: null },
        { label: 'Read-only', value: 'c', thumbUrl: SAVED_PHOTO, readOnly: true },
        { label: 'Refused', value: null, invalid: true },
      ].map(({ label, ...props }) => {
        const slug = label.toLowerCase().replace(/\W+/g, '-')
        return (
          <Field key={label} data-invalid={props.invalid || undefined}>
            <FieldLabel htmlFor={slug} id={`${slug}-label`}>
              {label}
            </FieldLabel>
            <ImageField id={slug} aria-labelledby={`${slug}-label`} onChange={() => {}} upload={never} {...props} />
            {props.invalid && <FieldError>Add a photo of the plant.</FieldError>}
          </Field>
        )
      })}
    </FieldGroup>
  )
}

export const AllLooks: StoryObj<typeof ImageField> = { render: () => <Looks /> }

// The upload an app writes, shrinking first: `shrinkImage` redraws the
// picked photo (upright, at most 2560 px on its long edge, as WebP, with
// no EXIF) and the "server" stores what it's sent. Under the form, what
// was sent (e2e/image-shrink.spec.ts).
function ShrunkPhotoForm() {
  const [sent, setSent] = useState('nothing yet')
  const upload: ImageUpload = async (file) => {
    const small = await shrinkImage(file)
    let drawn = 'not a picture'
    try {
      const bitmap = await createImageBitmap(small)
      drawn = `${bitmap.width} × ${bitmap.height}`
      bitmap.close()
    } catch {
      // Not one the browser reads: sent as it was picked.
    }
    setSent(`${small.name} · ${small.type} · ${drawn} · ${small.size} bytes`)
    const url = URL.createObjectURL(small)
    return { id: `shrunk-${small.size}`, thumbUrl: url, url }
  }
  return (
    <div className="flex flex-col gap-3">
      <PlantPhotoForm title="Shrink Before Upload" upload={upload} initial={{ name: 'Fern', photoId: null }} />
      <p className="type-caption text-muted-foreground">
        Sent: <output data-testid="shrink-sent">{sent}</output>
      </p>
    </div>
  )
}

export const ShrunkBeforeUpload: StoryObj<typeof ImageField> = { render: () => <ShrunkPhotoForm /> }

// A field taken away mid-upload (a step of a form left, a section folded):
// the form must hear it's no longer busy, or its submit stays held.
function RemovedMidUpload() {
  const [shown, setShown] = useState(true)
  const [busy, setBusy] = useState(false)
  const never: ImageUpload = () => new Promise(() => {})
  return (
    <div className="flex max-w-xl flex-col gap-3">
      {shown && (
        <Field>
          <FieldLabel htmlFor="removed-photo" id="removed-photo-label">
            Photo
          </FieldLabel>
          <ImageField id="removed-photo" aria-labelledby="removed-photo-label" value={null} onChange={() => {}} upload={never} onBusyChange={setBusy} />
        </Field>
      )}
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => setShown(false)}>
          Remove the Field
        </Button>
        <Button disabled={busy}>Save</Button>
      </div>
      <p className="type-caption text-muted-foreground">
        Uploading: <output data-testid="removed-busy">{busy ? 'yes' : 'no'}</output>
      </p>
    </div>
  )
}

export const RemovedMidUploadField: StoryObj<typeof ImageField> = { name: 'Removed Mid-Upload', render: () => <RemovedMidUpload /> }

// An app whose records keep a photo's id as a number, in a FormDialog:
// the Controller passes `field.value` and `field.onChange` straight
// through, `thumbFor(id)` gives a stored photo's thumbnail and
// `viewFor(id)` its full size (the thumbnail opens it large). The app's
// image rules are set once, around the app (`FoundationProviders images`
// is this provider): PNG only, up to 1 MB, with no `accept` or `maxSize`
// on the field. Save waits while a photo uploads, with nothing wired.
const numberSchema = z.object({ name: z.string().min(1, 'Give the plant a name.'), photoId: z.number().nullable() })
type NumberPlant = z.infer<typeof numberSchema>

// The app's storage: a stored photo's addresses from its number id.
const stored = new Map<number, string>([[1, SAVED_PHOTO]])
const thumbFor = (id: number) => stored.get(id) ?? null
let nextPhoto = 2
const numberUpload: ImageUpload<number> = (file) =>
  new Promise((resolve) =>
    setTimeout(() => {
      const id = nextPhoto++
      const url = URL.createObjectURL(file)
      stored.set(id, url)
      resolve({ id, thumbUrl: url })
    }, 1200),
  )

function NumberIdsDialog() {
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState<NumberPlant | null>(null)
  const form = useForm<NumberPlant>({ resolver: zodResolver(numberSchema), defaultValues: { name: 'Monstera', photoId: 1 } })
  return (
    <ImageRulesContext.Provider value={{ accept: ['image/png'], maxSize: MB }}>
      <div className="flex flex-col gap-3">
        <Button variant="outline" className="w-fit" onClick={() => setOpen(true)}>
          Edit Plant
        </Button>
        <p className="type-caption text-muted-foreground">
          Saved: <output data-testid="number-saved">{saved ? JSON.stringify(saved) : 'nothing yet'}</output>
        </p>
      </div>
      <FormDialog
        title="Edit Plant"
        open={open}
        onOpenChange={setOpen}
        onSubmit={form.handleSubmit((values) => {
          setSaved(values)
          setOpen(false)
        })}
        isSubmitting={false}
        submitLabel="Save"
      >
        <Controller
          control={form.control}
          name="name"
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor="number-name">Name</FieldLabel>
              <Input id="number-name" {...field} />
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="photoId"
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor="number-photo" id="number-photo-label">
                Photo
              </FieldLabel>
              <ImageField
                id="number-photo"
                aria-labelledby="number-photo-label"
                value={field.value}
                onChange={field.onChange}
                upload={numberUpload}
                thumbFor={thumbFor}
                viewFor={thumbFor}
              />
            </Field>
          )}
        />
      </FormDialog>
    </ImageRulesContext.Provider>
  )
}

export const NumberIdsInADialog: StoryObj<typeof ImageField> = { render: () => <NumberIdsDialog /> }
