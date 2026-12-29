import { describe, expect, it } from 'vitest'
import { getBaseSku } from './base-sku'
import type { ProductVariant } from '@/types/product'

const variant = (
  sku: string,
  color: ProductVariant['color'] = null,
  size: string | null = null,
): ProductVariant => ({ id: 0, sku, color, size, stock: 1 })

describe('getBaseSku', () => {
  it('is what the SKUs start with', () => {
    expect(
      getBaseSku([
        variant('HOP-0001-RED-116', 'red', '116'),
        variant('HOP-0001-LIME-116', 'lime', '116'),
      ]),
    ).toBe('HOP-0001')
  })

  it('leaves out a color or a part of a size that all of them share', () => {
    expect(
      getBaseSku([
        variant('TRA-0033-RED-38', 'red', '38'),
        variant('TRA-0033-RED-39', 'red', '39'),
      ]),
    ).toBe('TRA-0033')
    expect(
      getBaseSku([
        variant('SOC-0040-WHITE-39-40', 'white', '39/40'),
        variant('SOC-0040-WHITE-39-42', 'white', '39/42'),
      ]),
    ).toBe('SOC-0040')
  })

  it('compares whole parts, not letters', () => {
    expect(getBaseSku([variant('BAG-101'), variant('BAG-102')])).toBe('BAG')
  })

  it('is null for SKUs with no common start', () => {
    expect(getBaseSku([variant('ALPHA-1'), variant('BETA-1')])).toBeNull()
  })
})
