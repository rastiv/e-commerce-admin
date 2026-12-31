import { useId } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { ChevronDown, CircleAlert, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { cn } from '@/lib/utils'
import { isStock } from '@/schemas/product-form'
import { Button } from '../ui/button'
import { FormControl, FormField, FormItem, FormMessage } from '../ui/form'
import { Input } from '../ui/input'
import { ColorSwatch } from './product-variants'
import type { ReactNode } from 'react'
import type { Color } from '@/lib/colors'
import type { ProductFormType } from '@/schemas/product-form'

const COLUMNS = 'sm:grid-cols-[9rem_1fr_7rem_2rem]'

// The names of the columns, which a phone has no room for
export function VariantHeader() {
  const { t } = useTranslation('products')
  return (
    <div
      aria-hidden
      className={cn(
        'text-muted-foreground hidden gap-3 text-sm font-medium sm:grid',
        COLUMNS,
      )}
    >
      <span>{t('form.variant')}</span>
      <span>SKU</span>
      <span>{t('columns.stock')}</span>
    </div>
  )
}

// The stock of the given rows, or of all, as it is typed. Apart from the
// rows, so typing in one does not render the others again.
export function StockTotal({
  indexes,
  label,
  className,
}: {
  indexes?: Array<number>
  label: 'form.total' | 'form.groupStock'
  className?: string
}) {
  const { t } = useTranslation('products')
  const { control } = useFormContext<ProductFormType>()
  const rows = useWatch({ control, name: 'variants' })
  const total = rows
    .filter((_, index) => !indexes || indexes.includes(index))
    // One that is not a number yet does not count
    .reduce((sum, { stock }) => sum + (isStock(stock) ? Number(stock) : 0), 0)
  return (
    <span className={cn('tabular-nums', className)}>
      {t(label, { count: total })}
    </span>
  )
}

type VariantGroupProps = {
  color: Color
  // Its rows in the form
  indexes: Array<number>
  isOpen: boolean
  hasError: boolean
  onToggle: () => void
  children: ReactNode
}

// The rows of one color, under a heading that folds them away. They stay
// mounted, so the form can focus a field in them.
export function VariantGroup({
  color,
  indexes,
  isOpen,
  hasError,
  onToggle,
  children,
}: VariantGroupProps) {
  const { t } = useTranslation(['products', 'common'])
  const { colorLabel } = useLabels()
  const id = useId()
  return (
    <li className="rounded-lg border">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={onToggle}
        className="hover:bg-accent/50 focus-visible:ring-ring/50 flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2.5 text-left text-sm outline-none focus-visible:ring-[3px]"
      >
        <ChevronDown
          aria-hidden
          className={cn(
            'text-muted-foreground size-4 transition-transform',
            !isOpen && '-rotate-90',
          )}
        />
        <span className="flex items-center gap-2 font-medium">
          <ColorSwatch color={color} />
          {colorLabel(color)}
        </span>
        <span className="text-muted-foreground">
          {t('form.sizeCount', { count: indexes.length })}
        </span>
        {hasError && (
          <>
            <CircleAlert className="text-destructive size-4" />
            <span className="sr-only">
              {t('common:translations.hasErrors')}
            </span>
          </>
        )}
        <StockTotal
          indexes={indexes}
          label="form.groupStock"
          className="text-muted-foreground ml-auto"
        />
      </button>
      <div id={id} hidden={!isOpen} className="border-t px-3 py-2">
        <VariantHeader />
        <ul className="divide-y sm:divide-y-0">{children}</ul>
      </div>
    </li>
  )
}

type VariantRowFieldsProps = {
  index: number
  // The whole name, read out with each field
  name: string
  // What the row shows, which leaves out the color inside its group
  label: string | null
  color: Color | null
  // Missing for the only row, which a product must have
  onRemove?: () => void
}

export function VariantRowFields({
  index,
  name,
  label,
  color,
  onRemove,
}: VariantRowFieldsProps) {
  const { t } = useTranslation('products')
  const { control } = useFormContext<ProductFormType>()
  return (
    <li
      // On a phone the SKU has a line of its own, to show whole
      className={cn(
        'grid grid-cols-[1fr_6rem_2rem] items-start gap-x-3 gap-y-2 py-3 sm:py-1',
        COLUMNS,
      )}
    >
      <span className="flex min-h-9 items-center gap-2 text-sm">
        {color && <ColorSwatch color={color} />}
        {label}
      </span>
      <FormField
        control={control}
        name={`variants.${index}.sku`}
        render={({ field }) => (
          <FormItem className="order-last col-span-3 sm:order-none sm:col-span-1">
            <FormControl>
              <Input
                {...field}
                aria-label={t('form.skuOf', { variant: name })}
                autoComplete="off"
                className="uppercase"
              />
            </FormControl>
            <FormMessage className="mb-0" />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name={`variants.${index}.stock`}
        render={({ field }) => (
          <FormItem>
            <FormControl>
              <Input
                {...field}
                aria-label={t('form.stockOf', { variant: name })}
                inputMode="numeric"
                autoComplete="off"
                // Typing replaces the 0 of a new variant
                onFocus={(event) => event.target.select()}
                className="text-right tabular-nums"
              />
            </FormControl>
            <FormMessage className="mb-0" />
          </FormItem>
        )}
      />
      {onRemove && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('form.removeVariant', { variant: name })}
          title={t('form.removeVariant', { variant: name })}
          onClick={onRemove}
          className="text-muted-foreground h-9 w-8"
        >
          <X />
        </Button>
      )}
    </li>
  )
}
