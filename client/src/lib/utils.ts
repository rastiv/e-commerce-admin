import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { ClassValue } from 'clsx'

export function cn(...inputs: Array<ClassValue>) {
  return twMerge(clsx(inputs))
}

export function formatDatetime(date: Date, locale: string = 'en-UK') {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(date))
}

export function formatDate(date: Date, locale: string = 'en-UK') {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
  }).format(new Date(date))
}

export function formatTime(date: Date, locale: string = 'en-UK') {
  return new Intl.DateTimeFormat(locale, {
    timeStyle: 'short',
  }).format(new Date(date))
}

// Dates without a time (such as a birth date) travel as 'YYYY-MM-DD'.
// Use the local date parts: toISOString() converts to UTC first, which
// moves local midnight to the previous day east of Greenwich.
export function toISODate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// new Date('YYYY-MM-DD') means UTC midnight, which is the previous day
// west of Greenwich. Build local midnight instead.
export function parseISODate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function capitalize(s: string, everyWord: boolean = false) {
  if (everyWord) {
    return s
      .split(' ')
      .map((word) => String(word[0]).toUpperCase() + String(word).slice(1))
      .join(' ')
  }
  return s && String(s[0]).toUpperCase() + String(s).slice(1)
}

export function removeKeys<T extends object, TKey extends keyof T>(
  obj: T,
  keys: Array<TKey>,
): Omit<T, TKey> {
  const result = { ...obj }
  keys.forEach((key) => {
    delete result[key]
  })
  return result
}
