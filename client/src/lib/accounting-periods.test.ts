import { describe, expect, it } from 'vitest'
import { accountingDays, accountingPeriodOf } from './accounting-periods'

describe('accountingDays', () => {
  const december = new Date(2026, 11, 31, 23, 30)
  const january = new Date(2027, 0, 1)

  it.each([
    ['this_month', december, '2026-12-01', '2026-12-31'],
    ['last_month', december, '2026-11-01', '2026-11-30'],
    ['this_quarter', december, '2026-10-01', '2026-12-31'],
    ['last_quarter', december, '2026-07-01', '2026-09-30'],
    ['this_year', december, '2026-01-01', '2026-12-31'],
    ['last_month', january, '2026-12-01', '2026-12-31'],
    ['last_quarter', january, '2026-10-01', '2026-12-31'],
  ] as const)('has the days of %s', (period, now, from, to) => {
    expect(accountingDays(period, now)).toEqual({ from, to })
  })
})

describe('accountingPeriodOf', () => {
  const now = new Date(2026, 10, 15)

  it('finds the period with these days', () => {
    expect(accountingPeriodOf('2026-10-01', '2026-10-31', now)).toBe(
      'last_month',
    )
  })

  it('finds none for other days, or for an open end', () => {
    expect(accountingPeriodOf('2026-10-02', '2026-10-31', now)).toBeUndefined()
    expect(accountingPeriodOf('2026-10-01', undefined, now)).toBeUndefined()
  })
})
