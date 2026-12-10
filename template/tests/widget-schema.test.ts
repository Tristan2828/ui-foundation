import { describe, expect, it } from 'vitest'
import { availableFromToDay, dayToAvailableFrom } from '../src/routes/widgets/widget-schema'

describe('availableFrom date conversion', () => {
  it('sends a picked calendar day at UTC midnight, not local midnight', () => {
    expect(dayToAvailableFrom('2026-09-15')).toBe('2026-09-15T00:00:00.000Z')
  })

  it('round-trips a calendar day through the wire datetime unchanged', () => {
    expect(availableFromToDay(dayToAvailableFrom('2026-01-01'))).toBe('2026-01-01')
  })

  it('reads the UTC calendar day out of a non-midnight wire value', () => {
    expect(availableFromToDay('2025-06-01T23:30:00Z')).toBe('2025-06-01')
  })
})
