// A strip figure edited in place takes `edit` (as a rail fact does) and
// KeyStats draws the inline editable value, its empty dash inside it;
// `loading` shows the labels with a bar each, never the dash; and the
// record's loading skeleton keeps a strip of `stripFigures`. Editing it
// and the skeleton's height are e2e/record-extras.spec.ts's.
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { EditInPlaceScope } from '../src/components/app/edit-in-place-scope'
import { inPlace } from '../src/components/app/edit-in-place-presets'
import { EntityView } from '../src/components/app/entity-view'
import { KeyStats } from '../src/components/app/key-stats'

const save = async () => {}

describe('KeyStats edit', () => {
  it('draws an edited figure as an inline editable value, its shown value inside', () => {
    const html = renderToStaticMarkup(
      <EditInPlaceScope>
        <KeyStats stats={[{ label: 'Boxes', edit: inPlace.number({ value: 12, save }) }]} />
      </EditInPlaceScope>,
    )
    expect(html).toContain('data-slot="editable-value"')
    expect(html).toContain('12')
    expect(html).toContain('Edit Boxes')
  })

  it('an empty edited figure is the dash, inside the editable value', () => {
    const html = renderToStaticMarkup(
      <EditInPlaceScope>
        <KeyStats emptyLabel="None" stats={[{ label: 'Boxes', edit: inPlace.number({ value: null, save }) }]} />
      </EditInPlaceScope>,
    )
    expect(html).toMatch(/data-slot="editable-value"[\s\S]*None/)
  })

  it('a plain value is drawn as it is, with no editable value', () => {
    const html = renderToStaticMarkup(<KeyStats stats={[{ label: 'Teams', value: 3 }]} />)
    expect(html).not.toContain('editable-value')
    expect(html).toContain('>3<')
  })
})

describe('KeyStats loading', () => {
  it('the labels with a bar each, busy, and never the dash', () => {
    const html = renderToStaticMarkup(<KeyStats loading stats={[{ label: 'Boxes', value: null }, { label: 'Teams', value: 3 }]} />)
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('>Boxes<')
    expect(html.match(/data-slot="skeleton"/g)).toHaveLength(2)
    expect(html).not.toContain('—')
    expect(html).not.toContain('>3<')
  })
})

describe('EntityView stripFigures', () => {
  const view = (stripFigures?: number) => {
    const router = createMemoryRouter([
      { path: '/', element: <EntityView isLoading back={{ to: '/', label: 'Projects' }} sections={[]} stripFigures={stripFigures} /> },
    ])
    return renderToStaticMarkup(<RouterProvider router={router} />)
  }

  it('the loading skeleton keeps a strip of that many figures', () => {
    const html = view(3)
    expect(html).toContain('data-slot="entity-view-strip"')
    expect(html.match(/data-slot="key-stats"/g)).toHaveLength(1)
  })

  it('without it, no strip in the skeleton', () => {
    expect(view()).not.toContain('entity-view-strip')
  })
})
