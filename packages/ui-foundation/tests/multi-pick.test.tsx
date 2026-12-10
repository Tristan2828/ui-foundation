// MultiPick rendered to markup: the chips alone with `filter={false}`, and
// the development warning when nothing would save a pick. The picker in a
// browser is e2e/multi-pick.spec.ts's.
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MultiPick, type MultiPickOption } from '../src/components/app/multi-pick'

const DAYS: MultiPickOption<string>[] = ['Mon', 'Tue', 'Wed'].map((day) => ({ id: day, label: day }))

afterEach(() => vi.restoreAllMocks())

describe('MultiPick', () => {
  it('filter={false}: the chips and no box, and no Create', () => {
    const html = renderToStaticMarkup(
      <MultiPick options={DAYS} value={['Mon']} onValueChange={() => {}} filter={false} onCreate={() => Promise.resolve(null)} aria-label="Days" />,
    )
    expect(html).not.toContain('type="search"')
    expect(html).not.toContain('data-create')
    expect(html.match(/data-slot="toggle-group-item"/g)).toHaveLength(3)
    // The box is there by default.
    expect(renderToStaticMarkup(<MultiPick options={DAYS} value={[]} onValueChange={() => {}} aria-label="Days" />)).toContain('type="search"')
  })

  it('warns once, in development, when a changeable picker has neither onValueChange nor onPick', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderToStaticMarkup(<MultiPick options={DAYS} value={[]} aria-label="Unsaved days" />)
    renderToStaticMarkup(<MultiPick options={DAYS} value={[]} aria-label="Unsaved days" />)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('MultiPick "Unsaved days"')
  })

  it('stays quiet when it saves, or is read-only', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderToStaticMarkup(<MultiPick options={DAYS} value={[]} onValueChange={() => {}} aria-label="Form days" />)
    renderToStaticMarkup(<MultiPick options={DAYS} value={[]} onPick={() => Promise.resolve()} aria-label="Picked days" />)
    renderToStaticMarkup(<MultiPick options={DAYS} value={[]} readOnly aria-label="Shown days" />)
    expect(warn).not.toHaveBeenCalled()
  })
})
