import { describe, expect, it } from 'vitest'
import { groupVariants } from './variant-groups'
import type { ProductVariant } from '@/types/product'

const variant = (
  color: ProductVariant['color'],
  size: string | null,
  stock: number,
): ProductVariant => ({ id: 0, sku: 'SKU', color, size, stock })

describe('groupVariants', () => {
  it('lists each color and size once, in the order they come', () => {
    const groups = groupVariants([
      variant('red', 'S', 1),
      variant('red', 'XL', 0),
      variant('black', 'S', 0),
      variant('black', 'M', 0),
    ])
    expect(groups.colors).toEqual(['red', 'black'])
    expect(groups.sizes).toEqual(['S', 'XL', 'M'])
    expect(groups.stockOf('red', 'XL')).toBe(0)
    // Not made in that size, which is not the same as sold out
    expect(groups.stockOf('red', 'M')).toBeUndefined()
    expect(groups.isSizeInStock('S')).toBe(true)
    expect(groups.isSizeInStock('XL')).toBe(false)
    expect(groups.isColorInStock('red')).toBe(true)
    expect(groups.isColorInStock('black')).toBe(false)
  })

  it('has one row and one column for a product with no colors or sizes', () => {
    const groups = groupVariants([variant(null, null, 7)])
    expect(groups.colors).toEqual([null])
    expect(groups.sizes).toEqual([null])
    expect(groups.stockOf(null, null)).toBe(7)
  })
})
