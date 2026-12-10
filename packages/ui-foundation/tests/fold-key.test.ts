// foldKeyFor: the one key a record's text is folded under, so <Markdown>,
// the editor and NotesOutline built from the same record always agree.
import { describe, expect, it } from 'vitest'
import { foldKeyFor } from '../src/lib/fold-key'
import { foldKeyFor as exported } from '../src/index'

describe('foldKeyFor', () => {
  it('names the app, the record and the field', () => {
    expect(foldKeyFor('my-app', 'task', 84, 'notes')).toBe('my-app:task:84:notes')
    expect(foldKeyFor('my-app', 'task', '84', 'notes')).toBe(foldKeyFor('my-app', 'task', 84, 'notes'))
  })

  it('without a field, the record alone; two fields never share', () => {
    expect(foldKeyFor('my-app', 'task', 84)).toBe('my-app:task:84')
    expect(foldKeyFor('my-app', 'task', 84, 'notes')).not.toBe(foldKeyFor('my-app', 'task', 84, 'plan'))
    expect(foldKeyFor('a', 'task', 84)).not.toBe(foldKeyFor('b', 'task', 84))
  })

  it('is exported from the package', () => {
    expect(exported).toBe(foldKeyFor)
  })
})
