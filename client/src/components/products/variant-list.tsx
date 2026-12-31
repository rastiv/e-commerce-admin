import { useLayoutEffect, useState } from 'react'
import { useFormState } from 'react-hook-form'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { Button } from '../ui/button'
import { FillStock } from './fill-stock'
import {
  StockTotal,
  VariantGroup,
  VariantHeader,
  VariantRowFields,
} from './variant-group'
import type { Color } from '@/lib/colors'
import type { ProductFormType } from '@/schemas/product-form'
import type { VariantRows } from './use-variant-rows'
import type { VariantRow } from './variant-rows'

// A row for each color and size, with its SKU and stock
export function VariantList({ rows }: { rows: VariantRows }) {
  const { t } = useTranslation(['products', 'common'])
  const { colorLabel } = useLabels()
  const { errors } = useFormState<ProductFormType>({ name: 'variants' })
  const listError = errors.variants?.root?.message ?? errors.variants?.message
  const { fields, colors, sizes, missingCount } = rows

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
        onRemove={fields.length > 1 ? () => rows.removeRow(index) : undefined}
      />
    )
  }

  return (
    <div className="space-y-3">
      {fields.length > 1 && (
        <FillStock colors={isGrouped ? colors : []} onFill={rows.fillStock} />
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
          onClick={rows.restoreRows}
        >
          <Plus />
          {t('form.restore', { count: missingCount })}
        </Button>
      )}
    </div>
  )
}
