import { describe, expect, it } from 'vitest'
import {
  arrangeRows,
  completeRows,
  followSku,
  makeSku,
  sortSizes,
  splitSizes,
} from './variant-rows'
import type { VariantRow } from './variant-rows'

const row = (
  color: VariantRow['color'],
  size: string | null,
  extra: Partial<VariantRow> = {},
): VariantRow => ({
  color,
  size,
  sku: makeSku('T', color, size),
  stock: '0',
  ...extra,
})

const names = (rows: Array<VariantRow>) => rows.map(({ sku }) => sku)

describe('makeSku', () => {
  it('joins the base, the color and the size', () => {
    expect(makeSku('hop-1', 'red', '42.5')).toBe('HOP-1-RED-42.5')
    expect(makeSku('HOP-1', null, 'S/M')).toBe('HOP-1-S-M')
    expect(makeSku('HOP-1', null, null)).toBe('HOP-1')
    expect(makeSku(' ', 'red', 'S')).toBe('')
  })
})

describe('followSku', () => {
  it('follows a new base, but keeps a SKU typed by hand', () => {
    expect(followSku(row('red', 'S'), 'T', { base: 'TS' })).toBe('TS-RED-S')
    expect(
      followSku(row('red', 'S', { sku: 'OWN' }), 'T', { base: 'TS' }),
    ).toBe('OWN')
  })
})

describe('arrangeRows', () => {
  it('gives the only variant the first color and size, with its stock', () => {
    const single = [row(null, null, { id: 7, stock: '5' })]
    const colored = arrangeRows(single, ['red'], [], 'T')
    expect(colored).toEqual([row('red', null, { id: 7, stock: '5' })])
    expect(arrangeRows(colored, ['red'], ['S', 'M'], 'T')).toEqual([
      row('red', 'S', { id: 7, stock: '5' }),
      row('red', 'M'),
    ])
  })

  it('adds a color in every size, and keeps what was removed out', () => {
    const rows = [
      row('red', 'S', { stock: '3' }),
      row('red', 'M'),
      row('blue', 'S'),
    ]
    expect(
      names(arrangeRows(rows, ['red', 'blue', 'navy'], ['S', 'M'], 'T')),
    ).toEqual(['T-RED-S', 'T-RED-M', 'T-BLUE-S', 'T-NAVY-S', 'T-NAVY-M'])
  })

  it('keeps the rows when the last color or size goes', () => {
    const rows = [row('red', 'S', { stock: '3' }), row('red', 'M')]
    expect(arrangeRows(rows, [], ['S', 'M'], 'T')).toEqual([
      row(null, 'S', { stock: '3' }),
      row(null, 'M'),
    ])
  })
})

describe('completeRows', () => {
  it('puts the missing combinations back in their places', () => {
    const rows = [row('red', 'S'), row('red', 'M'), row('blue', 'M')]
    expect(names(completeRows(rows, 'T'))).toEqual([
      'T-RED-S',
      'T-RED-M',
      'T-BLUE-S',
      'T-BLUE-M',
    ])
  })
})

describe('sizes', () => {
  it('sorts numbers and letters, and leaves others as they are', () => {
    expect(sortSizes(['100', '42.5', '9'])).toEqual(['9', '42.5', '100'])
    expect(sortSizes(['XL', 's', 'M'])).toEqual(['s', 'M', 'XL'])
    expect(sortSizes(['L/XL', 'S/M'])).toEqual(['L/XL', 'S/M'])
  })

  it('splits a list, and keeps a decimal comma', () => {
    expect(splitSizes('S,M, L;')).toEqual(['S', 'M', 'L'])
    expect(splitSizes('42; 42,5, 43')).toEqual(['42', '42,5', '43'])
  })
})
