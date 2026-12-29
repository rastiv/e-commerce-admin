import type { ProductVariant } from '@/types/product'

// The part that the SKUs of a product share, such as HOP-0001 for
// HOP-0001-RED-116 and HOP-0001-LIME-128. The API knows only whole SKUs,
// so it is worked out from them: the parts between dashes that all of them
// start with, without the color and the size, which are shared too when a
// product comes in one color. null when they have no common start, as a
// SKU can be any text.
export const getBaseSku = (variants: Array<ProductVariant>): string | null => {
  const [first, ...others] = variants.map(({ sku }) => sku.split('-'))
  const end = first.findIndex((part, index) =>
    others.some((parts) => parts[index] !== part),
  )
  const shared = end === -1 ? first : first.slice(0, end)

  const { color, size } = variants[0]
  const options = `${color ?? ''}-${size ?? ''}`.toUpperCase().split(/[-/]/)
  while (shared.length > 1 && options.includes(shared[shared.length - 1])) {
    shared.pop()
  }
  return shared.join('-') || null
}
