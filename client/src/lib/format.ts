import { parseISODate } from './utils'
import type { Currency } from 'shopdesk-shared/currencies'
import type { Language } from './i18n'

// The Intl locale behind each app language. English follows British
// conventions: the day before the month, 24-hour time, and weeks that
// start on Monday, as in Bulgarian.
export const intlLocales: Record<Language, string> = {
  en: 'en-GB',
  bg: 'bg',
}

// Formatters for one language. Get them with useFormat(), which follows
// the active language. The Intl objects are built once per language,
// because building them is far slower than formatting.
export function createFormatters(language: Language) {
  const locale = intlLocales[language]
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })
  // Not timeStyle, which adds "ч." in Bulgarian
  const time = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
  })
  const dayMonth = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
  })
  const month = new Intl.DateTimeFormat(locale, { month: 'long' })
  const monthYear = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
  })
  const number = new Intl.NumberFormat(locale)
  const relative = new Intl.RelativeTimeFormat(locale)

  // Show a value that is not a valid date as it is, so one bad record
  // does not break the whole table
  const safely = (format: Intl.DateTimeFormat, value: Date, raw: unknown) =>
    Number.isNaN(value.getTime()) ? String(raw) : format.format(value)

  return {
    // A moment in time, such as createdAt: an ISO 8601 string from the API.
    // It is shown in the browser's time zone.
    formatDateTime: (value: string | Date) =>
      safely(dateTime, new Date(value), value),
    // Only the day of such a moment
    formatMomentDay: (value: string) => safely(date, new Date(value), value),
    // A day held as a Date at local midnight, such as a date picker value
    formatDate: (value: Date) => safely(date, value, value),
    // A day without a time, stored as 'YYYY-MM-DD', such as a birth date.
    // parseISODate reads it as a local day: new Date() would read it as
    // UTC midnight, which is the previous day west of Greenwich.
    formatISODate: (value: string) => safely(date, parseISODate(value), value),
    // The short names on the axis of a chart
    formatTime: (value: Date) => time.format(value).replace(/ ч\.$/, ''),
    formatDayMonth: (value: Date) => dayMonth.format(value),
    // Its first three letters, as Bulgarian has only a number for a short month
    formatMonth: (value: Date) => month.format(value).slice(0, 3),
    formatMonthYear: (value: Date) => monthYear.format(value),
    formatNumber: (value: number) => number.format(value),
    // How long ago a moment was, such as "4 days ago", in whole units
    formatAgo: (value: string, now = new Date()) => {
      const minutes = Math.max(
        Math.floor((now.getTime() - new Date(value).getTime()) / 60_000),
        0,
      )
      const days = Math.floor(minutes / 1440)
      if (days >= 60) return relative.format(-Math.floor(days / 30), 'month')
      if (days > 0) return relative.format(-days, 'day')
      if (minutes >= 60) {
        return relative.format(-Math.floor(minutes / 60), 'hour')
      }
      return relative.format(-minutes, 'minute')
    },
  }
}

// Money in one language and the shop's currency, from the whole cents that
// prices are stored in. Get it with useMoney(). With no currency, it is a
// plain amount.
export function createMoneyFormat(language: Language, currency?: Currency) {
  const format = new Intl.NumberFormat(intlLocales[language], {
    // $ and not US$ or щ.д.: the shop has one currency, so it is clear which
    ...(currency && {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    }),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return (cents: number) => format.format(cents / 100)
}

// The same money for the axis of a chart: whole, and 20k in place of 20,000
export function createShortMoneyFormat(
  language: Language,
  currency?: Currency,
) {
  const options: Intl.NumberFormatOptions = currency
    ? { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }
    : {}
  const locale = intlLocales[language]
  const whole = new Intl.NumberFormat(locale, {
    ...options,
    maximumFractionDigits: 0,
  })
  const compact = new Intl.NumberFormat(locale, {
    ...options,
    notation: 'compact',
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  })
  return (cents: number) =>
    (cents < 1_000_000 ? whole : compact).format(cents / 100)
}
