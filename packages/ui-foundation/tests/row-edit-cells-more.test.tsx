// The row-edit cells beyond a name, a choice and a link: each an
// EditableValue over its preset, reading as the same field does on a
// record's view; an empty one reads as the dash. And any EditableValue
// whose value is empty reads as the empty text (EmptyText), its own
// words when given.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { editInPlace } from '../src/components/app/edit-in-place'
import { EditInPlaceScope } from '../src/components/app/edit-in-place-scope'
import { EditableValue } from '../src/components/app/editable-value'
import { DateCell, MultiChoiceCell, OptionalChoiceCell, RatingCell, TextCell } from '../src/components/app/row-edit-cells'

const save = async () => {}
const render = (node: React.ReactNode) => renderToStaticMarkup(<EditInPlaceScope>{node}</EditInPlaceScope>)
const DASH = /data-slot="empty-value"[^>]*><span aria-hidden="true">—<\/span><span class="sr-only">Not set<\/span>/

describe('more row-edit cells', () => {
  it('TextCell: the text, or the dash', () => {
    expect(render(<TextCell label="Author of Dune" value="Herbert" save={save} />)).toContain('Herbert')
    expect(render(<TextCell label="Author of Dune" value={null} save={save} />)).toMatch(DASH)
    expect(render(<TextCell label="Author of Dune" value={null} save={save} />)).toContain('Edit Author of Dune')
  })

  it('DateCell: the day as the app formats days, or the dash', () => {
    expect(render(<DateCell label="Watched of Dune" value="2026-03-14" save={save} format={{ month: 'short', day: 'numeric', year: 'numeric' }} />)).toContain('Mar 14, 2026')
    expect(render(<DateCell label="Watched of Dune" value={null} save={save} />)).toMatch(DASH)
  })

  it('RatingCell: the stars, always there', () => {
    expect(render(<RatingCell label="Rating of Dune" value={4} save={save} />)).toContain('data-slot="rating-input"')
  })

  it('OptionalChoiceCell: the label, or its empty words', () => {
    const options = [{ value: 'book', label: 'Book' }, { value: 'film', label: 'Film' }] as const
    expect(render(<OptionalChoiceCell label="Format of Dune" value="film" options={options} save={save} />)).toContain('Film')
    expect(render(<OptionalChoiceCell label="Format of Dune" value={null} options={options} save={save} emptyLabel="No format" />)).toContain('No format')
  })

  it("MultiChoiceCell: the picks in the options' order, or the dash", () => {
    const options = [{ id: 'a', label: 'Award' }, { id: 'b', label: 'Banned' }, { id: 'c', label: 'Classic' }]
    expect(render(<MultiChoiceCell label="Tags of Dune" value={['c', 'a']} options={options} save={save} />)).toContain('Award, Classic')
    expect(render(<MultiChoiceCell label="Tags of Dune" value={[]} options={options} save={save} />)).toMatch(DASH)
  })
})

describe('EditableValue empty', () => {
  const edit = editInPlace<string>({ kind: 'text', value: '', save, control: () => null })
  it.each([null, undefined, '', false])('children %s read as the dash', (children) => {
    expect(render(<EditableValue label="Goal" edit={edit}>{children}</EditableValue>)).toMatch(DASH)
  })
  it('its own words when given', () => {
    expect(render(<EditableValue label="Goal" edit={edit} emptyLabel="No goal yet" />)).toContain('No goal yet')
  })
  it('a value is drawn as it is', () => {
    expect(render(<EditableValue label="Goal" edit={edit}>Win</EditableValue>)).not.toContain('empty-value')
  })
})
