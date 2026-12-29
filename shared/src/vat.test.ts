import { describe, expect, it } from 'vitest'
import { includedVat } from './vat'

describe('includedVat', () => {
  it('is the part of the total that is VAT, in whole cents', () => {
    expect(includedVat(12000, 2000)).toBe(2000)
    expect(includedVat(4990, 2000)).toBe(832)
    expect(includedVat(1095, 950)).toBe(95)
  })

  it('is nothing at 0%', () => {
    expect(includedVat(4990, 0)).toBe(0)
  })
})
