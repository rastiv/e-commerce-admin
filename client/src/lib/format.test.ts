import { describe, expect, it } from 'vitest'
import {
  createFormatters,
  createMoneyFormat,
  createShortMoneyFormat,
} from './format'

const en = createFormatters('en')
const bg = createFormatters('bg')

// Intl separates some parts with no-break spaces. Compare them as spaces.
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')

// The tests run in Europe/Sofia (vite.config.ts), two hours ahead of UTC
// in winter
describe('createFormatters', () => {
  it('formats a timestamp in the local time zone', () => {
    const value = '2026-12-25T21:14:43.000Z'
    expect(plain(en.formatDateTime(value))).toBe('25 Dec 2026, 23:14')
    expect(plain(bg.formatDateTime(value))).toBe('25.12.2026 г., 23:14')
  })

  it('keeps the day of a date without a time', () => {
    // Read as UTC midnight, this would be the previous day west of
    // Greenwich. The day must not move.
    expect(plain(en.formatISODate('2000-10-20'))).toBe('20 Oct 2000')
    expect(plain(bg.formatISODate('2000-10-20'))).toBe('20.10.2000 г.')
  })

  it('formats a date picker value', () => {
    expect(plain(en.formatDate(new Date(2026, 0, 5)))).toBe('5 Jan 2026')
    expect(plain(bg.formatDate(new Date(2026, 0, 5)))).toBe('5.01.2026 г.')
  })

  it('shows a value that is not a date as it is', () => {
    expect(en.formatDateTime('not a date')).toBe('not a date')
    expect(bg.formatISODate('2000-13-45x')).toBe('2000-13-45x')
  })

  it('formats numbers', () => {
    expect(plain(en.formatNumber(1234567.891))).toBe('1,234,567.891')
    expect(plain(bg.formatNumber(1234567.891))).toBe('1 234 567,891')
  })
})

describe('createMoneyFormat', () => {
  it("formats cents in the shop's currency", () => {
    expect(plain(createMoneyFormat('en', 'EUR')(123450))).toBe('€1,234.50')
    expect(plain(createMoneyFormat('en', 'USD')(4990))).toBe('$49.90')
    expect(plain(createMoneyFormat('bg', 'USD')(4990))).toBe('49,90 $')
    // Bulgarian groups digits only from five digits on
    expect(plain(createMoneyFormat('bg', 'EUR')(123450))).toBe('1234,50 €')
    expect(plain(createMoneyFormat('bg', 'EUR')(1234550))).toBe('12 345,50 €')
  })

  it('shows a plain amount while the currency is not known', () => {
    expect(createMoneyFormat('en')(4990)).toBe('49.90')
  })
})

describe('the numbers of the dashboard', () => {
  it('shortens the money on an axis', () => {
    const short = createShortMoneyFormat('en', 'EUR')
    expect(short(25000)).toBe('€250')
    expect(short(1000000)).toBe('€10k')
    expect(short(1250000)).toBe('€12.5k')
    expect(plain(createShortMoneyFormat('bg', 'EUR')(1000000))).toBe(
      '10 хил. €',
    )
  })

  it('shows only the time', () => {
    const evening = new Date(2026, 8, 1, 21, 5)
    expect(en.formatTime(evening)).toBe('21:05')
    expect(bg.formatTime(evening)).toBe('21:05')
  })

  it('names a month in three letters', () => {
    const september = new Date(2026, 8, 1)
    expect(en.formatMonth(september)).toBe('Sep')
    expect(bg.formatMonth(september)).toBe('сеп')
  })

  it('tells how long ago a moment was, in whole units', () => {
    const { formatAgo } = createFormatters('en')
    const now = new Date('2026-12-31T12:00:00.000Z')
    expect(formatAgo('2026-12-31T11:58:30.000Z', now)).toBe('1 minute ago')
    expect(formatAgo('2026-12-31T06:30:00.000Z', now)).toBe('5 hours ago')
    expect(formatAgo('2026-12-27T11:48:00.000Z', now)).toBe('4 days ago')
    expect(formatAgo('2026-09-30T12:00:00.000Z', now)).toBe('3 months ago')
    expect(
      createFormatters('bg').formatAgo('2026-12-27T11:48:00.000Z', now),
    ).toBe('преди 4 дни')
  })
})
