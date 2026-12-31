import { describe, expect, it } from 'vitest'
import {
  SALES_PERIODS,
  dayBefore,
  isWholeMonth,
  periodRange,
  toSalesPeriod,
} from './sales-period'
import { toISODate } from './utils'

// The tests run in Europe/Sofia
const NOW = new Date(2026, 11, 31, 15, 30)
const days = (dates: Array<Date>) => dates.map(toISODate)

describe('periodRange', () => {
  it('has a column for each of the last days, with today', () => {
    const { bounds, unit } = periodRange('7d', NOW)
    expect(unit).toBe('day')
    expect(days(bounds)).toEqual([
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ])
    expect(periodRange('30d', NOW).bounds).toHaveLength(31)
  })

  it('splits 90 days into weeks that end with today', () => {
    const { bounds } = periodRange('90d', NOW)
    // 12 whole weeks, and the 6 days before them
    expect(bounds).toHaveLength(14)
    expect(days(bounds.slice(0, 3))).toEqual([
      '2026-10-03',
      '2026-10-09',
      '2026-10-16',
    ])
    expect(days(bounds.slice(-2))).toEqual(['2026-12-25', '2027-01-01'])
  })

  it('has whole months for a year', () => {
    const { bounds } = periodRange('12m', NOW)
    expect(bounds).toHaveLength(13)
    expect(toISODate(bounds[0])).toBe('2026-01-01')
    expect(toISODate(bounds[12])).toBe('2027-01-01')
  })

  it('splits a period of two days by how long it is', () => {
    const split = (from: string, to: string) => {
      const { unit, bounds } = periodRange({ from, to }, NOW)
      return [unit, bounds.length - 1]
    }
    expect(split('2026-12-05', '2026-12-05')).toEqual(['hour', 24])
    // The clocks go back
    expect(split('2026-10-25', '2026-10-25')).toEqual(['hour', 25])
    expect(split('2026-12-05', '2026-12-06')).toEqual(['day', 2])
    expect(split('2026-12-01', '2026-12-31')).toEqual(['day', 31])
    expect(split('2026-11-30', '2026-12-31')).toEqual(['week', 5])
    // The longest one is still below the 40 bounds of the API
    expect(split('2023-12-31', '2026-12-31')).toEqual(['month', 37])
  })

  it('has parts of months at both ends', () => {
    const { bounds } = periodRange({ from: '2026-01-15', to: '2026-08-10' })
    expect(days(bounds.slice(0, 2))).toEqual(['2026-01-15', '2026-02-01'])
    expect(days(bounds.slice(-2))).toEqual(['2026-08-01', '2026-08-11'])
    expect(isWholeMonth(bounds[0], bounds[1])).toBe(false)
    expect(isWholeMonth(bounds[1], bounds[2])).toBe(true)
  })

  it('starts each day at midnight, also when the clocks change', () => {
    // Back an hour on 25 October 2026
    const { bounds } = periodRange('7d', new Date(2026, 9, 28))
    expect(bounds.every((bound) => bound.getHours() === 0)).toBe(true)
    expect(bounds[3].toISOString()).toBe('2026-10-24T21:00:00.000Z')
    expect(bounds[4].toISOString()).toBe('2026-10-25T22:00:00.000Z')
  })
})

describe('toSalesPeriod', () => {
  it('takes only a known period from the URL', () => {
    for (const period of SALES_PERIODS) {
      expect(toSalesPeriod({ period }, NOW)).toBe(period)
    }
    expect(toSalesPeriod({ period: '5y' }, NOW)).toBe('30d')
    expect(toSalesPeriod({}, NOW)).toBe('30d')
  })

  it('takes two days that make a period', () => {
    const custom = { from: '2026-12-01', to: '2026-12-31' }
    expect(toSalesPeriod({ ...custom, period: '7d' }, NOW)).toEqual(custom)
  })

  it.each([
    ['only one day', { from: '2026-12-01' }],
    ['no day', { from: 'x', to: '2026-12-01' }],
    ['the wrong order', { from: '2026-12-02', to: '2026-12-01' }],
    ['a day to come', { from: '2026-12-01', to: '2027-01-01' }],
    ['too long ago', { from: '2023-12-30', to: '2026-12-01' }],
  ])('does not take %s', (_, search) => {
    expect(toSalesPeriod(search, NOW)).toBe('30d')
  })
})

it('finds the last day of a column', () => {
  expect(toISODate(dayBefore(new Date(2027, 0, 1)))).toBe('2026-12-31')
})
