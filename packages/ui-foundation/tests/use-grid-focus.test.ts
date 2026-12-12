// useGridFocus's nearest-item rule (src/hooks/use-grid-focus.ts), from
// rectangles: a wrapping grid, a short last row, a grouped list's gap, the
// edges. The hook in a browser is e2e/grid-focus.spec.ts's.
import { describe, expect, it } from 'vitest'
import { nearestItem, type GridItemBox } from '../src/hooks/use-grid-focus'

// A grid of 100×150 cards, 20 apart, `columns` wide, starting at `top`.
function grid(count: number, columns: number, top = 0, first = 0): GridItemBox[] {
  return Array.from({ length: count }, (_, i) => {
    const left = (i % columns) * 120
    const y = top + Math.floor(i / columns) * 170
    return { key: String(first + i), rect: { left, right: left + 100, top: y, bottom: y + 150 } }
  })
}

const at = (items: GridItemBox[], key: string) => items.find((item) => item.key === key)!.rect
const step = (items: GridItemBox[], key: string, direction: 'up' | 'down' | 'left' | 'right') =>
  nearestItem(
    at(items, key),
    items.filter((item) => item.key !== key),
    direction,
  )?.key ?? null

describe('nearestItem', () => {
  const four = grid(10, 4)

  it('moves left and right along a row', () => {
    expect(step(four, '1', 'right')).toBe('2')
    expect(step(four, '1', 'left')).toBe('0')
    expect(step(four, '5', 'right')).toBe('6')
  })

  it('stops at a row\'s ends: no wrap to the next row', () => {
    expect(step(four, '3', 'right')).toBeNull()
    expect(step(four, '4', 'left')).toBeNull()
  })

  it('moves up and down to the same column', () => {
    expect(step(four, '1', 'down')).toBe('5')
    expect(step(four, '6', 'up')).toBe('2')
  })

  it('stops at the top and the bottom', () => {
    expect(step(four, '2', 'up')).toBeNull()
    expect(step(four, '8', 'down')).toBeNull()
  })

  it('down onto a short last row takes the closest card in it', () => {
    // Row 3 is 8 and 9: from 7 (the fourth column) the closest is 9.
    expect(step(four, '7', 'down')).toBe('9')
    expect(step(four, '6', 'down')).toBe('9')
  })

  it('takes the nearest row, not a nearer column further away', () => {
    expect(step(four, '0', 'down')).toBe('4')
  })

  it('crosses a group heading to the next run', () => {
    const runs = [...grid(3, 4), ...grid(3, 4, 230, 3)]
    expect(step(runs, '1', 'down')).toBe('4')
    expect(step(runs, '5', 'up')).toBe('2')
  })

  it('works on a two-column wrap', () => {
    const two = grid(5, 2)
    expect(step(two, '1', 'right')).toBeNull()
    expect(step(two, '1', 'down')).toBe('3')
    expect(step(two, '3', 'down')).toBe('4')
  })

  it('finds nothing among no items', () => {
    expect(nearestItem({ left: 0, right: 10, top: 0, bottom: 10 }, [], 'down')).toBeNull()
  })
})
