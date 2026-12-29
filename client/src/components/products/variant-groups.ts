import type { Color } from '@/lib/colors'
import type { ProductVariant } from '@/types/product'

// A product's variants as a table: a row per color, a column per size.
// Both keep the order the variants come in. A product with no colors or no
// sizes has one row or one column, null.
export type VariantGroups = {
  colors: Array<Color | null>
  sizes: Array<string | null>
  // undefined for a color that does not come in that size
  stockOf: (color: Color | null, size: string | null) => number | undefined
  // Whether any color has the size in stock, and any size the color
  isSizeInStock: (size: string | null) => boolean
  isColorInStock: (color: Color | null) => boolean
}

export const groupVariants = (
  variants: Array<ProductVariant>,
): VariantGroups => ({
  colors: [...new Set(variants.map((variant) => variant.color))],
  sizes: [...new Set(variants.map((variant) => variant.size))],
  stockOf: (color, size) =>
    variants.find((variant) => variant.color === color && variant.size === size)
      ?.stock,
  isSizeInStock: (size) =>
    variants.some((variant) => variant.size === size && variant.stock > 0),
  isColorInStock: (color) =>
    variants.some((variant) => variant.color === color && variant.stock > 0),
})
