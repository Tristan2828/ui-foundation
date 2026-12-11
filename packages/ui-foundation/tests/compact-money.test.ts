// compactMoney: the short figure an OverviewPage tile shows and the full
// one beside it.
import { describe, expect, it } from 'vitest'
import { compactMoney } from '../src/lib/compact-money'

describe('compactMoney', () => {
  it('writes $100,000 or more compact, to three figures, with the full amount beside it', () => {
    expect(compactMoney(1240330.12, { locale: 'en-US' })).toEqual({ value: '$1.24M', fullValue: '$1,240,330.12' })
    expect(compactMoney(408512.37, { locale: 'en-US' })).toEqual({ value: '$409K', fullValue: '$408,512.37' })
    expect(compactMoney(100000, { locale: 'en-US' })).toEqual({ value: '$100K', fullValue: '$100,000.00' })
  })

  it('writes a smaller amount in full, with nothing beside it', () => {
    expect(compactMoney(2145.5, { locale: 'en-US' })).toEqual({ value: '$2,145.50' })
    expect(compactMoney(99999.99, { locale: 'en-US' })).toEqual({ value: '$99,999.99' })
  })

  it('counts a debt by its size, and takes another currency and threshold', () => {
    expect(compactMoney(-250000, { locale: 'en-US' })).toEqual({ value: '-$250K', fullValue: '-$250,000.00' })
    expect(compactMoney(12500, { locale: 'en-US', from: 10_000, currency: 'EUR' })).toEqual({ value: '€12.5K', fullValue: '€12,500.00' })
  })
})
