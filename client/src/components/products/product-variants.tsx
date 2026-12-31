import { useTranslation } from 'react-i18next'
import { useFormat } from '@/hooks/use-format'
import { useLabels } from '@/hooks/use-labels'
import { COLOR_SWATCHES } from '@/lib/colors'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { getBaseSku } from './base-sku'
import { groupVariants } from './variant-groups'
import type { ComponentProps } from 'react'
import type { Color } from '@/lib/colors'
import type { Product } from '@/types/product'

export function ColorSwatch({
  color,
  className,
}: {
  color: Color
  className?: string
}) {
  return (
    <span
      aria-hidden
      // The ring shows white on white, and black on black
      className={cn(
        'ring-foreground/25 inline-block size-3.5 shrink-0 rounded-full ring-1',
        className,
      )}
      style={{ backgroundColor: COLOR_SWATCHES[color] }}
    />
  )
}

// The text of a cell that opens more about the variants
function CellPopoverTrigger({
  className,
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <PopoverTrigger
      render={
        <Button
          variant="ghost"
          size="sm"
          // As tall as a line of text, to sit level with the other cells
          className={cn(
            '-mx-2 h-5 max-w-56 px-2 font-normal underline decoration-dotted underline-offset-4',
            className,
          )}
          {...props}
        />
      }
    />
  )
}

// The colors and the sizes a product comes in, behind a click. One that is sold
// out is faded, and a size is also crossed out. A product with neither says
// so.
export function ProductOptions({ product }: { product: Product }) {
  const { t } = useTranslation('products')
  const { colorLabel } = useLabels()
  const { colors, sizes, isColorInStock, isSizeInStock } = groupVariants(
    product.variants,
  )
  if (colors[0] === null && sizes[0] === null) {
    return (
      <span className="text-xs text-red-600 dark:text-red-400">
        {t('variants.none')}
      </span>
    )
  }

  return (
    <Popover>
      <CellPopoverTrigger className="text-muted-foreground text-xs">
        {t('variants.label')}
        <span className="sr-only">
          {t('variants.show', { name: product.name })}
        </span>
      </CellPopoverTrigger>
      <PopoverContent
        align="start"
        className="flex w-auto max-w-72 flex-col gap-3 text-sm"
      >
        <p className="font-medium">{t('variants.title')}</p>
        {colors[0] !== null && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
            {colors.map(
              (color) =>
                color && (
                  <li
                    key={color}
                    className={cn(
                      'flex items-center gap-2',
                      !isColorInStock(color) && 'opacity-40',
                    )}
                  >
                    <ColorSwatch color={color} />
                    {colorLabel(color)}
                    {!isColorInStock(color) && (
                      <span className="sr-only"> ({t('stock.soldOut')})</span>
                    )}
                  </li>
                ),
            )}
          </ul>
        )}
        {sizes[0] !== null && (
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {sizes.map((size) =>
              isSizeInStock(size) ? (
                <li key={size}>{size}</li>
              ) : (
                <li
                  key={size}
                  title={t('stock.soldOut')}
                  className="text-muted-foreground line-through opacity-60"
                >
                  {size}
                  <span className="sr-only"> ({t('stock.soldOut')})</span>
                </li>
              ),
            )}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}

// The part the SKUs of the variants share, with the whole list behind it.
// SKUs that share nothing show the first one and how many more there are.
export function ProductSku({ product }: { product: Product }) {
  const { t } = useTranslation('products')
  const skus = product.variants.map(({ sku }) => sku)
  // The only SKU, whole
  if (skus.length < 2) return <div>{skus[0]}</div>

  const base = getBaseSku(product.variants)
  return (
    <Popover>
      <CellPopoverTrigger>
        <span className="truncate">{base ?? skus[0]}</span>
        {!base && t('moreSkus', { count: skus.length - 1 })}
        <span className="sr-only">{t('sku.show', { name: product.name })}</span>
      </CellPopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <p id={`skus-${product.id}`} className="px-4 pt-3 text-sm font-medium">
          {t('sku.title')}
        </p>
        <ul
          aria-labelledby={`skus-${product.id}`}
          className="max-h-72 overflow-y-auto px-4 py-2 text-sm"
        >
          {skus.map((sku) => (
            <li key={sku} className="py-0.5">
              {sku}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

// The pieces in stock, with a table of the colors and sizes behind it. A
// product with a single variant has nothing more to show.
export function ProductStock({ product }: { product: Product }) {
  const { t } = useTranslation('products')
  const { colorLabel } = useLabels()
  const { formatNumber } = useFormat()
  const { colors, sizes, stockOf } = groupVariants(product.variants)

  const total =
    product.stock > 0 ? (
      formatNumber(product.stock)
    ) : (
      <span className="text-red-600 dark:text-red-400">
        {t('stock.soldOut')}
      </span>
    )
  if (product.variants.length < 2) return <div>{total}</div>

  return (
    <Popover>
      <CellPopoverTrigger>
        {total}
        <span className="sr-only">
          {t('stock.show', { name: product.name })}
        </span>
      </CellPopoverTrigger>
      <PopoverContent
        align="end"
        className="w-auto max-w-[calc(100vw-2rem)] overflow-x-auto"
      >
        <table className="text-sm">
          <caption className="mb-2 text-left font-medium">
            {t('stock.title')}
          </caption>
          {sizes[0] !== null && (
            <thead>
              <tr>
                {colors[0] !== null && (
                  <th scope="col" className="pr-3 text-left font-normal">
                    <span className="sr-only">{t('filters.color')}</span>
                  </th>
                )}
                {sizes.map((size) => (
                  <th
                    key={size}
                    scope="col"
                    className="text-muted-foreground px-2 pb-1 text-right font-medium"
                  >
                    {size}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {colors.map((color) => (
              <tr key={color}>
                {color && (
                  <th scope="row" className="py-1 pr-3 text-left font-normal">
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <ColorSwatch color={color} />
                      {colorLabel(color)}
                    </span>
                  </th>
                )}
                {sizes.map((size) => {
                  const stock = stockOf(color, size)
                  return (
                    <td
                      key={size}
                      className={cn(
                        'px-2 py-1 text-right tabular-nums',
                        stock === 0 && 'text-red-600 dark:text-red-400',
                      )}
                    >
                      {stock === undefined ? '–' : formatNumber(stock)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </PopoverContent>
    </Popover>
  )
}
