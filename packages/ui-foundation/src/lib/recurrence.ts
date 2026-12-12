// Repeating schedules: one rule, stored RRULE-shaped (RFC 5545), and
// when it falls next. The backend's `foundation_backend.recurrence` is the
// same rules in Python; both suites read tests/fixtures/recurrence-*.json
// (hand-written cases, random walks, and what each accepts and refuses), so
// a screen and the server agree on every rule and every next occurrence.
//
// A `Recurrence` (the contract's schema) is a rule (`FREQ=MONTHLY;BYDAY=2TU`,
// no DTSTART), the first day it can fall on (`start`), its times of day,
// its IANA zone, and whether it repeats from completion (`every!`).
//
// The days come from the rule; the times are put on them in the zone. The
// days are walked as plain dates (`days` below), with no time and no zone,
// so the walk never meets a DST change; each day's times then become
// instants in the zone. A time a DST change skips (02:30 the night clocks spring
// forward) is read an hour on; one it repeats (01:30 the night they fall
// back) is the first of the two, as Python's zoneinfo reads them. A day a
// month doesn't have falls on that month's last day, where RFC 5545 would
// skip the month: the 31st falls on the 30th in a 30-day month and on
// February's last day, Feb 29 on Feb 28 in a common year. That holds for
// every positive month day, the start's (a MONTHLY or YEARLY rule without
// day parts) or BYMONTHDAY's; a negative one past the start of a month
// (-31 in February) still skips it, and -1 is every month's last day.
// COUNT counts occurrences, each time of each day.
//
// WKST says which day a week starts on, for the weeks an
// every-N-weeks rule counts: `FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,WE;WKST=SU`
// from Wednesday 2026-11-04 next falls on Sunday the 15th (with weeks from
// Monday, the default, on the 8th). It changes nothing else here; a rule
// without it counts weeks from Monday, as before.
import type { components } from '@/api/schema'

/** A repeating schedule, as the contract writes it. */
export type Recurrence = components['schemas']['Recurrence']

export const FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const
export type Frequency = (typeof FREQUENCIES)[number]
/** RFC 5545's weekday codes, Monday first (Monday is 0 everywhere here). */
export const WEEKDAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const
/** A weekday's code, `'MO'` to `'SU'`: a week start (WKST) as an app gives it. */
export type WeekdayCode = (typeof WEEKDAY_CODES)[number]

export type ByDay = { nth: number | null; day: number }

/** A rule's parts, read and checked. `until` is `'YYYY-MM-DD'`. */
export type RuleParts = {
  freq: Frequency
  interval: number
  byDay: ByDay[]
  byMonthDay: number[]
  byMonth: number[]
  until: string | null
  count: number | null
  /**
   * WKST: the day weeks start on (Monday 0 to Sunday 6), or null for
   * Monday, RFC 5545's default. `WKST=MO` reads as null, so it isn't stored.
   * Optional, so parts an app builds without it still are parts.
   */
  weekStart?: number | null
}

/** What's wrong with a rule or a recurrence, in words a person can act on. */
export class RecurrenceError extends Error {}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const BYDAY = /^([+-]?[1-5])?(MO|TU|WE|TH|FR|SA|SU)$/
const UNTIL = /^(\d{4})(\d{2})(\d{2})$/
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const PARTS = new Set(['FREQ', 'INTERVAL', 'BYDAY', 'BYMONTHDAY', 'BYMONTH', 'UNTIL', 'COUNT', 'WKST'])
// How far ahead a rule must fall at least once (a 31st of February never does).
const HORIZON_YEARS = 28
const DAY_MS = 86_400_000

// What a rule may hold, and what's trimmed from its ends: ASCII only, as
// the backend reads it, so both read a rule's digits and spaces alike.
const isAscii = (text: string) => [...text].every((char) => char.charCodeAt(0) <= 0x7f)
const EDGE_SPACE = /^[ \t\n\r\f\v]+|[ \t\n\r\f\v]+$/g

function integers(name: string, value: string, low: number, high: number): number[] {
  const found: number[] = []
  for (const part of value.split(',')) {
    if (!/^[+-]?[0-9]{1,4}$/.test(part)) throw new RecurrenceError(`${name} must be numbers; got ${value}.`)
    const number = Number(part)
    if (number < low || number > high || number === 0) throw new RecurrenceError(`${name} ${number} is out of range.`)
    if (!found.includes(number)) found.push(number)
  }
  return found
}

/** A part that holds one number (INTERVAL, COUNT): a list is refused. */
function integer(name: string, value: string, low: number, high: number): number {
  if (value.includes(',')) throw new RecurrenceError(`${name} is one number; got ${value}.`)
  return integers(name, value, low, high)[0]
}

/** `FREQ=…;…` → its parts; throws a RecurrenceError saying what's wrong. */
export function parseRule(text: string): RuleParts {
  if (!isAscii(text)) throw new RecurrenceError('A rule is letters, digits and ; = , + -.')
  const fields = new Map<string, string>()
  for (const part of text.replace(EDGE_SPACE, '').toUpperCase().split(';')) {
    if (!part) continue
    const at = part.indexOf('=')
    if (at <= 0 || at === part.length - 1) throw new RecurrenceError(`Rule part ${part} isn't NAME=value.`)
    const name = part.slice(0, at)
    if (fields.has(name)) throw new RecurrenceError(`${name} appears twice.`)
    fields.set(name, part.slice(at + 1))
  }
  const unknown = [...fields.keys()].filter((name) => !PARTS.has(name)).sort()
  if (unknown.length) throw new RecurrenceError(`Rule part ${unknown[0]} isn't supported.`)
  const freq = fields.get('FREQ') as Frequency | undefined
  if (!freq || !FREQUENCIES.includes(freq)) throw new RecurrenceError(`FREQ must be one of ${FREQUENCIES.join(', ')}.`)
  const interval = fields.has('INTERVAL') ? integer('INTERVAL', fields.get('INTERVAL')!, 1, 999) : 1
  const byDay: ByDay[] = []
  for (const part of fields.get('BYDAY')?.split(',') ?? []) {
    const match = BYDAY.exec(part)
    if (!match) throw new RecurrenceError(`BYDAY ${part} isn't a weekday (MO to SU, with an nth of 1 to 5 or -1 to -5).`)
    const nth = match[1] ? Number(match[1]) : null
    if (nth !== null && freq !== 'MONTHLY' && freq !== 'YEARLY') {
      throw new RecurrenceError('An nth weekday (2TU, -1FR) needs FREQ=MONTHLY or YEARLY.')
    }
    const day = WEEKDAY_CODES.indexOf(match[2] as (typeof WEEKDAY_CODES)[number])
    if (!byDay.some((each) => each.nth === nth && each.day === day)) byDay.push({ nth, day })
  }
  const byMonthDay = fields.has('BYMONTHDAY') ? integers('BYMONTHDAY', fields.get('BYMONTHDAY')!, -31, 31) : []
  if (byMonthDay.length && freq === 'WEEKLY') throw new RecurrenceError("BYMONTHDAY can't go with FREQ=WEEKLY.")
  const byMonth = fields.has('BYMONTH') ? integers('BYMONTH', fields.get('BYMONTH')!, 1, 12) : []
  let until: string | null = null
  if (fields.has('UNTIL')) {
    const match = UNTIL.exec(fields.get('UNTIL')!)
    if (!match || !isRealDay(`${match[1]}-${match[2]}-${match[3]}`)) throw new RecurrenceError('UNTIL must be a date, YYYYMMDD.')
    until = `${match[1]}-${match[2]}-${match[3]}`
  }
  const count = fields.has('COUNT') ? integer('COUNT', fields.get('COUNT')!, 1, 9999) : null
  if (until !== null && count !== null) throw new RecurrenceError('A rule has UNTIL or COUNT, not both.')
  let weekStart: number | null = null
  if (fields.has('WKST')) {
    const day = WEEKDAY_CODES.indexOf(fields.get('WKST') as (typeof WEEKDAY_CODES)[number])
    if (day < 0) throw new RecurrenceError('WKST must be a weekday, MO to SU.')
    weekStart = day === 0 ? null : day
  }
  return {
    freq,
    interval,
    byDay: byDay.sort((a, b) => a.day - b.day || (a.nth ?? 0) - (b.nth ?? 0)),
    byMonthDay: byMonthDay.sort((a, b) => Number(a < 0) - Number(b < 0) || a - b),
    byMonth: byMonth.sort((a, b) => a - b),
    until,
    count,
    weekStart,
  }
}

/**
 * The stored form, its parts always in one order (so two rules that mean
 * the same are the same text): FREQ, INTERVAL (left out at 1), BYMONTH,
 * BYMONTHDAY, BYDAY, UNTIL, COUNT, WKST (left out for Monday).
 */
export function formatRule(parts: RuleParts): string {
  const out = [`FREQ=${parts.freq}`]
  if (parts.interval !== 1) out.push(`INTERVAL=${parts.interval}`)
  if (parts.byMonth.length) out.push(`BYMONTH=${parts.byMonth.join(',')}`)
  if (parts.byMonthDay.length) out.push(`BYMONTHDAY=${parts.byMonthDay.join(',')}`)
  if (parts.byDay.length) out.push(`BYDAY=${parts.byDay.map(({ nth, day }) => `${nth ?? ''}${WEEKDAY_CODES[day]}`).join(',')}`)
  if (parts.until) out.push(`UNTIL=${parts.until.replaceAll('-', '')}`)
  if (parts.count !== null) out.push(`COUNT=${parts.count}`)
  if (parts.weekStart) out.push(`WKST=${WEEKDAY_CODES[parts.weekStart]}`)
  return out.join(';')
}

/**
 * Midnight UTC of a day, in ms; `month` counts from 0 and may run past the
 * year, as Date.UTC's does. Unlike Date.UTC, a year before 100 is that year.
 */
function utcDay(year: number, month: number, date: number): number {
  const moment = new Date(0)
  moment.setUTCFullYear(year, month, date)
  return moment.getTime()
}

/** A real day, `YYYY-MM-DD`, years 0001 to 9999 (Python's `date`). */
function isRealDay(value: string): boolean {
  const match = DATE.exec(value)
  if (!match || match[1] === '0000') return false
  const moment = new Date(utcDay(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return moment.toISOString().slice(0, 10) === value
}

/**
 * Whether `name` is an IANA zone this browser knows, spelled as the time
 * zone database spells it: `America/Chicago`, not `america/chicago` or an
 * offset (`+05:00`), which the browser takes and the backend refuses.
 */
export function isTimeZone(name: string): boolean {
  if (!/^[A-Za-z]/.test(name)) return false
  try {
    const known = new Intl.DateTimeFormat('en-US', { timeZone: name }).resolvedOptions().timeZone
    return known === name || known.toLowerCase() !== name.toLowerCase()
  } catch {
    return false
  }
}

/**
 * The recurrence in its stored form (the rule's parts in order, the times
 * sorted, each once), or a RecurrenceError saying what's wrong with it: the
 * same checks the backend's `Recurrence` makes.
 */
export function normalizeRecurrence(value: Recurrence): Recurrence {
  if (value.rule.length > 200) throw new RecurrenceError('A rule is at most 200 characters.')
  const parts = parseRule(value.rule)
  if (!isRealDay(value.start)) throw new RecurrenceError('The start must be a date, YYYY-MM-DD.')
  if (!value.times.length) throw new RecurrenceError('It needs at least one time of day.')
  if (value.times.length > 24) throw new RecurrenceError('It has at most 24 times of day.')
  for (const each of value.times) {
    if (!TIME.test(each)) throw new RecurrenceError(`A time is HH:MM, 00:00 to 23:59; got ${each}.`)
  }
  if (!value.timeZone || value.timeZone.length > 64 || !isTimeZone(value.timeZone)) {
    throw new RecurrenceError(`Unknown time zone ${value.timeZone}.`)
  }
  if (value.fromCompletion !== undefined && typeof value.fromCompletion !== 'boolean') {
    throw new RecurrenceError('fromCompletion is true or false.')
  }
  const fromCompletion = value.fromCompletion ?? false
  if (parts.count !== null && fromCompletion) {
    throw new RecurrenceError("“For N times” can't go with repeating from completion: each next one counts from when it's done.")
  }
  if (parts.until !== null && parts.until < value.start) throw new RecurrenceError('It ends before it starts.')
  if (days(parts, value.start).next().done) throw new RecurrenceError('The rule never falls on a day (no month has that day).')
  return { ...value, rule: formatRule(parts), times: [...new Set(value.times)].sort(), fromCompletion }
}

/** What's wrong with a recurrence, or null when nothing is. */
export function recurrenceProblem(value: Recurrence): string | null {
  try {
    normalizeRecurrence(value)
    return null
  } catch (error) {
    if (error instanceof RecurrenceError) return error.message
    throw error
  }
}

// ------------------------------------------------------------ the days

const MONTH_LENGTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/**
 * Whether no month the rule allows has any of its month days: such a rule
 * never falls. A positive day always falls (past a month's end, on its last
 * day), so only negative ones can: the 30th to last day of February.
 */
export function monthDaysNeverFall(parts: RuleParts): boolean {
  if (!parts.byMonthDay.length) return false
  const months = parts.byMonth.length ? parts.byMonth : MONTH_LENGTHS.map((_, at) => at + 1)
  return !months.some((month) => parts.byMonthDay.some((day) => day > 0 || -day <= MONTH_LENGTHS[month - 1]))
}

/**
 * Whether month day `day` (1 to 31, or -1 to -31 from the end) is `date` in
 * a month of `length` days. A positive day past the month's end is its last
 * day; a negative one past its start is no day.
 */
function fallsOnMonthDay(day: number, date: number, length: number): boolean {
  return day > 0 ? Math.min(day, length) === date : length + day + 1 === date
}

// Days as whole numbers, 1970-01-01 is 0: the walk's arithmetic.
const dayNumber = (value: string) => Date.parse(`${value}T00:00:00Z`) / DAY_MS
const dayText = (number: number) => new Date(number * DAY_MS).toISOString().slice(0, 10)
// Monday 0 to Sunday 6 (1970-01-01 was a Thursday).
const weekdayOfNumber = (number: number) => (((number + 3) % 7) + 7) % 7
const LAST_DAY = dayNumber('9999-12-31')
// A walk that has found nothing for this long (in days, and in steps of
// the rule's frequency and interval) stops: the rule is taken as ended.
const QUIET_DAYS = Math.round(HORIZON_YEARS * 365.25)
const QUIET_STEPS = HORIZON_YEARS

type Calendar = { year: number; month: number; date: number; length: number }
const calendarOf = (number: number): Calendar => {
  const moment = new Date(number * DAY_MS)
  const year = moment.getUTCFullYear()
  const month = moment.getUTCMonth() + 1
  return { year, month, date: moment.getUTCDate(), length: new Date(utcDay(year, month, 0)).getUTCDate() }
}
const firstOfMonth = (year: number, month: number) => utcDay(year, month - 1, 1) / DAY_MS

/**
 * The days a rule falls on from `start`, through UNTIL, as `'YYYY-MM-DD'`,
 * as RFC 5545 (and python-dateutil, which the backend's copy of this walk
 * is checked against) expands them, but for a month day past a month's
 * end, which falls on its last day (`fallsOnMonthDay`). The rule steps
 * from the start's day, week (from WKST), month or year by its interval;
 * each step's days are those its BY parts give (or the start's weekday,
 * day of the month, month, as the RFC takes them when the rule leaves
 * them out).
 *
 * `from` starts the walk at the step holding that day instead of at the
 * start: the days before it aren't looked at. The walk stops on its own
 * once it has found nothing for 28 years (and 28 steps), so a rule that
 * never falls (every 7 days on a Monday, from a Tuesday) ends at once.
 */
function* days(parts: RuleParts, start: string, from?: string): Generator<string> {
  if (monthDaysNeverFall(parts)) return
  const first = dayNumber(start)
  const until = parts.until ? dayNumber(parts.until) : LAST_DAY
  const begin = Math.max(first, from ? dayNumber(from) : first)
  const startDay = calendarOf(first)
  const weekStart = parts.weekStart ?? 0
  const plainDays = parts.byDay.filter((each) => each.nth === null).map((each) => each.day)
  const nthDays = parts.byDay.filter((each) => each.nth !== null)
  const hasDayParts = parts.byDay.length > 0 || parts.byMonthDay.length > 0
  // The RFC's defaults, taken from the start when the rule leaves them out.
  const weekdays = parts.freq === 'WEEKLY' && !parts.byDay.length ? [weekdayOfNumber(first)] : null
  const monthDays =
    !hasDayParts && (parts.freq === 'MONTHLY' || parts.freq === 'YEARLY') ? [startDay.date] : parts.byMonthDay
  const months = parts.freq === 'YEARLY' && !hasDayParts && !parts.byMonth.length ? [startDay.month] : parts.byMonth

  // Whether a day of a step is one of the rule's; `lo` and `hi` are the
  // span an nth weekday counts in (its month, or a YEARLY rule's year).
  const falls = (number: number, lo: number, hi: number): boolean => {
    const { month, date, length } = calendarOf(number)
    if (months.length && !months.includes(month)) return false
    if (monthDays.length && !monthDays.some((day) => fallsOnMonthDay(day, date, length))) return false
    const weekday = weekdayOfNumber(number)
    if (weekdays) return weekdays.includes(weekday)
    // A plain weekday and an nth one both narrow the days, as in both libraries.
    if (plainDays.length && !plainDays.includes(weekday)) return false
    return (
      !nthDays.length ||
      nthDays.some(
        ({ nth, day }) =>
          day === weekday && (nth! > 0 ? Math.floor((number - lo) / 7) + 1 === nth : -(Math.floor((hi - number) / 7) + 1) === nth),
      )
    )
  }

  // A step's first and last day, and the span its nth weekdays count in.
  type Step = { lo: number; hi: number; spanLo: number; spanHi: number }
  let stepAt: (index: number) => Step
  let indexOf: (number: number) => number
  if (parts.freq === 'DAILY') {
    stepAt = (index) => ({ lo: index, hi: index, spanLo: index, spanHi: index })
    indexOf = (number) => number
  } else if (parts.freq === 'WEEKLY') {
    // Weeks counted from a day number that falls on the week's first day.
    const shift = (((weekStart - 3) % 7) + 7) % 7
    stepAt = (index) => {
      const lo = index * 7 + shift
      return { lo, hi: lo + 6, spanLo: lo, spanHi: lo + 6 }
    }
    indexOf = (number) => Math.floor((number - shift) / 7)
  } else if (parts.freq === 'MONTHLY') {
    stepAt = (index) => {
      const lo = firstOfMonth(Math.floor(index / 12), (index % 12) + 1)
      const hi = firstOfMonth(Math.floor((index + 1) / 12), ((index + 1) % 12) + 1) - 1
      return { lo, hi, spanLo: lo, spanHi: hi }
    }
    indexOf = (number) => {
      const { year, month } = calendarOf(number)
      return year * 12 + month - 1
    }
  } else {
    stepAt = (index) => {
      const lo = firstOfMonth(index, 1)
      const hi = firstOfMonth(index + 1, 1) - 1
      return { lo, hi, spanLo: lo, spanHi: hi }
    }
    indexOf = (number) => calendarOf(number).year
  }
  // A YEARLY rule with BYMONTH counts its nth weekdays in each month.
  const monthSpans = parts.freq === 'MONTHLY' || (parts.freq === 'YEARLY' && parts.byMonth.length > 0)

  const firstIndex = indexOf(first)
  let index = firstIndex + Math.max(0, Math.floor((indexOf(begin) - firstIndex) / parts.interval)) * parts.interval
  let quietFrom = begin
  let quietSteps = 0
  for (;;) {
    const step = stepAt(index)
    if (step.lo > until || step.lo > LAST_DAY) return
    let found = false
    for (let number = Math.max(step.lo, begin); number <= Math.min(step.hi, until); number++) {
      let lo = step.spanLo
      let hi = step.spanHi
      if (monthSpans) {
        const { year, month, length } = calendarOf(number)
        lo = firstOfMonth(year, month)
        hi = lo + length - 1
      }
      if (falls(number, lo, hi)) {
        found = true
        yield dayText(number)
      }
    }
    if (found) {
      quietFrom = step.hi + 1
      quietSteps = 0
    } else if (++quietSteps >= QUIET_STEPS && step.hi - quietFrom >= QUIET_DAYS) {
      return
    }
    index += parts.interval
  }
}

// ------------------------------------------------------ times in a zone

const zoneFormats = new Map<string, Intl.DateTimeFormat>()

function zoneFormat(timeZone: string): Intl.DateTimeFormat {
  let format = zoneFormats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    zoneFormats.set(timeZone, format)
  }
  return format
}

/** The wall clock in `timeZone` at an instant: `'YYYY-MM-DD'` and minutes past midnight. */
export function wallClock(moment: Date | number, timeZone: string): { day: string; minutes: number; ms: number } {
  const ms = typeof moment === 'number' ? moment : moment.getTime()
  const parts: Record<string, string> = {}
  for (const part of zoneFormat(timeZone).formatToParts(ms)) parts[part.type] = part.value
  // Intl writes year 49 as 49: padded, it's a day Date.parse reads.
  const day = `${parts.year.padStart(4, '0')}-${parts.month}-${parts.day}`
  const [hour, minute, second] = [Number(parts.hour), Number(parts.minute), Number(parts.second)]
  return { day, minutes: hour * 60 + minute, ms: Date.parse(`${day}T00:00:00Z`) + ((hour * 60 + minute) * 60 + second) * 1000 }
}

/** The zone's offset from UTC at an instant, in milliseconds. */
function offsetAt(ms: number, timeZone: string): number {
  const whole = Math.floor(ms / 1000) * 1000
  return wallClock(whole, timeZone).ms - whole
}

/**
 * `day` at `time` (`'HH:MM'`) in `timeZone`, as an instant. A time a DST
 * change skips is read an hour on (the offset before the change); one it
 * repeats is the first of the two, as Python's zoneinfo reads them.
 */
export function atLocal(day: string, time: string, timeZone: string): Date {
  const wall = Date.parse(`${day}T${time}:00Z`)
  const before = offsetAt(wall - DAY_MS, timeZone)
  const after = offsetAt(wall + DAY_MS, timeZone)
  const fits = (offset: number) => offsetAt(wall - offset, timeZone) === offset
  if (fits(before)) return new Date(wall - before)
  if (fits(after)) return new Date(wall - after)
  return new Date(wall - before)
}

/**
 * Every occurrence from `start` on, in order, COUNT applied; with `from`,
 * the walk starts at that day (a rule with COUNT always walks from its
 * start, to count).
 */
function* instants(value: Recurrence, start: string, from?: string): Generator<Date> {
  const parts = parseRule(value.rule)
  const times = [...new Set(value.times)].sort()
  let left = parts.count
  for (const day of days(parts, start, left === null ? from : undefined)) {
    // Sorted per day: across a DST change a later time can be the earlier instant.
    const moments = [...new Set(times.map((time) => atLocal(day, time, value.timeZone).getTime()))].sort((a, b) => a - b)
    for (const ms of moments) {
      if (left !== null) {
        if (left === 0) return
        left -= 1
      }
      yield new Date(ms)
    }
    if (left === 0) return
  }
}

/** The next `count` occurrences strictly after `after`. */
export function nextOccurrences(value: Recurrence, after: Date, count: number): Date[] {
  const found: Date[] = []
  if (count <= 0) return found
  // From the day before `after`'s day in the zone: no occurrence after it is earlier.
  const from = dayText(dayNumber(wallClock(after, value.timeZone).day) - 1)
  for (const moment of instants(value, value.start, from)) {
    if (moment.getTime() > after.getTime()) {
      found.push(moment)
      if (found.length === count) break
    }
  }
  return found
}

/** The first occurrence strictly after `after`, or null once the rule has ended. */
export function nextOccurrence(value: Recurrence, after: Date): Date | null {
  return nextOccurrences(value, after, 1)[0] ?? null
}

/**
 * For a `fromCompletion` rule, the next occurrence once it's done at
 * `doneAt`: the rule's days counted from the local day it was done, the
 * first one after that day. A schedule rule's is just its next.
 */
export function nextAfterCompletion(value: Recurrence, doneAt: Date): Date | null {
  if (!value.fromCompletion) return nextOccurrence(value, doneAt)
  const doneDay = wallClock(doneAt, value.timeZone).day
  for (const moment of instants(value, doneDay)) {
    if (wallClock(moment, value.timeZone).day > doneDay) return moment
  }
  return null
}

// ------------------------------------------ a weekday set and one time

/**
 * Whether the rule's WKST can change the days it falls on: only an
 * every-N-weeks rule (`FREQ=WEEKLY`, INTERVAL over 1) with BYDAY counts
 * its weeks from a week's first day. (BYWEEKNO, the other part it moves,
 * isn't supported.)
 */
export function weekStartMatters(parts: Pick<RuleParts, 'freq' | 'interval' | 'byDay'>): boolean {
  return parts.freq === 'WEEKLY' && parts.interval > 1 && parts.byDay.length > 0
}

const DAY_NAMES = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const

/**
 * The rule for a weekday set and one time (Monday 0, or `'mon,wed,fri'`
 * as the reminders table stores it), exactly: due on the same days at the
 * same time, from `start` on. Every day of the week is FREQ=DAILY.
 */
export function recurrenceFromWeekdays(
  weekdays: readonly number[] | string,
  time: string,
  timeZone: string,
  start: string,
): Recurrence {
  const chosen =
    typeof weekdays === 'string'
      ? weekdays
          .split(',')
          .map((part) => part.trim().toLowerCase())
          .filter(Boolean)
          .map((name) => DAY_NAMES.indexOf(name as (typeof DAY_NAMES)[number]))
      : [...weekdays]
  if (!chosen.length || chosen.some((day) => day < 0 || day > 6)) {
    throw new RecurrenceError('The days must be some of mon, tue, wed, thu, fri, sat, sun.')
  }
  const unique = [...new Set(chosen)].sort()
  const rule = unique.length === 7 ? 'FREQ=DAILY' : `FREQ=WEEKLY;BYDAY=${unique.map((day) => WEEKDAY_CODES[day]).join(',')}`
  return normalizeRecurrence({ rule, start, times: [time], timeZone, fromCompletion: false })
}
