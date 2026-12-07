import { describe, expect, it } from 'vitest'
import { splitViews } from '@/components/app/split-views'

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
