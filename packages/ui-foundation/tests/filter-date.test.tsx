// FilterDate's words while off (#473): "Any <label> Date" in the label's own
// case, with no second "Date" when the label ends in one. The trigger is
// named by what it shows, so its accessible name carries the same words.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FilterDate } from '../src/components/app/filter-date'
import { filterDateAnyLabel } from '../src/components/app/filter-name'

const noop = () => {}

describe('filterDateAnyLabel', () => {
  it('adds "Date" to a label without it, keeping the label\'s case', () => {
    expect(filterDateAnyLabel('Due')).toBe('Any Due Date')
    expect(filterDateAnyLabel('Purchased')).toBe('Any Purchased Date')
  })

  it('adds no second "Date" to a label that ends in one, in any case', () => {
    expect(filterDateAnyLabel('Release Date')).toBe('Any Release Date')
    expect(filterDateAnyLabel('Due Date')).toBe('Any Due Date')
    expect(filterDateAnyLabel('Start date')).toBe('Any Start date')
    expect(filterDateAnyLabel('Date')).toBe('Any Date')
  })

  it('reads a word that only ends in "date" as a word of its own', () => {
    expect(filterDateAnyLabel('Update')).toBe('Any Update Date')
  })
})

describe('FilterDate', () => {
  it('shows the default while off', () => {
    const html = renderToStaticMarkup(<FilterDate label="Release Date" value="" onValueChange={noop} />)
    expect(html).toContain('Any Release Date')
    expect(html).not.toContain('Date Date')
    expect(html).not.toMatch(/any release date date/i)
  })

  it('shows the app\'s own anyLabel when given one', () => {
    const html = renderToStaticMarkup(<FilterDate label="Due" value="" onValueChange={noop} anyLabel="Whenever" />)
    expect(html).toContain('Whenever')
    expect(html).not.toContain('Any Due Date')
  })
})
