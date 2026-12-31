import { isISODate, parseISODate, toISODate } from './utils'

// The periods of the dashboard, in the browser's time zone. Each one ends with
// today.
export const SALES_PERIODS = ['7d', '30d', '90d', '12m'] as const
export type SalesPreset = (typeof SALES_PERIODS)[number]

// Two days as 'YYYY-MM-DD', both included
export type CustomPeriod = { from: string; to: string }
export type SalesPeriod = SalesPreset | CustomPeriod

export const DEFAULT_PERIOD: SalesPreset = '30d'

// The longest period, which keeps the columns below the API's limit
export const MAX_YEARS = 3

const daysFrom = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)

// The first day that can be chosen
export const firstDay = (now = new Date()) =>
  new Date(now.getFullYear() - MAX_YEARS, now.getMonth(), now.getDate())

// From the URL, which may hold anything
export const toSalesPeriod = (
  search: { period?: unknown; from?: unknown; to?: unknown },
  now = new Date(),
): SalesPeriod => {
  const { from, to } = search
  if (
    isISODate(from) &&
    isISODate(to) &&
    toISODate(firstDay(now)) <= from &&
    from <= to &&
    to <= toISODate(now)
  ) {
    return { from, to }
  }
  return SALES_PERIODS.find((id) => id === search.period) ?? DEFAULT_PERIOD
}

export type ColumnUnit = 'hour' | 'day' | 'week' | 'month'

export type PeriodRange = {
  unit: ColumnUnit
  // Where the parts of the chart start, and at the end, where the last one
  // ends
  bounds: Array<Date>
}

// The first day, and the one after the last
const endsOf = (period: SalesPeriod, now: Date): [Date, Date] => {
  if (typeof period === 'object') {
    return [parseISODate(period.from), daysFrom(parseISODate(period.to), 1)]
  }
  const end = daysFrom(now, 1)
  return period === '12m'
    ? [new Date(now.getFullYear(), now.getMonth() - 11, 1), end]
    : [daysFrom(end, -{ '7d': 7, '30d': 30, '90d': 90 }[period]), end]
}

const HOUR = 3_600_000

// Split into hours, days, weeks or months, by how long the period is
export const periodRange = (
  period: SalesPeriod,
  now = new Date(),
): PeriodRange => {
  const [from, end] = endsOf(period, now)
  // Rounded, as a day is not always 24 hours long
  const days = Math.round((end.getTime() - from.getTime()) / (24 * HOUR))
  const bounds: Array<Date> = []

  if (days === 1) {
    for (let time = from.getTime(); time < end.getTime(); time += HOUR) {
      bounds.push(new Date(time))
    }
    return { unit: 'hour', bounds: [...bounds, end] }
  }
  if (days <= 182) {
    const step = days <= 31 ? 1 : 7
    // Counted back from the end, so that the last week is whole and the first
    // one takes the days that are left
    for (let offset = 0; offset < days; offset += step) {
      bounds.unshift(daysFrom(end, -offset))
    }
    return { unit: step === 1 ? 'day' : 'week', bounds: [from, ...bounds] }
  }
  // The first and the last month may be only a part of one
  for (
    let month = from;
    month < end;
    month = new Date(month.getFullYear(), month.getMonth() + 1, 1)
  ) {
    bounds.push(month)
  }
  return { unit: 'month', bounds: [...bounds, end] }
}

// The last day before a bound
export const dayBefore = (date: Date) => daysFrom(date, -1)

export const isWholeMonth = (from: Date, end: Date) =>
  from.getDate() === 1 &&
  end.getTime() ===
    new Date(from.getFullYear(), from.getMonth() + 1, 1).getTime()
