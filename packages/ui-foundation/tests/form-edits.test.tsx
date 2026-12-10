// formEdits: a record's edits in place from its form. A field's save sends
// only the wire keys its change moved (and a `together` group's), nothing
// when nothing moved; it's checked by the form's own rule in its words; a
// preset keeps its control and look with the form's rule, its "none"
// (null) reaching the rule as the form's ''.
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { inPlace } from '../src/components/app/edit-in-place-presets'
import { formEdits } from '../src/components/app/form-edits'

const schema = z.object({
  name: z.string().trim().min(1, 'Give it a name'),
  price: z.string(),
  from: z.string(),
  until: z.string(),
  format: z.enum(['book', 'film', '']),
})
type Values = z.infer<typeof schema>
// The form's conversion: price as a number, '' as null, `range` from two fields.
const toWire = (values: Values) => ({
  name: values.name,
  price: values.price === '' ? null : Number(values.price),
  startsOn: values.from || null,
  endsOn: values.until || null,
  format: values.format || null,
})
const VALUES: Values = { name: 'Dune', price: '12', from: '2026-01-01', until: '2026-02-01', format: 'book' }

function setUp(together?: readonly (readonly string[])[]) {
  const sent: Record<string, unknown>[] = []
  const edits = formEdits({ values: VALUES, schema, toWire, save: async (update) => void sent.push(update), together })
  return { edits, sent }
}

describe('formEdits', () => {
  it('sends only the wire keys the change moved, converted as the form converts them', async () => {
    const { edits, sent } = setUp()
    await edits.save('price')('12.5')
    expect(sent).toEqual([{ price: 12.5 }])
  })

  it('sends nothing when the wire is the same', async () => {
    const { edits, sent } = setUp()
    await edits.save('price')('12.0')
    expect(sent).toEqual([])
  })

  it('a together group travels whole when one of it changed', async () => {
    const { edits, sent } = setUp([['startsOn', 'endsOn']])
    await edits.save('until')('2026-03-01')
    expect(sent).toEqual([{ endsOn: '2026-03-01', startsOn: '2026-01-01' }])
  })

  it("a field's edit has the form's value and rule, in its words", () => {
    const { edits } = setUp()
    const name = edits.edit('name', { kind: 'text', control: () => null })
    expect(name.value).toBe('Dune')
    const refused = name.schema!.safeParse('  ')
    expect(refused.success).toBe(false)
    expect(!refused.success && refused.error.issues[0]?.message).toBe('Give it a name')
  })

  it("a preset keeps its control and look; its null reaches the form's rule as ''", async () => {
    const { edits, sent } = setUp()
    const format = edits.preset(
      'format',
      inPlace.select({ value: 'book' as const, options: [{ value: 'book', label: 'Book' }, { value: 'film', label: 'Film' }], save: async () => {} }),
    )
    expect(format.kind).toBe('choice')
    const none = format.schema!.safeParse(null)
    expect(none).toEqual({ success: true, data: '' })
    await format.save('')
    expect(sent).toEqual([{ format: null }])
  })
})
