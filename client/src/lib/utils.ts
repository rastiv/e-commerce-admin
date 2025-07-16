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
