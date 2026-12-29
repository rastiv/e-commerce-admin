import { describe, expect, it } from 'vitest'
import { parsePrice } from './price'

describe('parsePrice', () => {
  it('reads an amount in whole cents, with a point or a comma', () => {
    expect(parsePrice('19.99')).toBe(1999)
    expect(parsePrice('49,9')).toBe(4990)
    expect(parsePrice(' 8 ')).toBe(800)
    expect(parsePrice('100000')).toBe(10_000_000)
  })

  it('refuses what is not a price', () => {
    for (const text of ['', '-1', '1.999', '1 000', 'abc', '100000.01']) {
      expect(parsePrice(text)).toBeNull()
    }
  })
})
