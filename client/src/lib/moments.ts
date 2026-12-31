import { isISODate, parseISODate, toISODate } from './utils'

// Periods are chosen in the browser's time zone, as whole days or to the
// minute, with the last day or minute included. The API keeps them as moments,
// where the end itself is left out.

const MINUTE = 60_000

// The moment a day starts, or the day so many days later. Nothing for a text
// that is no day, as the URL may hold anything.
export const dayStart = (day: string | undefined, daysLater = 0) => {
  if (!isISODate(day)) return undefined
  const date = parseISODate(day)
  date.setDate(date.getDate() + daysLater)
  return date.toISOString()
}

// A minute as 'YYYY-MM-DDTHH:mm'. The day alone, with no time after the T, is
// not one.
export const isLocalMinute = (value: string) => {
  const [day, time] = value.split('T')
  return isISODate(day) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
}

// A time as people type it, such as 9:30, 9.30, 930 or 9, as 'HH:mm'. A text
// that is no time stays as it is.
export const toTime = (text: string) => {
  const match = /^(\d{1,2})(?:[:.]?(\d{2}))?$/.exec(text.trim())
  if (!match) return text
  const [, hours, minutes = '00'] = match as Array<string | undefined>
  return `${hours?.padStart(2, '0')}:${minutes}`
}

const toLocalMinute = (date: Date) => {
  const twoDigits = (number: number) => String(number).padStart(2, '0')
  return `${toISODate(date)}T${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`
}

// Without a Z at its end, the text is read in the browser's time zone
const toDate = (minute: string) => new Date(minute)

export const minuteStart = (minute: string) => toDate(minute).toISOString()

export const minuteEnd = (minute: string) =>
  new Date(toDate(minute).getTime() + MINUTE).toISOString()

export const firstMinuteOf = (startsAt: string) =>
  toLocalMinute(new Date(startsAt))

// An end at midnight belongs to 23:59 of the day before it
export const lastMinuteOf = (endsAt: string) =>
  toLocalMinute(new Date(new Date(endsAt).getTime() - 1))
