import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { brandOptionQueryOptions } from '@/api/brands'
import {
  arrangeRows,
  colorsOf,
  completeRows,
  followSku,
  makeBaseSku,
  sizesOf,
  sortSizes,
} from './variant-rows'
import type { Color } from '@/lib/colors'
import type { ProductFormType } from '@/schemas/product-form'
import type { VariantRow } from './variant-rows'

const keyOf = ({ color, size }: Pick<VariantRow, 'color' | 'size'>) =>
  `${color ?? ''}/${size ?? ''}`

// The variant rows of the product form, and every change of them: its colors
// and sizes, the base SKU, and the stock of many rows at once. The SKUs follow
// the base one until one is typed by hand. The base one is made from the brand
// and the product's number.
export function useVariantRows({
  productNumber,
  isNew,
}: {
  productNumber: number
  isNew: boolean
}) {
  const form = useFormContext<ProductFormType>()
  // The rows have an id of their own, so React's keys go elsewhere
  const { fields, replace } = useFieldArray({
    control: form.control,
    name: 'variants',
    keyName: 'key',
  })
  // The rows taken out, with the base their SKU was made from. A color
  // pressed off by mistake comes back with its stock, and as the same
  // variant.
  const removed = useRef(new Map<string, { row: VariantRow; base: string }>())

  const colors = colorsOf(fields)
  const sizes = sortSizes(sizesOf(fields))
  const missingCount =
    Math.max(colors.length, 1) * Math.max(sizes.length, 1) - fields.length

  const change = (
    getNext: (rows: Array<VariantRow>, base: string) => Array<VariantRow>,
  ) => {
    // Every row gets a SKU, also when the base was cleared or, in an old
    // product, the SKUs share none
    if (!form.getValues('baseSku').trim()) changeBase(suggestedBase)
    // As typed so far, which the fields do not have
    const rows: Array<VariantRow> = form.getValues('variants')
    const base = form.getValues('baseSku')
    const next = getNext(rows, base).map((row) => {
      if (rows.some((item) => keyOf(item) === keyOf(row))) return row
      const old = removed.current.get(keyOf(row))
      const isUsed =
        old?.row.id !== undefined && rows.some(({ id }) => id === old.row.id)
      return old && !isUsed && row.id === undefined
        ? { ...old.row, sku: followSku(old.row, old.base, { base }) }
        : row
    })
    for (const row of rows) removed.current.set(keyOf(row), { row, base })
    replace(next)
  }

  const brandId = useWatch({ control: form.control, name: 'brandId' })
  const { data: brand } = useQuery({
    ...brandOptionQueryOptions(brandId ?? 0),
    enabled: brandId !== null,
  })
  const suggestedBase = makeBaseSku(brand?.label, productNumber)
  // The base of a new product follows its brand until it is typed by hand.
  // The SKUs of a saved one are in use, so they stay.
  const lastSuggested = useRef(makeBaseSku(undefined, productNumber))
  useEffect(() => {
    if (!isNew) return
    if (form.getValues('baseSku') === lastSuggested.current) {
      changeBase(suggestedBase)
    }
    lastSuggested.current = suggestedBase
  }, [suggestedBase])

  const setOptions = (nextColors: Array<Color>, nextSizes: Array<string>) =>
    change((rows, base) =>
      arrangeRows(rows, nextColors, sortSizes(nextSizes), base),
    )

  const changeBase = (base: string) => {
    const oldBase = form.getValues('baseSku')
    form.setValue('baseSku', base, {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    })
    form.getValues('variants').forEach((row, index) => {
      const sku = followSku(row, oldBase, { base })
      if (sku === row.sku) return
      form.setValue(`variants.${index}.sku`, sku, {
        shouldDirty: true,
        shouldValidate: form.formState.isSubmitted,
      })
    })
  }

  const fillStock = (stock: string, color: Color | null) =>
    fields.forEach((row, index) => {
      if (color && row.color !== color) return
      form.setValue(`variants.${index}.stock`, stock, {
        shouldDirty: true,
        shouldValidate: form.formState.isSubmitted,
      })
    })

  return {
    fields,
    colors,
    sizes,
    missingCount,
    setOptions,
    changeBase,
    fillStock,
    removeRow: (index: number) =>
      change((rows) => rows.filter((_, i) => i !== index)),
    restoreRows: () => change(completeRows),
  }
}

export type VariantRows = ReturnType<typeof useVariantRows>
