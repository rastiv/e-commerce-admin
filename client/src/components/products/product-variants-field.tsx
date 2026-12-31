import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  useFieldArray,
  useFormContext,
  useFormState,
  useWatch,
} from 'react-hook-form'
import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { Plus, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { brandOptionQueryOptions } from '@/api/brands'
import { useLabels } from '@/hooks/use-labels'
import { COLOR_IDS } from '@/lib/colors'
import { toggleChipClassName } from '../common/toggle-chip'
import { Button } from '../ui/button'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import { Input } from '../ui/input'
import { ColorSwatch } from './product-variants'
import { FillStock } from './fill-stock'
import {
  StockTotal,
  VariantGroup,
  VariantHeader,
  VariantRowFields,
} from './variant-group'
import {
  arrangeRows,
  colorsOf,
  completeRows,
  followSku,
  makeBaseSku,
  sizesOf,
  sortSizes,
  splitSizes,
} from './variant-rows'
import type { Color } from '@/lib/colors'
import type { ProductFormType } from '@/schemas/product-form'
import type { VariantRow } from './variant-rows'

const keyOf = ({ color, size }: Pick<VariantRow, 'color' | 'size'>) =>
  `${color ?? ''}/${size ?? ''}`

// The colors and sizes a product comes in, and a row for each combination
// with its SKU and stock. The SKUs follow the base one until one is typed
// by hand. The base one is made from the brand and the product's number.
export function ProductVariantsField({
  productNumber,
  isNew,
}: {
  productNumber: number
  isNew: boolean
}) {
  const { t } = useTranslation(['products', 'common'])
  const { colorLabel } = useLabels()
  const colorsId = useId()
  const sizesId = useId()
  const [newSizes, setNewSizes] = useState('')
  const form = useFormContext<ProductFormType>()
  // The rows have an id of their own, so React's keys go elsewhere
  const { fields, replace } = useFieldArray({
    control: form.control,
    name: 'variants',
    keyName: 'key',
  })
  const { errors } = useFormState({ control: form.control, name: 'variants' })
  const listError = errors.variants?.root?.message ?? errors.variants?.message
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

  const addSizes = () => {
    const known = new Set(sizes.map((size) => size.toLowerCase()))
    const added = splitSizes(newSizes).filter((size) => {
      const isKnown = known.has(size.toLowerCase())
      known.add(size.toLowerCase())
      return !isKnown
    })
    if (added.length) setOptions(colors, [...sizes, ...added])
    setNewSizes('')
  }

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

  // With several colors in sizes, the rows of each color fold away
  const isGrouped = colors.length > 1 && sizes.length > 0
  // The colors of a saved product start closed, and one added here open
  const [closed, setClosed] = useState<ReadonlySet<Color>>(
    () => new Set(isGrouped ? colors : []),
  )
  const isAnyOpen = colors.some((color) => !closed.has(color))
  const rowsOf = (color: Color) =>
    fields.flatMap((row, index) => (row.color === color ? [index] : []))

  // An error in a closed color opens it. Before the editor focuses the
  // field, which it does in an effect.
  useLayoutEffect(() => {
    const invalid = fields.flatMap((row, index) =>
      row.color && errors.variants?.[index] ? [row.color] : [],
    )
    if (invalid.some((color) => closed.has(color))) {
      setClosed(new Set([...closed].filter((item) => !invalid.includes(item))))
    }
  }, [errors.variants])

  const fillStock = (stock: string, color: Color | null) =>
    fields.forEach((row, index) => {
      if (color && row.color !== color) return
      form.setValue(`variants.${index}.stock`, stock, {
        shouldDirty: true,
        shouldValidate: form.formState.isSubmitted,
      })
    })

  const nameOf = ({ color, size }: Pick<VariantRow, 'color' | 'size'>) =>
    [color && colorLabel(color), size].filter(Boolean).join(', ') ||
    t('form.noOptions')

  const renderRow = (index: number) => {
    const row = fields[index]
    return (
      <VariantRowFields
        key={row.key}
        index={index}
        name={nameOf(row)}
        // The color is in the heading of its group
        label={isGrouped ? row.size : nameOf(row)}
        color={isGrouped ? null : row.color}
        onRemove={
          fields.length > 1
            ? () => change((rows) => rows.filter((_, i) => i !== index))
            : undefined
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      <FormField
        control={form.control}
        name="baseSku"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t('form.baseSku')}</FormLabel>
            <FormControl>
              <Input
                {...field}
                onChange={(event) => changeBase(event.target.value)}
                autoComplete="off"
                className="uppercase sm:max-w-60"
              />
            </FormControl>
            <FormDescription>{t('form.baseSkuHint')}</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="space-y-1.25">
        <span id={colorsId} className="block text-sm font-medium">
          {t('form.colors')}
        </span>
        <ToggleGroup
          multiple
          aria-labelledby={colorsId}
          value={colors}
          onValueChange={(next: Array<string>) =>
            // The chosen colors keep their order, and a new one goes last
            setOptions(
              [
                ...colors.filter((color) => next.includes(color)),
                ...COLOR_IDS.filter(
                  (color) => next.includes(color) && !colors.includes(color),
                ),
              ],
              sizes,
            )
          }
          className="flex flex-wrap gap-2"
        >
          {COLOR_IDS.map((color) => (
            <Toggle key={color} value={color} className={toggleChipClassName}>
              <ColorSwatch color={color} />
              {colorLabel(color)}
            </Toggle>
          ))}
        </ToggleGroup>
        <p className="text-muted-foreground text-sm">{t('form.colorsHint')}</p>
      </div>

      <div className="space-y-1.25">
        <label htmlFor={sizesId} className="block text-sm font-medium">
          {t('form.sizes')}
        </label>
        {sizes.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {sizes.map((size) => (
              <li
                key={size}
                className="border-brand bg-brand/10 flex h-8 items-center rounded-md border pl-3 text-sm"
              >
                {size}
                <button
                  type="button"
                  aria-label={t('form.removeSize', { size })}
                  onClick={() =>
                    setOptions(
                      colors,
                      sizes.filter((item) => item !== size),
                    )
                  }
                  className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex size-8 items-center justify-center rounded-md outline-none focus-visible:ring-[3px]"
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2 sm:max-w-80">
          <Input
            id={sizesId}
            value={newSizes}
            placeholder={t('form.addSize')}
            autoComplete="off"
            onChange={(event) => setNewSizes(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              // Adds the size, and does not send the form
              event.preventDefault()
              addSizes()
            }}
          />
          <Button
            type="button"
            variant="outline"
            onClick={addSizes}
            disabled={!newSizes.trim()}
          >
            <Plus />
            {t('form.add')}
          </Button>
        </div>
        <p className="text-muted-foreground text-sm">{t('form.sizesHint')}</p>
      </div>

      <div className="space-y-3">
        {fields.length > 1 && (
          <FillStock colors={isGrouped ? colors : []} onFill={fillStock} />
        )}
        <div className="flex min-h-8 items-center justify-between gap-3">
          <StockTotal className="text-sm font-medium" label="form.total" />
          {isGrouped && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setClosed(new Set(isAnyOpen ? colors : []))}
            >
              {t(isAnyOpen ? 'form.collapseAll' : 'form.expandAll')}
            </Button>
          )}
        </div>
        {isGrouped ? (
          <ul className="space-y-2">
            {colors.map((color) => {
              const indexes = rowsOf(color)
              return (
                <VariantGroup
                  key={color}
                  color={color}
                  indexes={indexes}
                  isOpen={!closed.has(color)}
                  hasError={indexes.some((index) => errors.variants?.[index])}
                  onToggle={() =>
                    setClosed((current) => {
                      const next = new Set(current)
                      if (!next.delete(color)) next.add(color)
                      return next
                    })
                  }
                >
                  {indexes.map(renderRow)}
                </VariantGroup>
              )
            })}
          </ul>
        ) : (
          <div>
            <VariantHeader />
            <ul className="divide-y sm:divide-y-0">
              {fields.map((_, index) => renderRow(index))}
            </ul>
          </div>
        )}
        {listError && (
          <p role="alert" className="text-destructive text-[13px]">
            {t(listError as never)}
          </p>
        )}
        {missingCount > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => change(completeRows)}
          >
            <Plus />
            {t('form.restore', { count: missingCount })}
          </Button>
        )}
      </div>
    </div>
  )
}
