import { describe, expect, it } from 'vitest'
import { groupMenuViews, splitViews } from '@/components/app/split-views'

const ids = (views: readonly { id: string }[]) => views.map((view) => view.id)
const VIEWS = [{ id: 'a' }, { id: 'b' }, { id: 'rate', inMenu: true }, { id: 'c' }, { id: 'd' }]

describe('splitViews', () => {
  it('keeps the first `shown` views as pills, the rest in the menu in order', () => {
    const { pills, menu } = splitViews(VIEWS, 2)
    expect(ids(pills)).toEqual(['a', 'b'])
    expect(ids(menu)).toEqual(['rate', 'c', 'd'])
  })

  it('puts an inMenu view in the menu even with room for it', () => {
    const { pills, menu } = splitViews(VIEWS, 10)
    expect(ids(pills)).toEqual(['a', 'b', 'c', 'd'])
    expect(ids(menu)).toEqual(['rate'])
  })

  it('without `shown`, every view but an inMenu one is a pill', () => {
    expect(ids(splitViews(VIEWS).menu)).toEqual(['rate'])
    const two: { id: string; inMenu?: boolean }[] = [{ id: 'a' }, { id: 'b' }]
    expect(splitViews(two).menu).toEqual([])
  })
})

describe('groupMenuViews', () => {
  it('puts each group first, under its heading, then the ungrouped views', () => {
    const menu = [{ id: 'c' }, { id: 'mine1', group: 'Yours' }, { id: 'rate' }, { id: 'mine2', group: 'Yours' }]
    expect(groupMenuViews(menu).map((section) => [section.heading, ids(section.views)])).toEqual([
      ['Yours', ['mine1', 'mine2']],
      [null, ['c', 'rate']],
    ])
  })

  it('orders groups by their first view, and leaves out an empty rest', () => {
    const menu = [{ id: 'b1', group: 'B' }, { id: 'a1', group: 'A' }, { id: 'b2', group: 'B' }]
    expect(groupMenuViews(menu).map((section) => section.heading)).toEqual(['B', 'A'])
  })

  it('treats a blank group as none, and no groups as one plain section', () => {
    expect(groupMenuViews([{ id: 'a', group: '' }, { id: 'b' }])).toEqual([{ heading: null, views: [{ id: 'a', group: '' }, { id: 'b' }] }])
    expect(groupMenuViews([])).toEqual([])
  })
})
