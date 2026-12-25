import { parseISODate } from './utils'
import type { Language } from './i18n'

// Money is shown in euros: Bulgaria has used the euro since 1 January 2026
export const CURRENCY = 'EUR'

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
  const number = new Intl.NumberFormat(locale)
  const currency = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: CURRENCY,
  })

  // Show a value that is not a valid date as it is, so one bad record
  // does not break the whole table
  const safely = (format: Intl.DateTimeFormat, value: Date, raw: unknown) =>
    Number.isNaN(value.getTime()) ? String(raw) : format.format(value)

  return {
    // A moment in time, such as createdAt: an ISO 8601 string from the API.
    // It is shown in the browser's time zone.
    formatDateTime: (value: string | Date) =>
      safely(dateTime, new Date(value), value),
    // A day held as a Date at local midnight, such as a date picker value
    formatDate: (value: Date) => safely(date, value, value),
    // A day without a time, stored as 'YYYY-MM-DD', such as a birth date.
    // parseISODate reads it as a local day: new Date() would read it as
    // UTC midnight, which is the previous day west of Greenwich.
    formatISODate: (value: string) => safely(date, parseISODate(value), value),
    formatNumber: (value: number) => number.format(value),
    formatCurrency: (value: number) => currency.format(value),
  }
}
