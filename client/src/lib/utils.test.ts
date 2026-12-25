import { describe, expect, it } from 'vitest'
import { parseISODate, toISODate } from './utils'

// vite.config.ts runs the tests in Europe/Sofia, east of Greenwich, where
// converting local midnight through UTC gives the previous day.
describe('date-only helpers', () => {
  it('run in a time zone east of Greenwich', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(
      'Europe/Sofia',
    )
  })

  it('toISODate keeps the local day', () => {
    expect(toISODate(new Date(2000, 9, 20))).toBe('2000-10-20')
  })

  it('toISODate pads the month and the day', () => {
    expect(toISODate(new Date(2024, 0, 5))).toBe('2024-01-05')
  })

  it('parseISODate returns local midnight of that day', () => {
    const date = parseISODate('2000-10-20')
    expect([
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      date.getHours(),
    ]).toEqual([2000, 9, 20, 0])
  })

  it.each([
    '2000-10-20',
    '2024-02-29', // leap day
    '2026-03-29', // daylight saving time starts in the EU
    '2026-10-25', // daylight saving time ends in the EU
    '2026-12-31',
  ])('round-trips %s', (value) => {
    expect(toISODate(parseISODate(value))).toBe(value)
  })
})
