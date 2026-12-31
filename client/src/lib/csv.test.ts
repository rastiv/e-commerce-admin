import { describe, expect, it } from 'vitest'
import { toCsv, toCsvTime } from './csv'

describe('toCsv', () => {
  it('follows the decimals of the language', () => {
    const rows = [
      ['Order', 'Amount'],
      [7, -33.8],
    ]
    expect(toCsv(rows, 'en')).toBe('Order,Amount\r\n7,-33.8')
    expect(toCsv(rows, 'bg')).toBe('Order;Amount\r\n7;-33,8')
  })

  it('quotes what would break a row', () => {
    expect(toCsv([['Ilieva, "Mira"', 'a;b', 'c\nd']], 'en')).toBe(
      '"Ilieva, ""Mira""","a;b","c\nd"',
    )
  })

  it('stops a name from running as a formula', () => {
    expect(toCsv([['=HYPERLINK("x")', '+1', '-1', '@a', 'a=b']], 'bg')).toBe(
      `"'=HYPERLINK(""x"")";'+1;'-1;'@a;a=b`,
    )
  })
})

it('writes a moment in the time zone of the browser', () => {
  expect(toCsvTime('2026-12-31T22:05:00.000Z')).toBe('2027-01-01 00:05')
})
