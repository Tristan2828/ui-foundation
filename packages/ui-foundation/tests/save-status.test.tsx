// SaveStatus and useSaveStatusPlace (an autosaving field's routine save
// status in a place of the app's own) as rendered markup and as state: the
// place's states, several fields in one, and the live region's name. The
// field publishing to it, and nothing pinned under it, is
// e2e/edit-in-place-scope.spec.ts "the save status on the note's top line".
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SaveStatus } from '../src/components/app/save-status'
import { useSaveStatusPlace, type SaveStatusPlace } from '../src/components/app/save-status-place'
import * as foundation from '../src/index'

// A place, made the way a component makes one.
function makePlace(): SaveStatusPlace {
  let place: SaveStatusPlace | undefined
  function Take() {
    place = useSaveStatusPlace()
    return null
  }
  renderToStaticMarkup(<Take />)
  return place!
}

describe('useSaveStatusPlace', () => {
  it('is exported from the package, with SaveStatus', () => {
    expect(foundation.useSaveStatusPlace).toBe(useSaveStatusPlace)
    expect(foundation.SaveStatus).toBe(SaveStatus)
  })

  it('says nothing, then saving, then saved (with when, for its fade)', () => {
    const place = makePlace()
    expect(place.get().status).toBe(null)
    let heard = 0
    place.subscribe(() => heard++)
    place.set('a', 'saving')
    expect(place.get().status).toBe('saving')
    place.set('a', 'saved')
    expect(place.get().status).toBe('saved')
    expect(place.get().savedAt).toBeGreaterThan(0)
    // The same state again tells no one.
    place.set('a', 'saved')
    expect(heard).toBe(2)
  })

  it('with several fields: saving while any is, saved once none is', () => {
    const place = makePlace()
    place.set('a', 'saved')
    place.set('b', 'saving')
    expect(place.get().status).toBe('saving')
    place.set('b', 'saved')
    expect(place.get().status).toBe('saved')
    place.set('a', null)
    place.set('b', null)
    expect(place.get().status).toBe(null)
  })
})

describe('SaveStatus', () => {
  it('is a live region named "Save Status", empty while nothing is saving', () => {
    const html = renderToStaticMarkup(<SaveStatus place={makePlace()} />)
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-label="Save Status"')
    expect(html).not.toContain('Saving')
    expect(html).not.toContain('Saved')
  })

  it('shows "Saving…", then "Saved"', () => {
    const place = makePlace()
    place.set('a', 'saving')
    expect(renderToStaticMarkup(<SaveStatus place={place} />)).toContain('Saving…')
    place.set('a', 'saved')
    expect(renderToStaticMarkup(<SaveStatus place={place} />)).toContain('Saved')
  })
})
