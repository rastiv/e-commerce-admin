import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import { Input } from '../ui/input'
import { useVariantRows } from './use-variant-rows'
import { VariantList } from './variant-list'
import { VariantColors, VariantSizes } from './variant-options'
import type { ProductFormType } from '@/schemas/product-form'

// The colors and sizes a product comes in, and a row for each combination
// with its SKU and stock
export function ProductVariantsField({
  productNumber,
  isNew,
}: {
  productNumber: number
  isNew: boolean
}) {
  const { t } = useTranslation('products')
  const form = useFormContext<ProductFormType>()
  const rows = useVariantRows({ productNumber, isNew })
  const { colors, sizes, setOptions, changeBase } = rows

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

      <VariantColors
        colors={colors}
        onChange={(next) => setOptions(next, sizes)}
      />
      <VariantSizes
        sizes={sizes}
        onChange={(next) => setOptions(colors, next)}
      />
      <VariantList rows={rows} />
    </div>
  )
}
