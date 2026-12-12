import { readFileSync } from 'node:fs'
import path from 'node:path'
import * as rruleModule from 'rrule'
import { describe, expect, it } from 'vitest'
import {
  atLocal,
  formatRule,
  nextAfterCompletion,
  nextOccurrence,
  nextOccurrences,
  normalizeRecurrence,
  parseRule,
  recurrenceFromWeekdays,
  recurrenceProblem,
  WEEKDAY_CODES,
  weekStartMatters,
  type Recurrence,
} from '@/lib/recurrence'

// src/lib/recurrence.ts. The shared cases are the ones the backend's
// packages/backend-foundation/tests/test_recurrence.py checks, so a screen
// and the server agree on every next occurrence.
type Case = {
  name: string
  recurrence: Recurrence
  after: string
  count: number
  next: string[]
  doneAt?: string
  nextAfterDone?: string | null
}
const CASES = (
  JSON.parse(readFileSync(path.join(import.meta.dirname, 'fixtures/recurrence-cases.json'), 'utf8')) as { cases: Case[] }
).cases

const iso = (moment: Date | null) => (moment ? moment.toISOString().replace('.000Z', 'Z') : null)
const rule = (text: string, more: Partial<Recurrence> = {}): Recurrence => ({
  rule: text,
  start: '2026-11-01',
  times: ['09:00'],
  timeZone: 'America/Chicago',
  fromCompletion: false,
  ...more,
})

describe('the shared cases', () => {
  it.each(CASES.map((each) => [each.name, each] as const))('%s', (_, each) => {
    const value = normalizeRecurrence(each.recurrence)
    expect(value.rule).toBe(each.recurrence.rule)
    expect(nextOccurrences(value, new Date(each.after), each.count).map(iso)).toEqual(each.next)
    if (each.doneAt) expect(iso(nextAfterCompletion(value, new Date(each.doneAt)))).toBe(each.nextAfterDone)
  })
})

// Recurrences both engines accept or refuse alike
// (tests/fixtures/recurrence-validation.json); the backend's suite reads it too.
type Validation = { name: string; recurrence: Recurrence; rule?: string; times?: string[]; refused?: true }
const VALIDATION = (
  JSON.parse(readFileSync(path.join(import.meta.dirname, 'fixtures/recurrence-validation.json'), 'utf8')) as { cases: Validation[] }
).cases

describe('the shared validation cases', () => {
  it.each(VALIDATION.map((each) => [each.name, each] as const))('%s', (_, each) => {
    if (each.refused) {
      expect(recurrenceProblem(each.recurrence)).not.toBeNull()
      return
    }
    const value = normalizeRecurrence(each.recurrence)
    expect(value.rule).toBe(each.rule)
    if (each.times) expect(value.times).toEqual(each.times)
  })
})

// Random recurrences and early years with their next occurrences, written
// by the backend's engine (packages/backend-foundation/scripts/recurrence_walks.py);
// its suite checks the same file.
type Walk = { recurrence: Recurrence; after: string; next: string[]; nextAfterDone?: string | null }
const WALKS = (
  JSON.parse(readFileSync(path.join(import.meta.dirname, 'fixtures/recurrence-walks.json'), 'utf8')) as { cases: Walk[] }
).cases

describe('the shared walks', () => {
  it.each(WALKS.map((each, index) => [`${index} ${each.recurrence.rule}`, each] as const))('%s', (_, each) => {
    const value = normalizeRecurrence(each.recurrence)
    expect(value.rule).toBe(each.recurrence.rule)
    const after = new Date(each.after)
    expect(nextOccurrences(value, after, 8).map(iso)).toEqual(each.next)
    if (value.fromCompletion) expect(iso(nextAfterCompletion(value, after))).toBe(each.nextAfterDone)
  })
})

// Rule shapes without WKST, with the days each gave before WKST was
// supported, and the same rule's days with WKST=SU from python-dateutil
// (tests/fixtures/recurrence-shapes.json). The backend's suite checks the same.
type Shape = { rule: string; start: string; days: string[]; sundayDays: string[] }
const SHAPES = (
  JSON.parse(readFileSync(path.join(import.meta.dirname, 'fixtures/recurrence-shapes.json'), 'utf8')) as { shapes: Shape[] }
).shapes
const daysOf = (text: string, start: string) =>
  nextOccurrences(normalizeRecurrence({ rule: text, start, times: ['00:00'], timeZone: 'UTC', fromCompletion: false }), new Date(Date.parse(`${start}T00:00:00Z`) - 1000), 8).map(
    (moment) => moment.toISOString().slice(0, 10),
  )

describe('week start (WKST)', () => {
  it('from Wednesday 2026-11-04, every other week on sun and wed first falls on a Sunday on the 15th with weeks from Sunday, the 8th without', () => {
    expect(daysOf('FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,WE;WKST=SU', '2026-11-04').slice(0, 3)).toEqual(['2026-11-04', '2026-11-15', '2026-11-18'])
    expect(daysOf('FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,WE', '2026-11-04').slice(0, 3)).toEqual(['2026-11-04', '2026-11-08', '2026-11-18'])
  })

  it.each(SHAPES.map((each) => [`${each.rule} from ${each.start}`, each] as const))('%s: unchanged without WKST, and agrees with dateutil with it', (_, each) => {
    // Without WKST: the stored text and the days are as before.
    expect(formatRule(parseRule(each.rule))).toBe(each.rule)
    expect(parseRule(each.rule).weekStart).toBeNull()
    expect(daysOf(each.rule, each.start)).toEqual(each.days)
    // WKST=MO is the default: the same rule, stored without it.
    expect(formatRule(parseRule(`${each.rule};WKST=MO`))).toBe(each.rule)
    expect(daysOf(`${each.rule};WKST=MO`, each.start)).toEqual(each.days)
    // WKST=SU: stored last, the days dateutil gives, and a change only where it can matter.
    expect(formatRule(parseRule(`WKST=SU;${each.rule}`))).toBe(`${each.rule};WKST=SU`)
    expect(daysOf(`${each.rule};WKST=SU`, each.start)).toEqual(each.sundayDays)
    if (!weekStartMatters(parseRule(each.rule))) expect(each.sundayDays).toEqual(each.days)
  })

  it('the shapes include every-N-weeks rules that WKST=SU moves', () => {
    expect(SHAPES.filter((each) => each.sundayDays.join() !== each.days.join()).length).toBeGreaterThan(10)
  })

  it('reads every weekday as a week start, and refuses anything else', () => {
    expect(parseRule('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU;WKST=sa').weekStart).toBe(5)
    expect(parseRule('FREQ=WEEKLY;WKST=SU').weekStart).toBe(6)
    expect(() => parseRule('FREQ=WEEKLY;WKST=XX')).toThrow('WKST must be a weekday')
    expect(() => parseRule('FREQ=WEEKLY;WKST=1SU')).toThrow('WKST must be a weekday')
    expect(() => parseRule('FREQ=WEEKLY;WKST=SU;WKST=MO')).toThrow('WKST appears twice')
  })
})

describe('rules', () => {
  it('stores a rule in one order whatever it was written in', () => {
    expect(formatRule(parseRule('byday=fr,mo;freq=weekly;interval=1'))).toBe('FREQ=WEEKLY;BYDAY=MO,FR')
    expect(formatRule(parseRule('FREQ=MONTHLY;BYMONTHDAY=-1,15,1;INTERVAL=2'))).toBe('FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=1,15,-1')
    expect(parseRule('FREQ=MONTHLY;BYDAY=-1FR').byDay).toEqual([{ nth: -1, day: 4 }])
    expect(normalizeRecurrence(rule('FREQ=DAILY', { times: ['17:00', '09:00', '17:00'] })).times).toEqual(['09:00', '17:00'])
  })

  it.each([
    ['FREQ=HOURLY', 'FREQ must be one of'],
    ['FREQ=DAILY;INTERVAL=0', 'INTERVAL 0 is out of range'],
    ['FREQ=WEEKLY;BYDAY=2TU', 'needs FREQ=MONTHLY or YEARLY'],
    ['FREQ=MONTHLY;BYDAY=6TU', "isn't a weekday"],
    ['FREQ=MONTHLY;BYMONTHDAY=32', 'out of range'],
    ['FREQ=WEEKLY;BYMONTHDAY=3', "can't go with FREQ=WEEKLY"],
    ['FREQ=DAILY;UNTIL=20270230', 'UNTIL must be a date'],
    ['FREQ=DAILY;UNTIL=20270301;COUNT=3', 'UNTIL or COUNT, not both'],
    ['FREQ=DAILY;BYHOUR=9', "BYHOUR isn't supported"],
    ['FREQ=DAILY;FREQ=WEEKLY', 'FREQ appears twice'],
  ])('refuses %s, saying why', (text, message) => {
    expect(() => parseRule(text)).toThrow(message)
  })

  it.each([
    [{ times: [] }, 'at least one time'],
    [{ times: ['9am'] }, 'A time is HH:MM'],
    [{ timeZone: 'Mars/Olympus_Mons' }, 'Unknown time zone'],
    [{ rule: 'FREQ=DAILY;COUNT=3', fromCompletion: true }, "can't go with repeating from completion"],
    [{ rule: 'FREQ=DAILY;UNTIL=20261001' }, 'ends before it starts'],
    [{ rule: 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-30' }, 'never falls on a day'],
  ] as const)('refuses a recurrence that cannot be: %j', (change, message) => {
    expect(recurrenceProblem(rule('FREQ=DAILY', change as Partial<Recurrence>))).toContain(message)
  })
})

describe('times in a zone', () => {
  it('reads a skipped time an hour on and a repeated one as its first', () => {
    expect(iso(atLocal('2027-03-14', '02:30', 'America/Chicago'))).toBe('2027-03-14T08:30:00Z')
    expect(iso(atLocal('2026-11-01', '01:30', 'America/Chicago'))).toBe('2026-11-01T06:30:00Z')
    expect(iso(atLocal('2026-11-01', '09:00', 'America/Chicago'))).toBe('2026-11-01T15:00:00Z')
    expect(iso(atLocal('2026-10-04', '02:30', 'Australia/Sydney'))).toBe('2026-10-03T16:30:00Z')
    expect(iso(atLocal('2026-07-01', '00:00', 'UTC'))).toBe('2026-07-01T00:00:00Z')
  })

  it('is strictly after, and ends with COUNT and UNTIL', () => {
    const daily = normalizeRecurrence(rule('FREQ=DAILY', { timeZone: 'UTC' }))
    expect(iso(nextOccurrence(daily, new Date('2026-11-05T09:00:00Z')))).toBe('2026-11-06T09:00:00Z')
    expect(iso(nextOccurrence(daily, new Date('2020-01-01T00:00:00Z')))).toBe('2026-11-01T09:00:00Z')
    const three = rule('FREQ=DAILY;COUNT=3', { timeZone: 'UTC' })
    expect(nextOccurrences(three, new Date('2020-01-01T00:00:00Z'), 10)).toHaveLength(3)
    const until = rule('FREQ=WEEKLY;BYDAY=MO;UNTIL=20261207', { timeZone: 'UTC' })
    expect(nextOccurrence(until, new Date('2026-12-07T09:00:00Z'))).toBeNull()
  })

  it('finds a rule years after its start', () => {
    const leap = rule('FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29', { timeZone: 'UTC', start: '2026-01-01' })
    expect(nextOccurrences(leap, new Date('2041-01-01T00:00:00Z'), 4).map(iso)).toEqual([
      '2041-02-28T09:00:00Z',
      '2042-02-28T09:00:00Z',
      '2043-02-28T09:00:00Z',
      '2044-02-29T09:00:00Z',
    ])
  })

  it('puts a month day past a month\'s end on its last day, where RFC 5545 skips the month', () => {
    const fromJanuary = rule('FREQ=MONTHLY', { timeZone: 'UTC', start: '2027-01-31' })
    expect(nextOccurrences(fromJanuary, new Date('2027-01-31T12:00:00Z'), 3).map(iso)).toEqual([
      '2027-02-28T09:00:00Z',
      '2027-03-31T09:00:00Z',
      '2027-04-30T09:00:00Z',
    ])
    // A negative one past a month's start is still no day that month.
    const fromEnd = rule('FREQ=MONTHLY;BYMONTHDAY=-31', { timeZone: 'UTC', start: '2027-01-01' })
    expect(nextOccurrences(fromEnd, new Date('2027-01-02T00:00:00Z'), 1).map(iso)).toEqual(['2027-03-01T09:00:00Z'])
  })
})

describe('the walk', () => {
  const timed = <T,>(work: () => T) => {
    const began = performance.now()
    const result = work()
    return { result, ms: performance.now() - began }
  }

  it('stops at once on a rule that never falls, instead of walking to the year 9999', () => {
    // Every 7 days on a Monday, from a Sunday: every day it lands on is a Sunday.
    const never = rule('FREQ=DAILY;INTERVAL=7;BYDAY=MO', { timeZone: 'UTC' })
    const refused = timed(() => recurrenceProblem(never))
    expect(refused.result).toContain('never falls on a day')
    expect(refused.ms).toBeLessThan(150)
    const next = timed(() => nextOccurrence(never, new Date('2026-11-01T00:00:00Z')))
    expect(next.result).toBeNull()
    expect(next.ms).toBeLessThan(150)
    // Every 12 months in February, from a March: every month it lands on is a March.
    expect(recurrenceProblem(rule('FREQ=MONTHLY;INTERVAL=12;BYMONTH=2', { start: '2025-03-01' }))).toContain('never falls')
  })

  it('starts near `after`, not at a start long ago', () => {
    const daily = rule('FREQ=DAILY;INTERVAL=3', { timeZone: 'UTC', start: '1900-01-01' })
    const next = timed(() => nextOccurrences(daily, new Date('2026-11-12T12:00:00Z'), 3))
    // 1900-01-01 plus a multiple of 3 days: the interval still counts from the start
    // (the days python-dateutil gives, walking from 1900).
    expect(next.result.map(iso)).toEqual(['2026-11-14T09:00:00Z', '2026-11-17T09:00:00Z', '2026-11-20T09:00:00Z'])
    expect(next.ms).toBeLessThan(50)
    const fortnightly = rule('FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,WE;WKST=SU', { timeZone: 'UTC', start: '1990-01-03' })
    expect(nextOccurrences(fortnightly, new Date('2026-11-12T12:00:00Z'), 3).map(iso)).toEqual([
      '2026-11-15T09:00:00Z',
      '2026-11-18T09:00:00Z',
      '2026-11-29T09:00:00Z',
    ])
    const months = rule('FREQ=MONTHLY;INTERVAL=5;BYDAY=-1FR', { timeZone: 'UTC', start: '1950-03-01' })
    expect(nextOccurrences(months, new Date('2026-11-12T12:00:00Z'), 2).map(iso)).toEqual(['2026-11-27T09:00:00Z', '2027-04-30T09:00:00Z'])
  })

  it('counts COUNT from the start, however far back', () => {
    const ten = rule('FREQ=DAILY;COUNT=10', { timeZone: 'UTC', start: '2026-01-01' })
    expect(nextOccurrence(ten, new Date('2026-01-05T12:00:00Z'))).toEqual(new Date('2026-01-06T09:00:00Z'))
    expect(nextOccurrence(ten, new Date('2026-01-10T12:00:00Z'))).toBeNull()
  })

  // npm's rrule (RFC 5545's rules, as python-dateutil has them) as the
  // reference for the walk: random rules, from a random day on. rrule skips
  // a month without a rule's month day; the walk falls on its last day. So
  // the reference adds those days: the rule's own days with BYMONTHDAY=-1,
  // in the months shorter than its longest positive month day.
  const rrule = (Reflect.get(rruleModule, 'default') as typeof rruleModule | undefined) ?? rruleModule
  it('falls on the days rrule gives, for 300 random rules', () => {
    let seed = 7
    const random = (count: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed % count
    }
    const pick = <T,>(items: readonly T[]) => items[random(items.length)]
    const freqs = { DAILY: rrule.Frequency.DAILY, WEEKLY: rrule.Frequency.WEEKLY, MONTHLY: rrule.Frequency.MONTHLY, YEARLY: rrule.Frequency.YEARLY }
    let compared = 0
    while (compared < 300) {
      const freq = pick(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const)
      const bits = [`FREQ=${freq}`]
      if (random(2)) bits.push(`INTERVAL=${1 + random(5)}`)
      if (random(3) === 0) bits.push(`BYMONTH=${[...new Set([1 + random(12), 1 + random(12)])].join(',')}`)
      if (freq !== 'WEEKLY' && random(3) === 0) bits.push(`BYMONTHDAY=${[...new Set([pick([1, 15, 29, 30, 31, -1, -2]), pick([1, 10, -1, 31])])].join(',')}`)
      if (random(2)) {
        const nth = freq === 'MONTHLY' || freq === 'YEARLY'
        bits.push(`BYDAY=${[...new Set([0, 1].map(() => `${nth && random(2) ? pick([1, 2, 5, -1, -2]) : ''}${pick(WEEKDAY_CODES)}`))].join(',')}`)
      }
      if (random(4) === 0) bits.push(`WKST=${pick(WEEKDAY_CODES)}`)
      const start = `${2020 + random(8)}-${String(1 + random(12)).padStart(2, '0')}-${String(1 + random(28)).padStart(2, '0')}`
      const value = rule(bits.join(';'), { start, times: ['00:00'], timeZone: 'UTC' })
      if (recurrenceProblem(value)) continue
      const parts = parseRule(value.rule)
      const until = new Date(Date.parse(`${start}T00:00:00Z`) + 6 * 365 * 86_400_000)
      const options = {
        freq: freqs[parts.freq],
        interval: parts.interval,
        dtstart: new Date(`${start}T00:00:00Z`),
        byweekday: parts.byDay.length ? parts.byDay.map(({ nth, day }) => (nth === null ? rrule.Weekday.fromStr(WEEKDAY_CODES[day]) : rrule.Weekday.fromStr(WEEKDAY_CODES[day]).nth(nth))) : null,
        bymonthday: parts.byMonthDay.length ? parts.byMonthDay : null,
        bymonth: parts.byMonth.length ? parts.byMonth : null,
        wkst: parts.weekStart ?? 0,
        until,
      }
      const daysOf = (more: { bymonthday?: number[] } = {}) =>
        new rrule.RRule({ ...options, ...more }).all((_, count) => count < 30).map((moment) => moment.toISOString().slice(0, 10))
      let all = daysOf()
      const longest = Math.max(0, ...parts.byMonthDay)
      if (longest > 28) {
        const monthLength = (day: string) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 0)).getUTCDate()
        const lastDays = daysOf({ bymonthday: [-1] }).filter((day) => monthLength(day) < longest)
        all = [...new Set([...all, ...lastDays])].sort().slice(0, 30)
      }
      if (all.length < 2) continue
      const after = all[random(all.length - 1)]
      const want = all.filter((day) => day > after)
      const got = nextOccurrences(value, new Date(`${after}T12:00:00Z`), want.length).map((moment) => moment.toISOString().slice(0, 10))
      expect(got, `${value.rule} from ${start}, after ${after}`).toEqual(want)
      compared += 1
    }
  })
})

describe('a weekday set and one time', () => {
  it('converts with no loss', () => {
    expect(recurrenceFromWeekdays('mon,wed,fri', '07:30', 'America/Chicago', '2026-10-01')).toEqual({
      rule: 'FREQ=WEEKLY;BYDAY=MO,WE,FR',
      start: '2026-10-01',
      times: ['07:30'],
      timeZone: 'America/Chicago',
      fromCompletion: false,
    })
    expect(recurrenceFromWeekdays([6, 5, 4, 3, 2, 1, 0], '06:00', 'UTC', '2026-10-01').rule).toBe('FREQ=DAILY')
    expect(() => recurrenceFromWeekdays('funday', '06:00', 'UTC', '2026-10-01')).toThrow('The days must be')
  })
})
