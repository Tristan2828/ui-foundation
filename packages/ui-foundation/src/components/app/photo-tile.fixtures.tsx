import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Button } from '@/components/ui/button'
import type { ImageUpload } from '@/lib/image-file'
import { EntityView } from './entity-view'
import { ImageViewer } from './image-viewer'
import { delayedUpload, SAVED_PHOTO, WIDE_PHOTO } from './image-upload.fixtures'
import { photoInPlace } from './photo-in-place'
import { PhotoTile } from './photo-tile'

// PhotoTile, a record's photo on its view, as an app uses it, with a fake
// upload (1.2s) and a save that takes 300ms. Under each record, the photo
// id it last saved (e2e/photo-tile.spec.ts; axe in both themes there and
// through e2e/fixtures-visual.spec.ts).
// - Default: a record with no photo: its header's empty tile (`leading`,
//   the `thumb` tile) and its Photo section's pencil (`photoInPlace`).
// - WithPhoto: a record with a photo, in its header and whole in its
//   Photo section (the `large` tile).
// - SaveFails: every save is refused; the dialog says why.
// - AppViewer: the app's own viewer (the photo, then a drawing) through
//   `onOpen`, its Replace action opening the tile's dialog.
// - AllLooks: every look at once, for axe and the token check.

// The fake storage: a saved photo's id is its address, so thumbFor and
// viewFor are the id itself.
const PHOTOS: Record<string, string> = { saved: SAVED_PHOTO, wide: WIDE_PHOTO }
const addressOf = (id: string) => PHOTOS[id] ?? id
const upload: ImageUpload = async (file) => {
  const stored = await delayedUpload()(file)
  PHOTOS[stored.id] = stored.url ?? stored.thumbUrl
  return stored
}

function useRecordPhoto(initial: string | null, refuse = false) {
  const [photo, setPhoto] = useState<string | null>(initial)
  const save = (id: string | null) =>
    new Promise<void>((resolve, reject) =>
      setTimeout(() => {
        if (refuse) {
          reject({ kind: 'server', message: 'The photo could not be saved. Try again.' })
          return
        }
        setPhoto(id)
        resolve()
      }, 300),
    )
  return [photo, save] as const
}

function Saved({ slug, photo }: { slug: string; photo: string | null }) {
  return (
    <p className="type-caption text-muted-foreground">
      Saved: <output data-testid={`${slug}-saved`}>{photo ?? 'none'}</output>
    </p>
  )
}

function PlantRecord({ name, initial, refuse = false }: { name: string; initial: string | null; refuse?: boolean }) {
  const slug = name.toLowerCase().replace(/\W+/g, '-')
  const [photo, save] = useRecordPhoto(initial, refuse)
  return (
    <div data-record={slug} className="flex flex-col gap-3">
      <EntityView
        isLoading={false}
        back={{ to: '/', label: 'Plants' }}
        title={name}
        leading={
          <PhotoTile
            value={photo}
            thumbFor={addressOf}
            viewFor={addressOf}
            alt={`Photo of ${name}`}
            caption={name}
            save={save}
            upload={upload}
          />
        }
        sections={[
          {
            title: 'Photo',
            emptyLabel: 'No photo',
            edit: photoInPlace({ value: photo, save, upload, thumbFor: addressOf }),
            content: photo !== null && (
              <PhotoTile
                size="large"
                value={photo}
                thumbFor={addressOf}
                viewFor={addressOf}
                alt={`Photo of ${name}`}
                caption={name}
                save={save}
                upload={upload}
              />
            ),
          },
        ]}
      />
      <Saved slug={slug} photo={photo} />
    </div>
  )
}

function InRouter({ children }: { children: React.ReactNode }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: children }]))
  return <RouterProvider router={router} />
}

const meta: Meta<typeof PhotoTile> = {
  title: 'app/PhotoTile',
  component: PhotoTile,
  parameters: { controls: { disable: true } },
}

export default meta

export const Default: StoryObj<typeof PhotoTile> = {
  render: () => (
    <InRouter>
      <PlantRecord name="Fern" initial={null} />
    </InRouter>
  ),
}

export const WithPhoto: StoryObj<typeof PhotoTile> = {
  render: () => (
    <InRouter>
      <PlantRecord name="Monstera" initial="saved" />
    </InRouter>
  ),
}

export const SaveFails: StoryObj<typeof PhotoTile> = {
  render: () => (
    <InRouter>
      <PlantRecord name="Cactus" initial={null} refuse />
    </InRouter>
  ),
}

// The app's viewer shows the record's other pictures after its photo, so
// the tile opens that, and the app's Replace action opens the tile's dialog.
function AppViewerRecord() {
  const [photo, save] = useRecordPhoto('saved')
  const [shown, setShown] = useState<number | null>(null)
  const [picking, setPicking] = useState(false)
  const images = [
    ...(photo === null ? [] : [{ src: addressOf(photo), alt: 'Photo of Pothos', caption: 'Pothos' }]),
    { src: WIDE_PHOTO, alt: 'Drawing: where the Pothos hangs', caption: 'Where it hangs' },
  ]
  return (
    <div data-record="pothos" className="flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <PhotoTile
          value={photo}
          thumbFor={addressOf}
          alt="Photo of Pothos"
          save={save}
          upload={upload}
          onOpen={() => setShown(0)}
          picking={picking}
          onPickingChange={setPicking}
        />
        <h2 className="type-page-title">Pothos</h2>
      </div>
      <ImageViewer
        images={images}
        index={shown}
        onIndexChange={setShown}
        title="Pothos"
        actions={(_image, index) =>
          index === 0 && photo !== null ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setShown(null)
                setPicking(true)
              }}
            >
              Change Photo
            </Button>
          ) : null
        }
      />
      <Saved slug="pothos" photo={photo} />
    </div>
  )
}

export const AppViewer: StoryObj<typeof PhotoTile> = { render: () => <AppViewerRecord /> }

function Looks() {
  const never: ImageUpload = () => new Promise(() => {})
  const save = () => Promise.resolve()
  const looks: { label: string; value: string | null; size?: 'thumb' | 'large'; readOnly?: boolean }[] = [
    { label: 'Empty', value: null },
    { label: 'With a photo', value: 'saved' },
    { label: 'Address missing', value: '/missing-photo.png' },
    { label: 'Large', value: 'wide', size: 'large' },
    { label: 'Read-only, empty', value: null, readOnly: true },
    { label: 'Read-only, a photo', value: 'saved', readOnly: true },
  ]
  return (
    <div className="flex flex-col gap-6">
      {looks.map(({ label, ...props }) => (
        <section key={label} className="flex flex-col gap-2">
          <h3 className="type-label text-muted-foreground">{label}</h3>
          <PhotoTile thumbFor={addressOf} viewFor={addressOf} alt={`Photo: ${label}`} save={save} upload={never} {...props} />
        </section>
      ))}
    </div>
  )
}

export const AllLooks: StoryObj<typeof PhotoTile> = { render: () => <Looks /> }
