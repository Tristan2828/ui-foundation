// PhotoTile rendered to markup: the thumbnail from `thumbFor` on the
// `thumb` tile and the full photo from `viewFor` on the `large` one; an
// empty tile that adds one, or says there's none when read-only; and
// photoInPlace's edit saving at once. Adding, replacing and the viewer are
// e2e/photo-tile.spec.ts's.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { photoInPlace } from '../src/components/app/photo-in-place'
import { PhotoTile, type PhotoTileProps } from '../src/components/app/photo-tile'
import type { ImageUpload } from '../src/lib/image-file'

const never: ImageUpload<number> = () => new Promise(() => {})
const save = () => Promise.resolve()

const tile = (props: Partial<PhotoTileProps<number>> = {}) =>
  renderToStaticMarkup(
    <PhotoTile<number>
      value={7}
      thumbFor={(id) => `/files/${id}/thumb`}
      viewFor={(id) => `/files/${id}`}
      alt="Photo of Fern"
      save={save}
      upload={never}
      {...props}
    />,
  )

describe('PhotoTile', () => {
  it('opens the photo: the thumbnail on a thumb tile, the full photo on a large one', () => {
    const thumb = tile()
    expect(thumb).toContain('aria-label="Open Photo"')
    expect(thumb).toContain('src="/files/7/thumb"')
    expect(thumb).toContain('alt="Photo of Fern"')
    expect(tile({ size: 'large' })).toContain('src="/files/7"')
  })

  it('falls back to the thumbnail when there is no viewFor', () => {
    expect(tile({ size: 'large', viewFor: undefined })).toContain('src="/files/7/thumb"')
  })

  it('adds a photo when empty, and only says there is none when read-only', () => {
    const empty = tile({ value: null })
    expect(empty).toContain('aria-label="No Photo: Add One"')
    expect(empty).not.toContain('<img')
    const readOnly = tile({ value: null, readOnly: true })
    expect(readOnly).toContain('aria-label="No photo"')
    expect(readOnly).not.toContain('<button')
  })

  it('names its buttons with the noun', () => {
    expect(tile({ noun: 'cover' })).toContain('aria-label="Open Cover"')
    expect(tile({ value: null, noun: 'cover' })).toContain('aria-label="No Cover: Add One"')
  })
})

describe('photoInPlace', () => {
  it('is a choice that saves the moment a photo is stored, starting from the saved id', () => {
    const saved: (number | null)[] = []
    const edit = photoInPlace<number>({
      value: 7,
      save: async (id) => void saved.push(id),
      upload: never,
      thumbFor: (id) => `/files/${id}/thumb`,
    })
    expect(edit.kind).toBe('choice')
    expect(edit.value).toBe(7)
    void edit.save(null)
    expect(saved).toEqual([null])
  })
})
