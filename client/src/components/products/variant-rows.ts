import type { Color } from '@/lib/colors'

// A variant as the product form keeps it: a row for each color and size.
// The colors and sizes of the product are those of its rows, so they are
// not kept apart. A product with no colors or no sizes has null there.
export type VariantRow = {
  // Missing for a new variant
  id?: number
  color: Color | null
  size: string | null
  sku: string
  // Text, as typed
  stock: string
}

const unique = <T>(values: Array<T>) => [...new Set(values)]

export const colorsOf = (rows: Array<VariantRow>): Array<Color> =>
  unique(rows.flatMap(({ color }) => color ?? []))

export const sizesOf = (rows: Array<VariantRow>): Array<string> =>
  unique(rows.flatMap(({ size }) => size ?? []))

// A base SKU for a product, such as HOP-0061: the first letters of its
// brand, and its number. A brand with no Latin letters leaves the number.
export const makeBaseSku = (
  brand: string | undefined,
  productNumber: number,
): string => {
  const letters = (brand ?? '').replace(/[^A-Za-z]/g, '').slice(0, 3)
  const digits = String(productNumber).padStart(4, '0')
  return letters ? `${letters.toUpperCase()}-${digits}` : digits
}

// Such as HOP-0001-RED-42.5, or HOP-0001-RED-S-M for the size S/M. Empty
// until there is a base.
export const makeSku = (
  base: string,
  color: Color | null,
  size: string | null,
): string => {
  const start = base.trim()
  if (!start) return ''
  const end = size?.replace(/[^A-Za-z0-9._]+/g, '-').replace(/^-|-$/g, '')
  return [start, color, end].filter(Boolean).join('-').toUpperCase()
}

// The SKU for a new base, color or size, unless it was typed by hand: then
// it is not the one made from the old ones
export const followSku = (
  row: VariantRow,
  oldBase: string,
  next: { base?: string; color?: Color | null; size?: string | null },
): string => {
  const { base = oldBase, color = row.color, size = row.size } = next
  const isMade = row.sku === makeSku(oldBase, row.color, row.size)
  return isMade || !row.sku ? makeSku(base, color, size) : row.sku
}

const LETTER_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']

// Numbers by value and letters from small to large. Sizes of any other
// kind, or mixed ones, keep the order they were added in.
export const sortSizes = (sizes: Array<string>): Array<string> => {
  if (sizes.every((size) => /^\d+([.,]\d+)?$/.test(size))) {
    const value = (size: string) => Number(size.replace(',', '.'))
    return [...sizes].sort((a, b) => value(a) - value(b))
  }
  const rank = (size: string) => LETTER_SIZES.indexOf(size.toUpperCase())
  if (sizes.every((size) => rank(size) !== -1)) {
    return [...sizes].sort((a, b) => rank(a) - rank(b))
  }
  return sizes
}

// The rows for the given colors and sizes, color by color. The rows that
// stay keep their stock and SKU. A new color comes in every size and a new
// size in every color, but a combination that was removed stays out.
export const arrangeRows = (
  rows: Array<VariantRow>,
  colors: Array<Color>,
  sizes: Array<string>,
  base: string,
): Array<VariantRow> => {
  // The first color of a product that had none takes over its rows, and the
  // rows of the last color stay when it is removed. The same for sizes.
  const hadColors = colorsOf(rows).length > 0
  const hadSizes = sizesOf(rows).length > 0
  const current = rows.map((row): VariantRow => {
    const color = !hadColors
      ? (colors.at(0) ?? null)
      : colors.length
        ? row.color
        : null
    const size = !hadSizes
      ? (sizes.at(0) ?? null)
      : sizes.length
        ? row.size
        : null
    return { ...row, color, size, sku: followSku(row, base, { color, size }) }
  })
  const knownColors = new Set(current.map(({ color }) => color))
  const knownSizes = new Set(current.map(({ size }) => size))

  return (colors.length ? colors : [null]).flatMap((color) =>
    (sizes.length ? sizes : [null]).flatMap((size) => {
      const row = current.find(
        (item) => item.color === color && item.size === size,
      )
      if (row) return row
      if (knownColors.has(color) && knownSizes.has(size)) return []
      return { color, size, sku: makeSku(base, color, size), stock: '0' }
    }),
  )
}

// Every combination of the product's colors and sizes, with those that
// were removed back in their places
export const completeRows = (
  rows: Array<VariantRow>,
  base: string,
): Array<VariantRow> =>
  (colorsOf(rows).length ? colorsOf(rows) : [null]).flatMap((color) =>
    (sizesOf(rows).length ? sizesOf(rows) : [null]).map(
      (size) =>
        rows.find((row) => row.color === color && row.size === size) ?? {
          color,
          size,
          sku: makeSku(base, color, size),
          stock: '0',
        },
    ),
  )

// The sizes in a text such as "S, M, L" or "42; 42.5; 43". A comma between
// two digits is a decimal one, as in 42,5.
export const splitSizes = (text: string): Array<string> =>
  text
    .split(/;|,(?!\d)|(?<!\d),/)
    .map((size) => size.trim().slice(0, 20))
    .filter(Boolean)
