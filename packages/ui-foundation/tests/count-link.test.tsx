// CountLink's label for one and for many, `plural`, and `tableHref`, the
// address a count links to, read back the way useTableUrlState reads it.
// The touch target and the links on screen are e2e/count-link.spec.ts and
// fixtures-visual.spec.ts's "count link".
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { CountLink } from '../src/components/app/count-link'
import { readFilterState, tableHref } from '../src/hooks/table-url-changes'
import { plural } from '../src/lib/plural'

const nameOf = (node: ReactNode) => /aria-label="([^"]*)"/.exec(renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>))?.[1]

describe('plural', () => {
  it('picks the form for one, and the other for every other count', () => {
    expect(plural(1, 'task', 'tasks')).toBe('task')
    for (const count of [0, 2, 12, 1.5]) expect(plural(count, 'task', 'tasks')).toBe('tasks')
  })
})

describe('CountLink label', () => {
  const forms = { one: 'open task in Garden', other: 'open tasks in Garden' }

  it('takes both forms and picks by the count', () => {
    expect(nameOf(<CountLink count={1} to="/tasks" label={forms} />)).toBe('1 open task in Garden')
    expect(nameOf(<CountLink count={3} to="/tasks" label={forms} />)).toBe('3 open tasks in Garden')
  })

  it('takes a function of the count', () => {
    expect(nameOf(<CountLink count={2} to="/tasks" label={(count) => `${plural(count, 'item', 'items')} here`} />)).toBe('2 items here')
  })

  it('still takes a string', () => {
    expect(nameOf(<CountLink count={4} to="/tasks" label="open tasks in Garden" />)).toBe('4 open tasks in Garden')
  })

  it('has a touch target only under a coarse pointer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CountLink count={4} to="/tasks" label="tasks" />
      </MemoryRouter>,
    )
    expect(html).toContain('pointer-coarse:after:size-6')
    expect(html).not.toMatch(/(?<!pointer-coarse:)after:absolute/)
  })
})

describe('tableHref', () => {
  it('writes one value once and several as the name repeated, leaving out empty filters', () => {
    expect(tableHref('/tasks', { categoryIds: [3], status: ['todo', 'doing'], q: '', owner: null, area: undefined, tags: [] })).toBe(
      '/tasks?categoryIds=3&status=todo&status=doing',
    )
    expect(tableHref('/tasks', { project: 7, done: false })).toBe('/tasks?project=7&done=false')
    expect(tableHref('/tasks', {})).toBe('/tasks')
  })

  it('encodes values', () => {
    expect(tableHref('/notes', { q: 'a&b c' })).toBe('/notes?q=a%26b+c')
  })

  it('is read back as the same filters, without the default view', () => {
    const href = tableHref('/tasks', { project: 7, status: ['todo', 'doing'] })
    const state = readFilterState(new URLSearchParams(href.split('?')[1]), ['project'] as const, ['status'] as const, {
      filters: {},
      multiFilters: { status: ['todo', 'doing', 'done'] },
    })
    expect(state.filters.project).toBe('7')
    expect(state.multiFilters.status).toEqual(['todo', 'doing'])
    expect(state.atDefault).toBe(false)
  })
})
