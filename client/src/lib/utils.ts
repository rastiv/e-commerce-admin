import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { ClassValue } from 'clsx'

export function cn(...inputs: Array<ClassValue>) {
  return twMerge(clsx(inputs))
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

// For a value that may be anything, such as one from the URL
export const isISODate = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  toISODate(parseISODate(value)) === value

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
