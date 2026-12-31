import { toISODate } from './utils'

// The periods that accounts are closed for
export const ACCOUNTING_PERIODS = [
  'this_month',
  'last_month',
  'this_quarter',
  'last_quarter',
  'this_year',
] as const
export type AccountingPeriod = (typeof ACCOUNTING_PERIODS)[number]

// Its first and last day as 'YYYY-MM-DD'
export const accountingDays = (period: AccountingPeriod, now = new Date()) => {
  const year = now.getFullYear()
  const month = now.getMonth()
  const quarter = month - (month % 3)
  // A month below 0 is of the year before
  const [first, months] = {
    this_month: [month, 1],
    last_month: [month - 1, 1],
    this_quarter: [quarter, 3],
    last_quarter: [quarter - 3, 3],
    this_year: [0, 12],
  }[period]
  return {
    from: toISODate(new Date(year, first, 1)),
    // The day before the next period
    to: toISODate(new Date(year, first + months, 0)),
  }
}

// The one with exactly these days, if any
export const accountingPeriodOf = (
  from: string | undefined,
  to: string | undefined,
  now = new Date(),
) =>
  ACCOUNTING_PERIODS.find((period) => {
    const days = accountingDays(period, now)
    return days.from === from && days.to === to
  })
